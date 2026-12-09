import React from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';
import audioJson from '../../assets/audio.registry.json';
import visualJson from '../../assets/visual.registry.json';
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { ColorMoodSchema, CompositionFamilySchema } from '../../contracts/motion.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { Film } from '../../src/composition/Film.tsx';
import { defaultTomHungPreview, motionStyleId, tomHungPreviewShot, type TomHungPreviewConfig } from '../../src/explorer/cosmicSamples.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import { TomHungBrandSignatureStripSvg, TomHungExpressionSheetSvg, TomHungModelSheetSvg, TomHungPoseSheetSvg } from '../../src/visual/motion-engine/tomhung-cosmic.tsx';
import { getStylePack } from '../../src/visual/styles/index.ts';

const style = getStylePack(motionStyleId);
const registry = VisualRegistrySchema.parse(visualJson);
const audio = AudioRegistrySchema.parse(audioJson);
const framesPerShot = 60;
const demos: Partial<TomHungPreviewConfig>[] = [
  { motion: 'brand-signature', brand: 'fly-wave', emotion: 'excited' },
  { motion: 'hold-object', attachment: 'earth', facing: 'three-quarter-right' },
  { motion: 'look-at', gesture: 'earth', facing: 'back' },
  { motion: 'fly', facing: 'side', camera: 'drift' },
  { motion: 'present', emotion: 'explaining', attachment: 'pointer', facing: 'three-quarter-left' },
  {},
  { motion: 'surprise', emotion: 'surprised' },
  { motion: 'release-object', attachment: 'scene-marble', hand: 'both', emotion: 'proud' },
];

function timeline(id: string, width: 1080 | 1920, height: 1080 | 1920) {
  const shots = CompositionFamilySchema.options.map((family, i) => {
    const sample = tomHungPreviewShot(width, height, {
      ...defaultTomHungPreview, ...demos[i], family, mood: ColorMoodSchema.options[i % ColorMoodSchema.options.length],
    });
    return {
      ...sample, id: family, durationFrames: framesPerShot,
      motionScene: { ...sample.motionScene, textCues: sample.motionScene?.textCues.map((cue) => ({ ...cue, endFrame: framesPerShot })) },
    };
  });
  return compileVisualPreview(BriefSchema.parse({
    schemaVersion: '2.0', id, title: 'TomHưng Cosmic Host · Phase 10C', style: motionStyleId,
    fps: 30, width, height, seed: 71, timingSource: 'synthetic', captionMode: 'off',
    showTitleBanner: false, showProgressBar: false, qualityProfile: 'preview',
    caption: { ...style.captionDefaults, maxLines: 2, safeZone: width > height ? 'landscape-16x9' : 'mobile-9x16' },
    shots,
  }), registry, audio);
}

const previews = [
  ['TomHungPortrait', timeline('tomhung-portrait-preview', 1080, 1920)],
  ['TomHungLandscape', timeline('tomhung-landscape-preview', 1920, 1080)],
] as const;
const sheets = [
  ['TomHungModel', TomHungModelSheetSvg, 360], ['TomHungViews', TomHungPoseSheetSvg, 216],
  ['TomHungExpressions', TomHungExpressionSheetSvg, 540],
] as const;

function Signatures() {
  return <AbsoluteFill>
    <TomHungBrandSignatureStripSvg variant="fly-wave" />
    <TomHungBrandSignatureStripSvg variant="crown-bounce" />
    <TomHungBrandSignatureStripSvg variant="portal-reveal" />
  </AbsoluteFill>;
}

function Review() {
  return <>
    {previews.map(([id, timeline]) => <Composition key={id} id={id} component={Film} defaultProps={{ timeline }}
      fps={timeline.fps} width={timeline.width} height={timeline.height} durationInFrames={timeline.totalFrames} />)}
    {sheets.map(([id, component, height]) =>
      <Composition key={id} id={id} component={component} fps={30} width={1200} height={height} durationInFrames={1} />)}
    <Composition id="TomHungSignatures" component={Signatures} fps={30} width={1200} height={648} durationInFrames={1} />
  </>;
}

registerRoot(Review);
