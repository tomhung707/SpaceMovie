// ORIGINAL-INTERNAL SVG, drawn from the studio's TomHưng logo and character sheet.
import React, { useId, type ReactNode } from 'react';
import type { BrandSignatureVariant, MotionObjectKind, MotionObjectSpec, MotionVec2, TomHungEmotion, TomHungFacing, TomHungMotion } from '../../../contracts/motion.schema.ts';
import { clamp, mulberry32 } from './math.ts';
import {
  DEFAULT_TOMHUNG_STATE, evaluateTomHungPose, TOMHUNG_MOTION_LIBRARY_MANIFEST, TOMHUNG_RIG_SPEC,
  TOMHUNG_VIEWS, type TomHungPose,
} from './tomhung-rig.ts';

const { body, ink, crown, shadow } = TOMHUNG_RIG_SPEC.colors;
const frontBody = 'M-81 -13C-79 -45 -66 -62 -43 -65C-18 -68 18 -60 40 -51C68 -40 82 -22 86 4C92 26 77 48 53 59C27 72 -5 72 -33 65C-66 57 -85 29 -81 -13Z';
const reverseBody = 'M-85 4C-82 -23 -69 -40 -41 -51C-16 -61 18 -69 43 -65C66 -62 80 -45 82 -13C86 29 66 57 33 65C5 73 -27 72 -53 59C-76 49 -91 28 -85 4Z';
const sideBody = 'M-48 -28C-45 -55 -34 -67 -17 -66C5 -66 38 -44 48 -25C61 -4 61 22 50 41C37 60 11 72 -13 67C-40 64 -53 40 -52 9C-52 -3 -51 -16 -48 -28Z';
const crownPath = 'M-52 -53C-48 -79 -39 -111 -26 -136C-15 -121 -1 -101 16 -96C30 -90 43 -109 77 -139C64 -111 59 -76 56 -39Q12 -35 -52 -53Z';
const reverseCrown = 'M-56 -39C-60 -78 -66 -111 -77 -139C-48 -111 -36 -95 -19 -96C-1 -98 12 -115 26 -136C39 -111 48 -79 52 -55Q-10 -37 -56 -39Z';
const sideCrown = 'M-39 -53Q-33 -102 4 -136Q-8 -100 -4 -92Q7 -93 24 -128Q11 -87 26 -45Z';
const mitten = 'M-10 -3C-15 -7 -14 -14 -9 -14C-6 -14 -4 -11 -3 -8C4 -12 14 -9 15 -3C17 5 8 12 0 12C-8 12 -14 6 -10 -3Z';

function Arms({ pose, far }: { pose: TomHungPose; far: boolean }) {
  const hiddenSide = TOMHUNG_VIEWS[pose.state.facing].far;
  return (['left', 'right'] as const).filter((side) => (side === hiddenSide) === far).map((side) => {
    const arm = pose.arms[side];
    const { shoulder: s, elbow: e, hand: h } = arm;
    const bendMid = { x: (s.x + h.x) / 2, y: (s.y + h.y) / 2 };
    const d = `M${s.x} ${s.y}Q${e.x * 1.62 - bendMid.x * .62} ${e.y * 1.62 - bendMid.y * .62} ${h.x} ${h.y}`;
    const grip = pose.attachment && pose.attachment.release < .9
      && (pose.attachment.spec.hand === side || pose.attachment.spec.hand === 'both');
    const pointing = pose.gestureTarget && pose.gestureHand === side || pose.state.motion === `point-${side}`
      || side === 'right' && pose.state.motion === 'point-up';
    const tilt = grip ? -18 : pointing ? Math.atan2(h.y - e.y, h.x - e.x) * 180 / Math.PI : (side === 'left' ? -12 : 12);
    return <g key={side} data-tomhung-bone={side}>
      <path d={d} fill="none" stroke={ink} strokeWidth="12" strokeLinecap="round" />
      <path d={d} fill="none" stroke={far ? '#344965' : '#386D9D'} strokeWidth="6" strokeLinecap="round" />
      <g transform={`translate(${h.x} ${h.y}) rotate(${tilt})${side === 'left' && !pointing ? ' scale(-1 1)' : ''}`}>
        <path d={pointing && !grip ? 'M-10 -4Q-10 -11 -3 -10Q0 -9 1 -6L16 -9Q23 -9 23 -3Q23 0 15 1L12 2Q13 9 5 12Q-9 14 -11 4Z' : mitten}
          fill={body} stroke={ink} strokeWidth="3.5" strokeLinejoin="round" />
      </g>
    </g>;
  });
}

