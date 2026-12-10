import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CompiledShotSchema } from '../../../contracts/timeline.schema.ts';
import { cosmicMotionV1 } from '../styles/cosmic-motion-v1/style.ts';
import { CosmicMotionStage } from './CosmicMotionStage.tsx';

export const TOMHUNG_PERFORMANCE_REEL = { width: 1080, height: 1920, fps: 30, durationInFrames: 450 } as const;
export const TOMHUNG_PERFORMANCE_BEATS = [
  { frame: 0, label: 'Bay vào khung hình' },
  { frame: 48, label: 'Nghiêng người quan sát' },
  { frame: 99, label: 'Chỉ về quỹ đạo' },
  { frame: 151, label: 'So sánh hai vật thể' },
  { frame: 207, label: 'Giới thiệu mô hình' },
  { frame: 264, label: 'Giật mình' },
  { frame: 318, label: 'Bay theo quỹ đạo' },
  { frame: 386, label: 'Ăn mừng cùng vương miện' },
] as const;

const { width, height, fps, durationInFrames } = TOMHUNG_PERFORMANCE_REEL;
const [arrival, curiosity, pointing, comparing, presenting, surprise, orbiting, celebration] = TOMHUNG_PERFORMANCE_BEATS;
const position = (x: number, y: number) => ({ x, y });
const path = (frame: number, x: number, y: number) => ({ frame, x, y, easing: 'smoothstep' });
const opacityWindow = (from: number, to: number, duration = 13) => [
  { frame: 0, value: 0 }, { frame: from, value: 0 },
  { frame: from + duration, value: 1, easing: 'smoothstep' },
  { frame: to - duration, value: 1 }, { frame: to, value: 0, easing: 'smoothstep' },
];

