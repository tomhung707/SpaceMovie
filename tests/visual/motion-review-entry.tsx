import React from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';
import audioJson from '../../assets/audio.registry.json';
import visualJson from '../../assets/visual.registry.json';
import { BriefSchema, type BriefShot } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { motionSampleScenes, motionStyleId } from '../../src/explorer/cosmicSamples.ts';
import { Film } from '../../src/composition/Film.tsx';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { OriginalAssetSpecimenSvg } from '../../src/visual/motion-engine/artwork.tsx';
import { getStylePack } from '../../src/visual/styles/index.ts';

const style = getStylePack(motionStyleId);
const visual = VisualRegistrySchema.parse(visualJson);
const audio = AudioRegistrySchema.parse(audioJson);

function sampleTimeline(id: string, width: 1080 | 1920, height: 1080 | 1920, shots: BriefShot[]) {
  return compileVisualPreview(BriefSchema.parse({
    schemaVersion: '2.0', id, title: 'Cosmic Motion · Phase 10B', style: motionStyleId,
    fps: 30, width, height, seed: 42, timingSource: 'synthetic', captionMode: 'off',
    showTitleBanner: false, showProgressBar: false, qualityProfile: 'preview',
    caption: { ...style.captionDefaults, maxLines: 2, safeZone: width > height ? 'landscape-16x9' : 'mobile-9x16' },
    shots,
  }), visual, audio);
}

const [portrait] = motionSampleScenes();
const [, handoff, primitives] = motionSampleScenes(1920, 1080);
const timelines = [
  ['MotionPortrait', sampleTimeline('motion-portrait', 1080, 1920, portrait)],
  ['MotionLandscape', sampleTimeline('motion-landscape', 1920, 1080, [...handoff, ...primitives])],
] as const;

function Specimens() {
  return <AbsoluteFill style={{ display: 'block', width: 1200, height: 835 }}>
    <OriginalAssetSpecimenSvg interactive={false} />
  </AbsoluteFill>;
}

function ReviewCompositions() {
  return <>
    {timelines.map(([id, timeline]) => <Composition key={id} id={id} component={Film} defaultProps={{ timeline }}
      fps={timeline.fps} width={timeline.width} height={timeline.height} durationInFrames={timeline.totalFrames} />)}
    <Composition id="MotionSpecimens" component={Specimens} fps={30} width={1200} height={835} durationInFrames={1} />
  </>;
}

registerRoot(ReviewCompositions);