function Expression({ pose, seed, seconds }: { pose: TomHungPose; seed: number; seconds: number }) {
  const { fx } = pose;
  const pulse = .8 + .2 * Math.sin(seconds * 5);
  if (fx === 'none') return null;
  if (fx === 'question') {
    return <g data-tomhung-fx={fx} fill="none" stroke={shadow} strokeWidth="6" strokeLinecap="round"
      opacity={pulse} transform={`translate(104 ${-102 + 4 * Math.sin(seconds * 6)}) rotate(11)`}>
      <path d="M-9 -7C-7 -21 18 -20 17 -7C17 1 3 1 3 10" />
      <circle cx="3" cy="22" r="3" fill={shadow} stroke="none" />
    </g>;
  }
  if (fx === 'orbit-holo') return <g data-tomhung-fx={fx} transform="translate(112 -55) rotate(-17)" opacity={pulse}>
    <ellipse rx="38" ry="17" fill="none" stroke={shadow} strokeWidth="2.2" />
    <ellipse rx="28" ry="10" fill="none" stroke={shadow} strokeWidth="1.3" />
    <circle r="6" fill={crown} />
    <circle cx={Math.cos(seconds * 2.6) * 38} cy={Math.sin(seconds * 2.6) * 17} r="4" fill={shadow} />
  </g>;
  if (fx === 'shock') return <g data-tomhung-fx={fx} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4.5" opacity={pulse}>
    <path d="M-78 -65l-16 -5 7 -9 -13 -8 13 -3 -3 -17 15 13M92 -41l11 -12 4 9 13 -9" stroke={crown} />
    <path d="M-120 48q2 15 13 21m-21 -18q2 16 11 24M125 48q-2 15 -13 22m21 -22q-2 16 -11 25" stroke={shadow} />
  </g>;
  const random = mulberry32(seed);
  return <g data-tomhung-fx={fx}>
    {[-1, -1, 1, 1, 1].map((side, i) => {
      const x = side * (94 + random() * 28);
      const y = -31 - random() * 62;
      const radius = 4 + random() * 5;
      return <path key={i} d={`M0 ${-radius}Q1 -1 ${radius} 0Q1 1 0 ${radius}Q-1 1 ${-radius} 0Q-1 -1 0 ${-radius}Z`}
        transform={`translate(${x} ${y + Math.sin(seconds * 4 + i) * 6})`}
        fill={i % 2 ? shadow : crown} opacity={.68 + .32 * Math.sin(seconds * 5 + i)} />;
    })}
  </g>;
}

