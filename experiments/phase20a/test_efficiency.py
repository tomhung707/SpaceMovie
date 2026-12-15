import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from PIL import Image

from compact import contact, fingerprint, keyframes, verify_reuse
from telemetry import NA, codex_attempt


class PrototypeTest(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)

    def jsonl(self, events):
        path = self.root/'fixture.jsonl'
        path.write_text('\n'.join(json.dumps(event) for event in events),encoding='utf8')
        return path

    def test_usage_ignores_cumulative_snapshots_and_never_copies_tool_payload(self):
        raw = self.jsonl([
            {'type':'turn.completed','usage':{'input_tokens':500,'cached_input_tokens':400,'output_tokens':200}},
            {'type':'event_msg','payload':{'type':'token_count','info':{'total_token_usage':{'input_tokens':500}}}},
            {'type':'turn.completed','usage':{'input_tokens':100,'cached_input_tokens':20,'output_tokens':50,'reasoning_output_tokens':11}},
            {'type':'item.started','item':{'type':'command_execution','id':'same','command':'fixture private data'}},
            {'type':'item.completed','item':{'type':'command_execution','id':'same','exit_code':0}},
        ])
        metrics = codex_attempt(raw)
        self.assertEqual(metrics['usage']['input_tokens'],600)
        self.assertEqual(metrics['usage']['uncached_input_tokens'],180)
        self.assertEqual(metrics['usage']['output_tokens'],250)
        self.assertEqual(metrics['usage']['reasoning_output_tokens'],NA)
        self.assertEqual(metrics['toolCalls'],1)
        self.assertEqual(metrics['modelCalls'],NA)
        self.assertNotIn('fixture private data',json.dumps(metrics))

    def test_rejects_impossible_usage(self):
        raw = self.jsonl([{'type':'turn.completed','usage':{'input_tokens':4,'cached_input_tokens':8}}])
        with self.assertRaisesRegex(ValueError,'cached input exceeds input'):
            codex_attempt(raw)

    def test_compact_selects_content_events(self):
        timeline={'totalFrames':600,'shots':[{'id':str(n),'globalStartFrame':n*100,'globalEndFrame':(n+1)*100}
                                            for n in range(6)]}
        events=[{'kind':'impact','frame':10},{'kind':'reveal','frame':73},{'kind':'zoom','frame':111}]
        rows=keyframes(timeline,events)
        self.assertEqual((rows[0]['frame'],rows[1]['frame'],rows[2]['frame'],rows[-1]['frame']),(0,81,119,599))
        path=self.root/'sheet.webp'
        contact([Image.new('RGB',(225,400)) for _ in rows],rows,path)
        with Image.open(path) as image:
            self.assertEqual(image.size,(900,848))

    def test_reuse_blocks_stale_input_and_failed_quality(self):
        for file,data in (('checkpoint.json',{'stage':'RENDERED','previewSha256':'p'}),
                          ('preview-evidence.json',{'sha256':'p','visualWarnings':{},'musicGate':'PASS'}),
                          ('editorial.json',{'value':'original'})):
            (self.root/file).write_text(json.dumps(data),encoding='utf8')
        fixture = {'files':[self.root/p for p in ('checkpoint.json','preview-evidence.json','editorial.json')]}
        with patch('compact.dependencies',return_value=fixture):
            before=fingerprint(self.root,self.root,())
            verify_reuse(self.root,self.root,before)
            (self.root/'editorial.json').write_text('{}',encoding='utf8')
            with self.assertRaisesRegex(ValueError,'changed'):
                verify_reuse(self.root,self.root,before)
            (self.root/'preview-evidence.json').write_text('{"sha256":"p","visualWarnings":{"overlap":1},"musicGate":"PASS"}',encoding='utf8')
            with self.assertRaisesRegex(ValueError,'passing technical evidence'):
                verify_reuse(self.root,self.root,fingerprint(self.root,self.root,()))


if __name__ == '__main__':
    unittest.main()
