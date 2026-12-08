import { createTikTokStyleCaptions } from '@remotion/captions';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { VoManifestSchema } from '../../contracts/audio.schema.ts';
import { computeDuckingGain } from '../../src/audio/mix/ducking.ts';

test('ducking gain smoothly attenuates during VO spans and restores afterward', () => {
  const config = {
    baseGain: 0.8,
    duckedGain: 0.2,
    attackFrames: 4,
    releaseFrames: 4,
  };
  const voSpans = [
    {
      shotId: 's01',
      audioPath: 'audio/s01.wav',
      globalStartFrame: 20,
      globalEndFrame: 60,
      durationFrames: 40,
    },
  ];

  assert.equal(computeDuckingGain(10, voSpans, config), 0.8);
  assert.ok(Math.abs(computeDuckingGain(18, voSpans, config) - 0.5) < 1e-6);
  assert.equal(computeDuckingGain(30, voSpans, config), 0.2);
  assert.ok(Math.abs(computeDuckingGain(62, voSpans, config) - 0.5) < 1e-6);
  assert.equal(computeDuckingGain(70, voSpans, config), 0.8);
});

test('audio fixtures validate and integrate with @remotion/captions', () => {
  const voFixture = VoManifestSchema.parse(
    JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), 'fixtures/audio/demo-vo-manifest.fixture.json'),
        'utf8',
      ),
    ),
  );
  const firstCaptions = voFixture.utterances[0].captions.map((c, idx) => ({
    ...c,
    text: idx === 0 ? c.text : ` ${c.text}`,
  }));
  const { pages } = createTikTokStyleCaptions({
    captions: firstCaptions,
    combineTokensWithinMilliseconds: 4500,
  });

  assert.equal(pages.length, 1);
  assert.equal(pages[0].tokens.length, 6);

  const contactsFixture = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), 'fixtures/audio/demo-contacts.fixture.json'),
      'utf8',
    ),
  );
  assert.equal(contactsFixture.shots.length, 3);
});