function Joints({ pose }: { pose: TomHungPose }) {
  return <g data-motion-debug="rig" fill="none" opacity=".88" stroke="#FF65B8" strokeWidth="2" pointerEvents="none">
    <circle cx={pose.crown.pivot.x} cy={pose.crown.pivot.y} r="5" />
    {Object.entries(pose.arms).map(([hand, { shoulder: s, elbow: e, hand: h }]) => <g key={hand}>
      <path d={`M${s.x} ${s.y}L${e.x} ${e.y}L${h.x} ${h.y}`} />
      {[s, e, h].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3" fill="#101219" />)}
    </g>)}
  </g>;
}

export function TomHungCosmic({ id, pose, seed = 0, seconds = 0, isHero, debugRig, attachment }: {
  id: string; pose: TomHungPose; seed?: number; seconds?: number; isHero?: boolean; debugRig?: boolean; attachment?: ReactNode;
}) {
  const view = TOMHUNG_VIEWS[pose.state.facing];
  const back = pose.state.facing === 'back';
  const side = pose.state.facing === 'side';
  const sx = 1 + pose.squash;
  const pivot = pose.crown.pivot;
  const encode = (p: MotionVec2) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`;
  const bodyTransform = `translate(${pose.offset.x} ${pose.offset.y}) rotate(${pose.lean}) scale(${sx * pose.scale} ${pose.scale / sx})`;
  return <g data-tomhung-rig={TOMHUNG_RIG_SPEC.id} data-tomhung-facing={pose.state.facing}
    data-tomhung-motion={pose.state.motion} data-tomhung-t-emblem={pose.tEmblem ? 'visible' : 'hidden'}
    data-tomhung-brand-signature={pose.state.motion === 'brand-signature' ? pose.state.brandSignatureVariant ?? 'fly-wave' : undefined}
    data-tomhung-crown-valid="1" data-tomhung-hand-left={encode(pose.screenHandPoints.left)} data-tomhung-hand-right={encode(pose.screenHandPoints.right)}
    data-tomhung-gesture-error-px={pose.gestureErrorPx.toFixed(4)} data-tomhung-ik-reachable={pose.ikReachable ? '1' : '0'}
    data-hero-object={isHero ? '1' : undefined}>
    <defs>
      <linearGradient id={`${id}-crown`} x1="0%" y1="28%" x2="100%" y2="70%">
        <stop stopColor="#FFB71C" /><stop offset=".25" stopColor={crown} />
        <stop offset=".49" stopColor="#FFF2A2" /><stop offset=".73" stopColor={crown} /><stop offset="1" stopColor="#E39A08" />
      </linearGradient>
      <radialGradient id={`${id}-float`}>
        <stop stopColor={shadow} stopOpacity=".87" /><stop offset=".64" stopColor={shadow} stopOpacity=".57" />
        <stop offset="1" stopColor={shadow} stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse data-tomhung-shadow="1" opacity={pose.opacity} cx={pose.offset.x} cy="102"
      rx={pose.scale * view.width * clamp(61 + pose.offset.y * .21, 27, 73)} ry={8 * pose.scale} fill={`url(#${id}-float)`} />
    {pose.portal > .001 && <g fill="none" data-tomhung-fx="portal" transform="translate(0 96)">
      <ellipse rx={112 * pose.portal} ry={26 * pose.portal} stroke={shadow} strokeWidth="4" opacity={pose.portal} />
      <ellipse rx={87 * pose.portal} ry={17 * pose.portal} stroke={crown} strokeWidth="2" opacity={pose.portal * .8} />
    </g>}
    <g transform={bodyTransform} opacity={pose.opacity}>
      <Arms pose={pose} far />
      <g fill={body} stroke={ink} strokeWidth="4" strokeLinejoin="round">
        <path d="M-13 -13C-12 -22 10 -22 12 -12C14 -5 11 9 3 10C-7 12 -15 3 -13 -13Z"
          transform={`translate(${side ? -4 : -23} 68) rotate(${-14 - pose.foot})`} />
        {!side && <path d="M-13 -13C-12 -22 10 -22 12 -12C14 -5 11 9 3 10C-7 12 -15 3 -13 -13Z"
          transform={`translate(21 69) rotate(${11 + pose.foot})`} />}
      </g>
      <g transform={`translate(0 ${pose.crown.lift}) rotate(${pose.crown.rotation} ${pivot.x} ${pivot.y})`} data-tomhung-crown="two-peak">
        <path d={side ? sideCrown : back ? reverseCrown : crownPath} transform={`scale(${side ? 1 : view.width} 1)`}
          fill={`url(#${id}-crown)`} stroke={ink} strokeWidth="3.8" strokeLinejoin="round" />
      </g>
      <path data-tomhung-body="1" d={side ? sideBody : back ? reverseBody : frontBody}
        transform={side ? undefined : `scale(${view.width} 1)`} fill={body} stroke={ink} strokeWidth="3.8" />
      {view.emblem !== null && <path data-tomhung-emblem="T" d="M-60 -21H44M-24 -21V40"
        transform={`translate(${view.emblem} 0) scale(${pose.state.facing === 'front' ? 1 : .76} 1)`}
        fill="none" stroke={ink} strokeWidth="4.3" strokeLinecap="round" />}
      <Arms pose={pose} far={false} />
      <Expression pose={pose} seed={seed} seconds={seconds} />
      {debugRig && <Joints pose={pose} />}
    </g>
    {attachment && <g opacity={pose.opacity}>{attachment}</g>}
  </g>;
}

type InstrumentKind = Extract<MotionObjectKind, `prop-${string}`>;
const tools: Record<InstrumentKind, ReactNode> = {
  'prop-pointer': <><path d="M-9 12 69 -67 79 -75 74 -61 -3 20Z" fill="#FFD42A" /><path d="M-11 13 4 -2 11 5 -4 22Z" fill="#214366" /></>,
  'prop-magnifying-glass': <><path d="M-7 10 22 -20 33 -10 4 20Z" fill="#214366" />
    <circle cx="39" cy="-32" r="26" fill="#45D7EF" fillOpacity=".56" /><path d="M20 -35q5 -14 17 -16" fill="none" stroke="#FFFFFF" strokeWidth="3" /></>,
  'prop-ruler': <><rect x="-12" y="-95" width="25" height="113" rx="4" fill="#FFD42A" />
    <path d={Array.from({ length: 11 }, (_, i) => `M-11 ${-84 + i * 9}h${i % 2 ? 7 : 13}`).join(' ')} strokeWidth="2" /></>,
  'prop-telescope': <><path d="M-16 -7 2 -26 12 -17 -5 3Z" fill="#8297B1" />
    <path d="M-5 -15 59 -75 81 -52 8 1Z" fill="#356686" />
    <path d="M54 -74 62 -81 87 -55 80 -48Z" fill="#45D7EF" /><path d="M18 -38 29 -27" stroke="#FFD42A" strokeWidth="5" /></>,
  'prop-notebook': <><rect x="-12" y="-65" width="62" height="77" rx="7" fill="#355975" />
    <path d="M-4 -57H45V4H-4Q-12 4 -12 10" fill="#FFF4D6" /><path d="M4 -44H34M4 -32H29M4 -20H35" stroke="#47718C" strokeWidth="2.5" /></>,
};

export function TomHungInstrument({ kind, spec }: { kind: InstrumentKind; spec: MotionObjectSpec }) {
  const label = spec.metadata?.propLabel ?? spec.label;
  return <g data-tomhung-prop={kind} stroke={ink} strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
    {tools[kind]}
    {label && <text x="0" y="39" fill={body} stroke={ink} strokeWidth="3" paintOrder="stroke"
      textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif" fontSize="19">{label}</text>}
  </g>;
}

export function HumanSilhouette({ spec }: { spec: MotionObjectSpec }) {
  const height = spec.metadata?.humanHeightMeters ?? spec.trueScaleMeters ?? 1.7;
  const label = spec.metadata?.humanLabelCompact ?? spec.metadata?.silhouetteLabel ?? spec.metadata?.scaleLabel ?? spec.label
    ?? `Người ${height.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`;
  const textWidth = Array.from(label).length * 9;
  const badgeWidth = Math.min(154, Math.max(52, textWidth + 16));
  const fitText = textWidth > badgeWidth - 16;
  return <g data-visual-evidence="human-silhouette" data-human-height-m={height}
    fill={spec.color ?? '#BCDAEF'} stroke={ink} strokeWidth="1.7" strokeLinejoin="round">
    <circle cy="-86" r="13" />
    <path d="M-9 -73L-9 -67 -26 -61Q-32 -57 -34 -38L-42 12Q-43 21 -36 22Q-31 22 -29 16L-18 -29 -18 4 -15 31 -16 89 -23 94Q-26 99 -19 100H-6L0 23 6 100H19Q26 99 23 94L16 89 15 31 18 4 18 -29 29 16Q31 22 36 22Q43 21 42 12L34 -38Q32 -57 26 -61L9 -67 9 -73Z" />
    {label && <g data-human-label="compact">
      <rect x={-badgeWidth / 2} y="-61" width={badgeWidth} height="24" rx="12" fill={ink} stroke="#779AB7" strokeWidth="1" />
      <text y="-49" fill={spec.accentColor ?? body} stroke="none" textAnchor="middle" dominantBaseline="central"
        fontFamily="Segoe UI, Arial, sans-serif" fontWeight="650" fontSize="16"
        textLength={fitText ? badgeWidth - 16 : undefined} lengthAdjust={fitText ? 'spacingAndGlyphs' : undefined}>{label}</text>
    </g>}
  </g>;
}

type Tile = { label: string; facing?: TomHungFacing; emotion?: TomHungEmotion; motion?: TomHungMotion; variant?: BrandSignatureVariant; frame?: number };
const fps = 30;
function Specimen({ title, tiles, columns }: { title: string; tiles: Tile[]; columns: number }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const width = 238;
  const height = 214;
  return <svg role="img" aria-label={title} width="100%" viewBox={`0 0 ${columns * width} ${Math.ceil(tiles.length / columns) * height}`}>
    {tiles.map(({ label, facing, emotion, motion, variant, frame = 17 }, i) => {
      const pose = evaluateTomHungPose({
        frame, fps, seed: 67,
        states: [{ ...DEFAULT_TOMHUNG_STATE, facing: facing ?? 'front', emotion: emotion ?? 'neutral',
          motion: motion ?? 'present', brandSignatureVariant: variant }],
      });
      return <g key={i} transform={`translate(${i % columns * width} ${Math.floor(i / columns) * height})`}>
        <rect x="3" y="3" width="232" height="208" rx="10" fill="#101B35" stroke="#314366" />
        <defs><clipPath id={`${id}-tile-${i}`}><rect x="4" y="5" width="230" height="175" rx="8" /></clipPath></defs>
        <g clipPath={`url(#${id}-tile-${i})`}>
          <g transform="translate(119 112) scale(.63)">
            <TomHungCosmic id={`${id}-${i}`} pose={pose} seed={67} seconds={frame / fps} />
          </g>
        </g>
        <text x="119" y="198" fill="#E6F3FA" textAnchor="middle" fontFamily="Segoe UI, Arial, sans-serif" fontSize="15">{label}</text>
      </g>;
    })}
  </svg>;
}

export function TomHungModelSheetSvg() {
  return <Specimen title="TomHưng model sheet" columns={3} tiles={[
    { label: 'TomHưng · candidate', motion: 'idle-float' }, { label: 'Three-quarter', facing: 'three-quarter-right' },
    { label: 'Back silhouette', facing: 'back', motion: 'idle-float' },
  ]} />;
}

export function TomHungPoseSheetSvg() {
  return <Specimen title="TomHưng five-view pose sheet" columns={5}
    tiles={TOMHUNG_RIG_SPEC.facings.map((facing) => ({ label: facing, facing }))} />;
}

export function TomHungExpressionSheetSvg() {
  return <Specimen title="TomHưng expression sheet" columns={4}
    tiles={TOMHUNG_RIG_SPEC.emotions.map((emotion) => ({
      label: emotion, emotion, motion: emotion === 'thinking' ? 'think' : emotion === 'curious' ? 'curious' : emotion === 'surprised' ? 'surprise' : 'present',
    }))} />;
}

export function TomHungBrandSignatureStripSvg({ variant }: { variant: BrandSignatureVariant }) {
  const duration = TOMHUNG_MOTION_LIBRARY_MANIFEST.brandSignatures[variant];
  return <Specimen title={`TomHưng ${variant}`} columns={5} tiles={[.16, .34, .52, .74, 1].map((t) => ({
    label: `${(duration * t).toFixed(2)} s`, motion: 'brand-signature', variant, frame: duration * t * fps,
  }))} />;
}

export function TomHungFlyWaveStripSvg() { return <TomHungBrandSignatureStripSvg variant="fly-wave" />; }
export function TomHungCrownBounceStripSvg() { return <TomHungBrandSignatureStripSvg variant="crown-bounce" />; }
export function TomHungPortalRevealStripSvg() { return <TomHungBrandSignatureStripSvg variant="portal-reveal" />; }
