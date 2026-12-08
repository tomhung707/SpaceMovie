import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import audioRegistryJson from '../../assets/audio.registry.json';
import visualRegistryJson from '../../assets/visual.registry.json';
import {
  AudioRegistrySchema,
  VisualRegistrySchema,
} from '../../contracts/registry.schema.ts';
import type { StylePack } from '../../contracts/style.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { activeShotFromTimeline } from '../compiler/timeline-compiler.ts';
import { getStylePack } from '../visual/styles/index.ts';
import { VisualStage } from '../visual/VisualStage.tsx';
import { AudioTrackLayer } from './AudioTrackLayer.tsx';
import { CaptionLayer } from './CaptionLayer.tsx';

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);
const audioRegistry = AudioRegistrySchema.parse(audioRegistryJson);

export type FilmProps = {
  timeline: CompiledTimeline;
  styleOverride?: StylePack;
};

export const Film: React.FC<FilmProps> = ({ timeline, styleOverride }) => {
  const frame = useCurrentFrame();
  const { shot, localFrame } = activeShotFromTimeline(timeline, frame);
  const stylePack = styleOverride ?? getStylePack(timeline.style);
  const { ink, accent, muted, paper } = stylePack.palette;

  const progressPct = ((frame + 1) / Math.max(1, timeline.totalFrames)) * 100;

  return (
    <AbsoluteFill style={{ background: paper }}>
      <AudioTrackLayer
        voSpans={timeline.voSpans}
        sfxCues={timeline.sfxCues}
        ducking={timeline.ducking}
        audioRegistry={audioRegistry}
      />
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        <VisualStage
          shot={shot}
          localFrame={localFrame}
          fps={timeline.fps}
          stylePack={stylePack}
          visualRegistry={visualRegistry}
        />
        <text
          x="540"
          y="185"
          textAnchor="middle"
          fill={ink}
          fontSize="35"
          fontFamily="Arial"
          fontWeight="bold"
          letterSpacing="6"
        >
          {timeline.title}
        </text>
        <path
          d="M370 220H710"
          stroke={accent}
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>
      <CaptionLayer
        captions={shot.captions}
        localFrame={localFrame}
        fps={timeline.fps}
        style={timeline.captionStyle}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 135,
          left: 95,
          right: 95,
          height: 9,
          borderRadius: 8,
          background: muted,
        }}
      >
        <div
          style={{
            width: `${progressPct}%`,
            height: 9,
            borderRadius: 8,
            background: accent,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
