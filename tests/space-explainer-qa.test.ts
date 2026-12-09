import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { AudioRegistrySchema, BriefSchema, VisualRegistrySchema } from '../contracts/index.ts';
import { buildStoryboard } from '../src/compiler/storyboard-builder.ts';
import { compileTimeline } from '../src/compiler/timeline-compiler.ts';
import {
  ClaimLedgerSchema,
  runSpaceExplainerQa,
  SourceLedgerSchema,
} from '../src/qa/space-explainer-qa.ts';
import { extractMotionContacts } from '../src/visual/motions/contacts.ts';

function readJson(relPath: string): unknown {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8'));
}

test('Phase 8B Space Explainer ledgers parse cleanly and verify claim-to-source integrity', () => {
  const brief = BriefSchema.parse(readJson('projects/cosmic-pilot-sun-vanish/brief.json'));
  const sources = SourceLedgerSchema.parse(readJson('projects/cosmic-pilot-sun-vanish/source-ledger.json'));
  const claims = ClaimLedgerSchema.parse(readJson('projects/cosmic-pilot-sun-vanish/claim-ledger.json'));
  const visualRegistry = VisualRegistrySchema.parse(readJson('assets/visual.registry.json'));
  const audioRegistry = AudioRegistrySchema.parse(readJson('assets/audio.registry.json'));

  // Synthesize deterministic synthetic-time brief clone for unit test validation without disk WAV dependency
  const testBrief = BriefSchema.parse({
    ...brief,
    timingSource: 'synthetic',
    shots: brief.shots.map((s) => ({
      ...s,
      durationFrames: 120,
      caption: (s.dialogueText ?? 'test').split(' ').slice(0, 6).map((w, i) => ({
        text: w,
        startFrame: i * 16,
        endFrame: i * 16 + 15,
      })),
    })),
  });

  const storyboard = buildStoryboard(testBrief);
  const timeline = compileTimeline(storyboard, {
    contactExtractor: extractMotionContacts,
    visualRegistry,
    audioRegistry,
  });

  const qa = runSpaceExplainerQa({
    brief: testBrief,
    storyboard,
    timeline,
    visualRegistry,
    audioRegistry,
    sourceLedger: sources,
    claimLedger: claims,
  });

  assert.equal(qa.rubric, 'space-explainer-v3');
  assert.equal(qa.claimCoveragePct, 100);
  assert.deepEqual(qa.unsourcedClaims, []);
  assert.equal(qa.humanApproval.status, 'pending');
  assert.equal(qa.explainerChecks.find((c) => c.id === 'semantic-template-fitness')?.status, 'pass');
  assert.equal(
    qa.explainerChecks.find((c) => c.id === 'vertical-composition-and-safe-zone')?.status,
    'pass',
  );
});