export const tomHungPerformanceShot = CompiledShotSchema.parse({
  id: 'tomhung-performance-reel', index: 0, localDurationFrames: durationInFrames, globalStartFrame: 0, globalEndFrame: durationInFrames,
  transitionIn: { type: 'cut', overlapFrames: 0 }, seed: 33, background: 'deep-space',
  character: 'tomhung-cosmic-v1', expression: 'neutral', motion: 'idle', camera: 'static', captions: [], contactEvents: [],
  motionScene: {
    colorMood: 'discovery',
    cameraTrack: [
      { frame: 0, x: 540, y: 955, zoom: .94, easing: 'monotone' },
      { frame: 95, x: 554, y: 935, zoom: 1.04, easing: 'monotone' },
      { frame: 208, x: 541, y: 962, zoom: .98, easing: 'monotone' },
      { frame: 285, x: 540, y: 948, zoom: 1.11, easing: 'monotone' },
      { frame: 360, x: 519, y: 952, zoom: .94, easing: 'monotone' },
      { frame: 449, x: 540, y: 961, zoom: 1.06, easing: 'monotone' },
    ],
    objects: [
      { id: 'reel-ring', kind: 'orbit-ring', position: position(583, 908), baseRadius: 221, color: '#7FE9E3',
        tracks: { opacity: opacityWindow(72, 159) } },
      { id: 'reel-earth', kind: 'earth', position: position(583, 908), baseRadius: 99,
        tracks: { opacity: opacityWindow(19, 153) }, isHero: true },
      { id: 'reel-moon', kind: 'moon', position: position(720, 864), baseRadius: 30,
        orbit: { centerObjectId: 'reel-earth', radiusX: 221, radiusY: 102, startDeg: -103, angularSpeedDegPerSec: 39, trailLength: 10 },
        tracks: { opacity: opacityWindow(76, 152) } },
      { id: 'compare-left', kind: 'moon', position: position(286, 930), baseRadius: 57,
        tracks: { opacity: opacityWindow(145, 214) }, motionLayers: [{ presetId: 'glow-breathing', weight: .49 }] },
      { id: 'compare-right', kind: 'saturn', position: position(765, 917), baseRadius: 106,
        tracks: { opacity: opacityWindow(145, 214) }, motionLayers: [{ presetId: 'glow-breathing', weight: .49, phaseOffset: .5 }] },
      { id: 'reel-flash', kind: 'gravity-wave-ring', position: position(540, 946), baseRadius: 204, color: '#F9C78B',
        tracks: { opacity: opacityWindow(263, 314, 6) },
        motionLayers: [{ presetId: 'wave-pulse-propagate', startFrame: 263, speed: 2.6 }] },
      { id: 'companion-sun', kind: 'sun', position: position(518, 951), baseRadius: 103,
        tracks: { opacity: opacityWindow(304, 397) } },
      { id: 'companion-ring', kind: 'orbit-ring', position: position(518, 951), baseRadius: 250,
        color: '#FBC782', tracks: { opacity: opacityWindow(304, 397) } },
      {
        id: 'reel-host', kind: 'tomhung-cosmic-v1', position: position(317, 1010), baseRadius: 147,
        targetObjectId: 'companion-sun',
        tracks: { position: [
          path(0, 314, 1010), path(48, 324, 991), path(102, 351, 1038), path(155, 534, 1043),
          path(219, 538, 1007), path(270, 537, 1006), path(313, 767, 971), path(371, 767, 971), path(398, 543, 989),
        ] },
        motionLayers: [{ presetId: 'orbit-companion-track', startFrame: 316, endFrame: 390, speed: .74,
          blendInFrames: 9, blendOutFrames: 17, params: { radiusX: 250, radiusY: 115 } }],
        tomhungStates: [
          { frame: arrival.frame, motion: 'enter', facing: 'three-quarter-right' },
          { frame: 29, motion: 'idle-float', facing: 'three-quarter-right', lookAtObjectId: 'reel-earth' },
          { frame: curiosity.frame, motion: 'curious', emotion: 'curious', facing: 'three-quarter-right', lookAtObjectId: 'reel-earth' },
          { frame: pointing.frame, motion: 'point-up', emotion: 'explaining', facing: 'three-quarter-right',
            gestureTargetObjectId: 'reel-moon', lookAtObjectId: 'reel-moon' },
          { frame: comparing.frame, motion: 'compare-two', emotion: 'explaining',
            gestureTargetObjectId: 'compare-right', lookAtObjectId: 'compare-left' },
          { frame: presenting.frame, motion: 'hold-object', emotion: 'proud', handAttachment: { hand: 'both', propKind: 'planet-model', scale: 1.26 } },
          { frame: surprise.frame, motion: 'surprise', emotion: 'surprised', lookAtObjectId: 'reel-flash', followThroughFrames: 17 },
          { frame: orbiting.frame, motion: 'orbit-companion', emotion: 'curious', lookAtObjectId: 'companion-sun' },
          { frame: celebration.frame, motion: 'celebrate', emotion: 'excited' },
          { frame: 416, motion: 'brand-signature', emotion: 'proud', brandSignatureVariant: 'crown-bounce' },
        ],
      },
    ],
    textCues: [
      { id: 'reel-opening', text: 'TomHưng', role: 'title', x: 500, y: 454, fontSize: 98,
        startFrame: 8, endFrame: 73, animation: 'masked-reveal' },
      { id: 'reel-signature', text: 'TomHưng', role: 'title', x: 520, y: 539, fontSize: 99,
        startFrame: 402, endFrame: durationInFrames, animation: 'masked-reveal' },
    ],
  },
});

export function TomHungPerformanceReel() {
  const frame = useCurrentFrame();
  return <AbsoluteFill>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="TomHưng · Performance Reel">
      <CosmicMotionStage width={width} height={height} fps={fps} shot={tomHungPerformanceShot} localFrame={frame} stylePack={cosmicMotionV1} />
    </svg>
  </AbsoluteFill>;
}
