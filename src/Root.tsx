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
import { Film } from './composition/Film.tsx';
import { extractMotionContacts } from './visual/motions/contacts.ts';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
const demoBrief = BriefSchema.parse(demoBriefJson);
const demoStoryboard = buildStoryboard(demoBrief);
const defaultTimeline = compileTimeline(demoStoryboard, {
  contactExtractor: extractMotionContacts,
  visualRegistry,
  audioRegistry,
});

export const Root: React.FC = () => (
  <Composition
    id="Demo"
    component={Film}
    durationInFrames={defaultTimeline.totalFrames}
    fps={defaultTimeline.fps}
    width={defaultTimeline.width}
    height={defaultTimeline.height}
    defaultProps={{ timeline: defaultTimeline }}
    calculateMetadata={({ props }) => {
      const validated = CompiledTimelineSchema.parse(props.timeline);
      const masterAudioPath =
        typeof (props as { masterAudioPath?: unknown }).masterAudioPath === 'string'
          ? (props as { masterAudioPath?: string }).masterAudioPath
          : undefined;
      return {
        durationInFrames: validated.totalFrames,
        fps: validated.fps,
        width: validated.width,
        height: validated.height,
        props: { timeline: validated, masterAudioPath },
      };
    }}
  />
);
