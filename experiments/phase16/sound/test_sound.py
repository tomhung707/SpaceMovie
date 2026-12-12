"""Exercise provenance blockers, deterministic music, and editor-authored sound arcs."""
from pathlib import Path
import tempfile
import unittest

import numpy as np

from direct import DEST, HERE, SOURCES, checked_audio, command, envelope, load, save, sha, shot_mutes
from score import SCORES, synthesize
from voice import PRESET, REV, voice_gate

class SoundTests(unittest.TestCase):
    def test_scores_have_distinct_real_motifs_and_deterministic_synthesis(self):
        self.assertEqual(len(SCORES),6)
        arrangements={(s.form,s.chords,s.instruments,s.style) for s in SCORES.values()}
        self.assertEqual(len(arrangements),6)
        observed=[]
        for name in SCORES:
            x=synthesize(name,6)
            y=synthesize(name,6)
            np.testing.assert_array_equal(x,y)
            self.assertGreater(float(np.std(x)),.015)
            self.assertNotEqual(np.sum(x[:,0]),np.sum(x[:,1]))
            observed.append(x)
        for i,x in enumerate(observed):
            for y in observed[i+1:]:
                similarity=np.corrcoef(x[:,0],y[:,0])[0,1]
                self.assertLess(abs(similarity),.38)

    def test_score_arc_no_discontinuity_and_vacuum_holds_narration(self):
        xs=envelope([(0,.3),(.6,1),(1,.4)],1800)
        self.assertAlmostEqual(float(xs[0]),.3)
        self.assertLess(float(np.max(np.abs(np.diff(xs)))),.002)
        plan=load(HERE/'plans/vacuum.json')
        out=shot_mutes({'fps':30,'shots':[{'id':'s04_vacuum_trial','globalStartFrame':600,'globalEndFrame':780}]},
                        plan['muteScoreShots'])
        np.testing.assert_allclose(out,[[22.22,25.16]])
        self.assertNotIn('muteNarrationShots',plan)

    def test_voice_license_fails_closed_on_missing_or_mismatched_evidence(self):
        right={'providerCommercialPresetRights':'VERIFIED_BY_PUBLISHER','providerPresetName':PRESET,
            'presetFileSha256':'abc','weightsRevision':REV}
        actual={'voiceId':'voice-tomhung','model':'vieneu-v3-turbo','revision':REV,'preset':PRESET,'voiceSourceHashVerified':True}
        self.assertEqual(voice_gate([actual],right)['status'],'VERIFIED_COMMERCIAL_PRESET')
        for bad in ({**right,'providerCommercialPresetRights':'UNVERIFIED'},{**right,'presetFileSha256':None}):
            self.assertEqual(voice_gate([actual],bad)['status'],'UNVERIFIED')
        self.assertIn('VOICE_MANIFEST_PRESET_MISMATCH',voice_gate([{**actual,'preset':'other'}],right)['issues'])
        self.assertIn('VOICE_WAV_CHECKSUM_MISMATCH',voice_gate([{**actual,'voiceSourceHashVerified':False}],right)['issues'])

    def test_registry_matches_source_files_and_rejects_escape(self):
        score=load(DEST/'score-registry.json')
        for row in score.values():
            actual=checked_audio(SOURCES/'public',row['path'])
            self.assertEqual(sha(actual),row['sha256'])
            self.assertEqual(row['commercialRights'],'VERIFIED_COMMERCIAL')
        with self.assertRaises(ValueError):checked_audio(SOURCES/'public','../gate-registry.json')

    def test_production_music_gate_blocks_unknown_license_and_moved_checksum(self):
        with tempfile.TemporaryDirectory(dir=SOURCES) as raw:
            root=Path(raw)
            (root/'public/bgm').mkdir(parents=True)
            stash=root/'stash'
            stash.mkdir()
            f=root/'public/bgm/safe.wav'
            f.write_bytes(b'test media bytes')
            preview=stash/'preview.mp4'
            preview.write_bytes(b'test picture bytes')
            master=stash/'master.wav'
            master.write_bytes(b'test audio bytes')
            save(stash/'timeline.json',{'scoreSpans':[{'assetId':'phase16-control','volume':1}]})
            row={'id':'phase16-control','sha256':sha(f),'path':'bgm/safe.wav','commercialRights':'VERIFIED_COMMERCIAL',
                'author':'Animation Studio','attribution':'Own preset','source':'test','license':'ORIGINAL-INTERNAL','licenseEvidence':'control'}
            def gate(entry):
                save(root/'gate-registry.json',{'bgm':[entry]})
                output=command(['node',HERE/'music-gate.ts',root,stash,preview])
                import json
                return json.loads(output.stdout)
            self.assertEqual(gate(row)['status'],'PASS')
            invalid=gate({**row,'commercialRights':'UNVERIFIED'})
            self.assertIn('[MUSIC_LICENSE_UNVERIFIED] phase16-control',invalid['errors'])
            f.write_bytes(b'damaged source')
            self.assertEqual(gate(row)['licenses']['assets'][0]['status'],'CHECKSUM_MISMATCH')

if __name__=='__main__':
    unittest.main()

