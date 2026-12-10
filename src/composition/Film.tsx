import React from 'react';
import { AbsoluteFill, Html5Audio, staticFile, useCurrentFrame } from 'remotion';
import audioRegistryJson from '../../assets/audio.registry.json';
import visualRegistryJson from '../../assets/visual.registry.json';
import {
  AudioRegistrySchema,
  VisualRegistrySchema,
} from '../../contracts/registry.schema.ts';
import type { QualityProfile } from '../../contracts/brief.schema.ts';
import type { StylePack } from '../../contracts/style.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { activeShotFromTimeline } from '../compiler/timeline-compiler.ts';
import { Hd2dStage } from '../visual/hd2d/Hd2dStage.tsx';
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
  qualityProfile?: QualityProfile;
};

export const Film: React.FC<FilmProps> = ({
  timeline,
  styleOverride,
  masterAudioPath,
  qualityProfile,
}) => {
  const frame = useCurrentFrame();
  const { shot, localFrame } = activeShotFromTimeline(timeline, frame);
  const stylePack = styleOverride ?? getStylePack(timeline.style);
  const { ink, accent, muted, paper } = stylePack.palette;

  const isHd2d =
    stylePack.dimension === 'hd-2d' ||
    stylePack.renderer === 'hd2d-three' ||
    stylePack.renderer === 'hd2d-25d';
  const isCosmic = stylePack.renderer === 'svg-cosmic';
  const isMotion = stylePack.renderer === 'svg-motion';
  const resolvedQuality: QualityProfile = qualityProfile ?? timeline.qualityProfile ?? 'final';
  const showSubtitles = timeline.visibilityPolicy?.showSubtitles ?? true;
  const resolvedCaptionMode = showSubtitles
    ? (timeline.captionMode ?? (timeline.width === 1920 ? 'cinematic' : 'karaoke'))
    : 'off';
  const showProgressBar = timeline.showProgressBar ?? (!isHd2d && ((!isCosmic && !isMotion) || timeline.width === 1080));
  const showTitleBanner = timeline.showTitleBanner ?? (!isHd2d && !isCosmic && !isMotion);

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

  const renderSvgIncomingShot = () => {
    const stage = (
      <VisualStage
        shot={shot}
        localFrame={localFrame}
        fps={timeline.fps}
        width={timeline.width}
        height={timeline.height}
        stylePack={stylePack}
        visualRegistry={visualRegistry}
        timeline={timeline}
        globalFrame={frame}
        prevShot={prevShot}
        prevLocalFrame={prevLocalFrame}
        transitionProgress={inTransition ? transT : 1}
      />
    );
    if (!inTransition || isMotion) return stage;
    if (shot.transitionIn.type === 'fade') {
      return <g opacity={transT}>{stage}</g>;
    }
    if (shot.transitionIn.type === 'slide') {
      return <g transform={`translate(${(1 - transT) * timeline.width} 0)`}>{stage}</g>;
    }
    if (shot.transitionIn.type === 'wipe') {
      return (
        <>
          <defs>
            <clipPath id="shot-wipe-clip">
              <rect x="0" y="0" width={timeline.width * transT} height={timeline.height} />
            </clipPath>
          </defs>
          <g clipPath="url(#shot-wipe-clip)">{stage}</g>
        </>
      );
    }
    return stage;
  };

  const renderHd2dStages = () => {
    const incomingStyle: React.CSSProperties = !inTransition
      ? {}
      : shot.transitionIn.type === 'fade'
        ? { opacity: transT }
        : shot.transitionIn.type === 'slide'
          ? { transform: `translateX(${(1 - transT) * timeline.width}px)` }
          : shot.transitionIn.type === 'wipe'
            ? { clipPath: `inset(0 ${(1 - transT) * 100}% 0 0)` }
            : {};

    return (
      <>
        {prevShot && (
          <AbsoluteFill>
            <Hd2dStage
              shot={prevShot}
              localFrame={prevLocalFrame}
              fps={timeline.fps}
              width={timeline.width}
              height={timeline.height}
              stylePack={stylePack}
              visualRegistry={visualRegistry}
              qualityProfile={resolvedQuality}
            />
          </AbsoluteFill>
        )}
        <AbsoluteFill style={incomingStyle}>
          <Hd2dStage
            shot={shot}
            localFrame={localFrame}
            fps={timeline.fps}
            width={timeline.width}
            height={timeline.height}
            stylePack={stylePack}
            visualRegistry={visualRegistry}
            qualityProfile={resolvedQuality}
            transitionOpacity={inTransition ? transT : 1}
          />
        </AbsoluteFill>
      </>
    );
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
          fps={timeline.fps}
        />
      )}

      {isHd2d ? (
        renderHd2dStages()
      ) : (
        <svg viewBox={`0 0 ${timeline.width} ${timeline.height}`} width="100%" height="100%">
          {prevShot && !isMotion && (
            <VisualStage
              shot={prevShot}
              localFrame={prevLocalFrame}
              fps={timeline.fps}
              width={timeline.width}
              height={timeline.height}
              stylePack={stylePack}
              visualRegistry={visualRegistry}
              timeline={timeline}
              globalFrame={frame}
            />
          )}
          {renderSvgIncomingShot()}
          {showTitleBanner && (
            <>
              <text
                x={timeline.width / 2}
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
                d={`M${timeline.width / 2 - 170} 220H${timeline.width / 2 + 170}`}
                stroke={accent}
                strokeWidth="8"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>
      )}

      <CaptionLayer
        captions={shot.captions}
        localFrame={localFrame}
        fps={timeline.fps}
        style={timeline.captionStyle}
        mode={resolvedCaptionMode}
        chapterTitle={shot.chapterTitle}
        width={timeline.width}
        height={timeline.height}
      />

      {showProgressBar && (
        <div
          style={{
            position: 'absolute',
            bottom: timeline.width < timeline.height ? 145 : 44,
            left: timeline.width < timeline.height ? 72 : 95,
            right: timeline.width < timeline.height ? 156 : 95,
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
      )}
    </AbsoluteFill>
  );
};
