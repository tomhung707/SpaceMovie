import React from 'react';
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame } from 'remotion';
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
  masterAudioPath?: string;
};

export const Film: React.FC<FilmProps> = ({
  timeline,
  styleOverride,
  masterAudioPath,
}) => {
  const frame = useCurrentFrame();
  const { shot, localFrame } = activeShotFromTimeline(timeline, frame);
  const stylePack = styleOverride ?? getStylePack(timeline.style);
  const { ink, accent, muted, paper } = stylePack.palette;

  const progressPct = ((frame + 1) / Math.max(1, timeline.totalFrames)) * 100;

  const overlapFrames = shot.transitionIn.overlapFrames;
  const inTransition =
    shot.index > 0 &&
    shot.transitionIn.type !== 'cut' &&
    overlapFrames > 0 &&
    frame >= shot.globalStartFrame &&
    frame < shot.globalStartFrame + overlapFrames;

  const prevShot = inTransition ? timeline.shots[shot.index - 1] : null;
  const prevLocalFrame = prevShot
    ? Math.max(0, Math.min(prevShot.localDurationFrames - 1, frame - prevShot.globalStartFrame))
    : 0;
  const transT = inTransition
    ? (frame - shot.globalStartFrame + 1) / (overlapFrames + 1)
    : 1;

  const renderIncomingShot = () => {
    const stage = (
      <VisualStage
        shot={shot}
        localFrame={localFrame}
        fps={timeline.fps}
        stylePack={stylePack}
        visualRegistry={visualRegistry}
      />
    );
    if (!inTransition) return stage;
    if (shot.transitionIn.type === 'fade') {
      return <g opacity={transT}>{stage}</g>;
    }
    if (shot.transitionIn.type === 'slide') {
      return <g transform={`translate(${(1 - transT) * 1080} 0)`}>{stage}</g>;
    }
    if (shot.transitionIn.type === 'wipe') {
      return (
        <>
          <defs>
            <clipPath id="shot-wipe-clip">
              <rect x="0" y="0" width={1080 * transT} height="1920" />
            </clipPath>
          </defs>
          <g clipPath="url(#shot-wipe-clip)">{stage}</g>
        </>
      );
    }
    return stage;
  };

  return (
    <AbsoluteFill style={{ background: paper }}>
      {masterAudioPath ? (
        <Html5Audio src={staticFile(masterAudioPath)} volume={1} />
      ) : (
        <AudioTrackLayer
          voSpans={timeline.voSpans}
          sfxCues={timeline.sfxCues}
          ducking={timeline.ducking}
          audioRegistry={audioRegistry}
        />
      )}
      <svg viewBox="0 0 1080 1920" width="100%" height="100%">
        {prevShot && (
          <VisualStage
            shot={prevShot}
            localFrame={prevLocalFrame}
            fps={timeline.fps}
            stylePack={stylePack}
            visualRegistry={visualRegistry}
          />
        )}
        {renderIncomingShot()}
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
