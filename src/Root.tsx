import React from 'react';
import { Composition } from 'remotion';
import audioRegistryJson from '../assets/audio.registry.json';
import visualRegistryJson from '../assets/visual.registry.json';
import { BriefSchema } from '../contracts/brief.schema.ts';
import {
  AudioRegistrySchema,
  VisualRegistrySchema,
} from '../contracts/registry.schema.ts';
import { CompiledTimelineSchema } from '../contracts/timeline.schema.ts';
import demoBriefJson from '../projects/demo/brief.json';
import { buildStoryboard } from './compiler/storyboard-builder.ts';
import { compileTimeline } from './compiler/timeline-compiler.ts';
import { Film, type FilmProps } from './composition/Film.tsx';
import { extractMotionContacts } from './visual/motions/contacts.ts';
import { TOMHUNG_PERFORMANCE_REEL, TomHungPerformanceReel } from './visual/motion-engine/TomHungPerformanceReel.tsx';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
const demoBrief = BriefSchema.parse(demoBriefJson);
const demoStoryboard = buildStoryboard(demoBrief);
const defaultTimeline = compileTimeline(demoStoryboard, {
  contactExtractor: extractMotionContacts,
  visualRegistry,
  audioRegistry,
});

const cinematicPlaceholderTimeline = CompiledTimelineSchema.parse({
  ...defaultTimeline,
  briefId: 'cinematic-placeholder',
  width: 1920,
  height: 1080,
  captionMode: 'cinematic',
  qualityProfile: 'preview',
  showProgressBar: false,
  showTitleBanner: false,
});

const resolveMetadata = ({ props }: { props: FilmProps }) => {
  const validated = CompiledTimelineSchema.parse(props.timeline);
  const masterAudioPath =
    typeof props.masterAudioPath === 'string' ? props.masterAudioPath : undefined;
  const qualityProfile =
    props.qualityProfile === 'preview' || props.qualityProfile === 'final'
      ? props.qualityProfile
      : validated.qualityProfile;
  return {
    durationInFrames: validated.totalFrames,
    fps: validated.fps,
    width: validated.width,
    height: validated.height,
    props: {
      timeline: validated,
      masterAudioPath,
      qualityProfile,
      styleOverride: props.styleOverride,
    },
  };
};

export const Root: React.FC = () => (
  <>
    <Composition
      id="Demo"
      component={Film}
      durationInFrames={defaultTimeline.totalFrames}
      fps={defaultTimeline.fps}
      width={defaultTimeline.width}
      height={defaultTimeline.height}
      defaultProps={{ timeline: defaultTimeline }}
      calculateMetadata={resolveMetadata}
    />
    <Composition
      id="Cinematic16x9"
      component={Film}
      durationInFrames={cinematicPlaceholderTimeline.totalFrames}
      fps={cinematicPlaceholderTimeline.fps}
      width={1920}
      height={1080}
      defaultProps={{ timeline: cinematicPlaceholderTimeline }}
      calculateMetadata={resolveMetadata}
    />
    <Composition
      id="TomHungPerformanceReel"
      component={TomHungPerformanceReel}
      durationInFrames={TOMHUNG_PERFORMANCE_REEL.durationInFrames}
      fps={TOMHUNG_PERFORMANCE_REEL.fps}
      width={TOMHUNG_PERFORMANCE_REEL.width}
      height={TOMHUNG_PERFORMANCE_REEL.height}
    />
  </>
);
