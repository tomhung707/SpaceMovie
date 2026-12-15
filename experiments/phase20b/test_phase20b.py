import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from cache_review import REQUIRED, digest, stamp, target_steps, use_or_recover
from context import STAGES, search, stage_card
from usage import NA, aggregate, batch_report, inspect_attempt, write
from visual import candidates, choose


class Phase20BTest(unittest.TestCase):
    def setUp(self):
        temporary=TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root=Path(temporary.name)

    def test_usage_reads_actual_shape_without_exporting_private_items(self):
        events=[{'type':'thread.started','thread_id':'fake-private-id'},
                {'type':'turn.completed','usage':{'input_tokens':10,'cached_input_tokens':3,'output_tokens':4}},
                {'type':'event_msg','payload':{'type':'token_count','info':{'total_token_usage':{'input_tokens':10}}}},
                {'type':'item.completed','item':{'type':'agent_message','text':'fake-private-answer'}}]
        raw=self.root/'powershell.jsonl'
        raw.write_text('\n'.join(map(json.dumps,events)),encoding='utf-16')
        usage,answer=inspect_attempt(raw,{'cliExitCode':0,'attempt':'x'})
        self.assertEqual(answer,'fake-private-answer')
        self.assertNotIn('fake-private-',json.dumps(usage))
        self.assertEqual(usage['completedTurnsWithUsage'],1)
        self.assertEqual(usage['usage']['uncached_input_tokens'],7)
        self.assertEqual(usage['usage']['reasoning_output_tokens'],NA)
        self.assertEqual(usage['toolCalls'],0)
        with self.assertRaisesRegex(ValueError,'once'):
            aggregate([usage,usage])

    def test_aggregate_incomplete_preserves_missing_metric(self):
        value=aggregate([{'attempt':'a','usage':{'input_tokens':10},'status':'MEASURED'},
                         {'attempt':'b','usage':{'input_tokens':NA}}])
        self.assertEqual(value['usage']['input_tokens'],NA)
        self.assertEqual(value['measuredAttempts'],1)
        self.assertEqual(value['quotaConsumed'],NA)
        scoped=batch_report([{'episodeId':'unmeasured','attempts':[]},
                             {'episodeId':'measured','attempts':[{'attempt':'one','usage':{'input_tokens':10},'status':'MEASURED'}]}])
        self.assertEqual(scoped['usage']['input_tokens'],NA)
        self.assertEqual(scoped['measuredAttempts'],1)

    def test_nine_context_cards_and_bounded_native_search(self):
        self.assertEqual(len(STAGES),9)
        self.assertEqual(stage_card('qa')['stage'],'qa')
        matches=search('host jump zoom time landing asteroid')['matches']
        self.assertLessEqual(len(matches),5)
        self.assertEqual(matches[0]['id'],'tomhung')
        self.assertTrue(all(m['renderer']=='lemo-native' and m['sourcePath'].startswith('experiments/') for m in matches))
        with self.assertRaises(ValueError):
            search('jump',14)

    def test_critical_frames_survive_identical_perceptual_hash(self):
        timeline={'fps':30,'totalFrames':600,'shots':[{'id':f's0{i}_{name}','globalStartFrame':i*100,'globalEndFrame':i*100+100}
                  for i,name in enumerate(('hook','world','return','branch','evidence','ending'))]}
        points=candidates(timeline,[{'kind':'reveal','frame':328},{'kind':'science','frame':432}])
        frames={row.frame:np.full((40,32,3),100,dtype=np.uint8) for row in points}
        rows,duplicate=choose(points,frames,12)
        self.assertTrue({0,335,439,599}<={row.frame for row in rows})
        self.assertGreater(duplicate,0)
        self.assertTrue(5<=len(rows)<=12)

    def fixture(self):
        folder=self.root/'delivery'
        folder.mkdir()
        for name in REQUIRED:
            write(folder/name,{})
        digest_preview=digest(folder/'preview.mp4')
        write(folder/'checkpoint.json',{'stage':'RENDERED','previewSha256':digest_preview,'artifactSha256':{}})
        write(folder/'preview-evidence.json',{'sha256':digest_preview,'visualWarnings':{}})
        write(folder/'qa-report.json',{'overallStatus':'PASS','previewSha256':digest_preview})
        write(folder/'music-license-gate.json',{'status':'PASS','previewSha256':digest_preview,'mixedPreviewVerified':True})
        write(folder/'thumbnail/thumbnail-qa.json',{'status':'PASS','previewSha256':digest_preview,
                                                   'imageSha256':digest(folder/'thumbnail/thumbnail.png')})
        font=self.root/'font'
        font.write_bytes(b'fixture font')
        source=self.root/'scene'
        source.write_bytes(b'fixture scene')
        return folder,{'font':font,'scene':source},{'native':'v1','qaVersion':'v1'}

    def test_invalid_fingerprints_call_full_recovery(self):
        for damage in ('missing','bad-json','modified-scene','modified-font','stale-qa','runtime'):
            with self.subTest(damage=damage):
                nested=TemporaryDirectory(dir=self.root)
                with nested as run:
                    base=self.root
                    self.root=Path(run)
                    try:
                        folder,inputs,runtime=self.fixture()
                        saved=stamp(folder,inputs,runtime)
                        seen=[]
                        callback=lambda:seen.append('full private QA')
                        self.assertTrue(use_or_recover(folder,saved,inputs,runtime,callback)['cacheHit'])
                        self.assertEqual(seen,[])
                        if damage=='missing':
                            (folder/'thumbnail/thumbnail.png').unlink()
                        elif damage=='bad-json':
                            (folder/'checkpoint.json').write_text('{',encoding='utf8')
                        elif damage in ('modified-scene','modified-font'):
                            inputs[damage.removeprefix('modified-')].write_bytes(b'changed')
                        elif damage=='stale-qa':
                            write(folder/'qa-report.json',{'overallStatus':'PASS','previewSha256':'obsolete'})
                        else:
                            runtime={**runtime,'qaVersion':'v2'}
                        self.assertFalse(use_or_recover(folder,saved,inputs,runtime,callback)['cacheHit'])
                        self.assertEqual(seen,['full private QA'])
                    finally:
                        self.root=base

    def test_title_thumbnail_and_music_do_not_invalidate_picture(self):
        for change in ('title','thumbnail','music'):
            rule=target_steps(change)
            self.assertFalse(any(step.startswith('picture') for step in rule['stages']))
            self.assertEqual(rule['masterPreflight'],'UNCHANGED')
        self.assertEqual(target_steps('shot-motion',['s04','s04'])['targetShots'],['s04'])


if __name__=='__main__':
    unittest.main()
