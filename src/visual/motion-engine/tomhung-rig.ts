// ORIGINAL-INTERNAL. Front silhouette and crown derived from the studio's TomHưng references.
import {
  TomHungEmotionSchema, TomHungFacingSchema,
  type BrandSignatureVariant, type MotionVec2, type TomHungAttachment, type TomHungFacing,
  type TomHungFxKind, type TomHungMotion, type TomHungStateKeyframe,
} from '../../../contracts/motion.schema.ts';
import { clamp, decayingWobble, lerp, orderedKeys, segmentProgress, smoothstep } from './math.ts';

const point = (x: number, y: number): MotionVec2 => ({ x, y });
const add = (a: MotionVec2, b: MotionVec2) => point(a.x + b.x, a.y + b.y);
const mix = (a: MotionVec2, b: MotionVec2, t: number) => point(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
const angle = (a: MotionVec2, b: MotionVec2) => Math.atan2(b.y - a.y, b.x - a.x);
const polar = (length: number, radians: number) => point(length * Math.cos(radians), length * Math.sin(radians));
const distance = (a: MotionVec2, b: MotionVec2) => Math.hypot(a.x - b.x, a.y - b.y);
const angleMix = (a: number, b: number, t: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

export const TOMHUNG_RIG_SPEC = {
  id: 'tomhung-cosmic-v1',
  status: 'candidate',
  version: '1.0.0',
  license: 'ORIGINAL-INTERNAL',
  source: [
    'docs/references/tomhung-cosmic/tomhung-logo-original.webp',
    'docs/references/tomhung-cosmic/tomhung-cosmic-design-sheet.jpg',
  ],
  colors: { body: '#FFFFFF', ink: '#101219', crown: '#FFD42A', shadow: '#45D7EF' },
  facings: TomHungFacingSchema.options,
  emotions: TomHungEmotionSchema.options,
  crown: { pivot: point(9, -49), bounds: { left: -77, top: -145, right: 80, bottom: -28 }, peaks: 2 },
  arm: { upper: 34, lower: 30 },
} as const;

export const TOMHUNG_MOTION_LIBRARY_MANIFEST = {
  rigId: TOMHUNG_RIG_SPEC.id,
  status: TOMHUNG_RIG_SPEC.status,
  tier1: [
    'idle-float', 'idle-breathe', 'talk-gesture', 'present', 'look-at', 'point-left', 'point-right',
    'point-up', 'curious', 'think', 'surprise', 'hold-object', 'release-object', 'fly', 'enter', 'exit', 'brand-signature',
  ] as const satisfies readonly TomHungMotion[],
  performance: ['point-down', 'compare-two', 'orbit-companion', 'celebrate', 'hesitate', 'follow-object'] as const satisfies readonly TomHungMotion[],
  brandSignatures: { 'fly-wave': .95, 'crown-bounce': .8, 'portal-reveal': 1.25 } satisfies Record<BrandSignatureVariant, number>,
} as const;

export const TOMHUNG_PROP_KINDS = {
  pointer: 'prop-pointer', 'magnifying-glass': 'prop-magnifying-glass', ruler: 'prop-ruler',
  telescope: 'prop-telescope', notebook: 'prop-notebook', marble: 'marble', earth: 'earth', 'planet-model': 'earth',
} as const satisfies Record<NonNullable<TomHungAttachment['propKind']>, string>;

export const TOMHUNG_VIEWS = {
  front: { width: 1, emblem: 0, left: point(-73, 19), right: point(75, 24), far: null },
  'three-quarter-left': { width: .91, emblem: -15, left: point(-64, 16), right: point(60, 28), far: 'left' },
  'three-quarter-right': { width: .91, emblem: 15, left: point(-56, 29), right: point(67, 18), far: 'right' },
  side: { width: .67, emblem: null, left: point(-42, 25), right: point(-28, 31), far: 'left' },
  back: { width: .98, emblem: null, left: point(-76, 24), right: point(73, 19), far: null },
} as const;

export const DEFAULT_TOMHUNG_STATE: TomHungStateKeyframe = {
  frame: 0, facing: 'front', emotion: 'neutral', motion: 'idle-float', motionBlendFrames: 8,
};

export function tomHungStateInterval(states: readonly TomHungStateKeyframe[] | undefined, frame: number) {
  const keys = orderedKeys(states ?? []);
  const next = keys.findIndex((key) => key.frame > frame);
  const index = (next === -1 ? keys.length : next) - 1;
  return {
    state: keys[index] ?? DEFAULT_TOMHUNG_STATE,
    previous: index < 0 || index === 0 && keys[0].frame === 0 ? undefined : keys[index - 1] ?? DEFAULT_TOMHUNG_STATE,
  };
}

export function solveTomHungArmIk(
  shoulder: MotionVec2, target: MotionVec2, bend: -1 | 1, upper = TOMHUNG_RIG_SPEC.arm.upper, lower = TOMHUNG_RIG_SPEC.arm.lower,
) {
  const reach = distance(shoulder, target);
  const minReach = Math.abs(upper - lower);
  const maxReach = upper + lower;
  const solvedReach = clamp(reach, Math.max(minReach, 1e-9), maxReach);
  const heading = reach > 1e-9 ? angle(shoulder, target) : 0;
  const cosine = (upper ** 2 + solvedReach ** 2 - lower ** 2) / (2 * upper * solvedReach);
  const elbow = add(shoulder, polar(upper, heading + bend * Math.acos(clamp(cosine, -1, 1))));
  const hand = add(shoulder, polar(reach === 0 && minReach === 0 ? 0 : solvedReach, heading));
  return { shoulder, elbow, hand, reachable: reach >= minReach - 1e-8 && reach <= maxReach + 1e-8, error: distance(hand, target) };
}

type Hand = 'left' | 'right';
type ArmAngles = readonly [number, number];
type Arm = { shoulder: MotionVec2; elbow: MotionVec2; hand: MotionVec2 };
type Body = { offset: MotionVec2; lean: number; squash: number; scale?: number };

function forwardArm(shoulder: MotionVec2, angles: ArmAngles, hand: Hand): Arm {
  const elbow = add(shoulder, polar(TOMHUNG_RIG_SPEC.arm.upper, angles[0]));
  const wrist = add(elbow, polar(TOMHUNG_RIG_SPEC.arm.lower, angles[0] + angles[1] * (hand === 'left' ? 1 : -1)));
  return { shoulder, elbow, hand: wrist };
}

function blendArm(fk: Arm, ik: Arm, weight: number): Arm {
  const elbow = add(fk.shoulder, polar(TOMHUNG_RIG_SPEC.arm.upper,
    angleMix(angle(fk.shoulder, fk.elbow), angle(ik.shoulder, ik.elbow), weight)));
  const hand = add(elbow, polar(TOMHUNG_RIG_SPEC.arm.lower,
    angleMix(angle(fk.elbow, fk.hand), angle(ik.elbow, ik.hand), weight)));
  return { shoulder: fk.shoulder, elbow, hand };
}

const degrees = (radians: number) => radians * 180 / Math.PI;

export function tomHungBodyPoint(body: Body, p: MotionVec2, inverse = false) {
  const sx = 1 + body.squash;
  const scale = body.scale ?? 1;
  const radians = body.lean * Math.PI / 180;
  const turn = (v: MotionVec2, a: number) => point(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
  if (inverse) {
    const local = turn(point(p.x - body.offset.x, p.y - body.offset.y), -radians);
    return point(local.x / (sx * scale), local.y * sx / scale);
  }
  return add(body.offset, turn(point(p.x * sx * scale, p.y * scale / sx), radians));
}

const emotionFx: Partial<Record<TomHungStateKeyframe['emotion'], TomHungFxKind>> = {
  curious: 'question', thinking: 'question', proud: 'sparks', excited: 'sparks',
  surprised: 'shock', explaining: 'orbit-holo', worried: 'shock',
};

export function tomHungReleaseProgress(state: TomHungStateKeyframe, frame: number, fps: number) {
  if (state.motion !== 'release-object') return 0;
  const arrive = (state.anticipationFrames ?? Math.round(fps * .13)) + fps * .24;
  return smoothstep(segmentProgress(frame - state.frame, arrive, arrive + fps * .38));
}

type Choreography = {
  hands: Record<Hand, MotionVec2>;
  offset: MotionVec2;
  lean: number;
  squash: number;
  scale: number;
  crownKick: number;
  foot: number;
  opacity: number;
  portal: number;
  release: number;
  fx: TomHungFxKind;
};

function choreograph(state: TomHungStateKeyframe, frame: number, fps: number, phase: number, ambientFrame: number): Choreography {
  const ageFrames = Math.max(0, frame - state.frame);
  const age = ageFrames / fps;
  const anticipation = state.anticipationFrames ?? Math.round(fps * .13);
  const follow = state.followThroughFrames ?? Math.round(fps * .32);
  const rise = fps * .24;
  const arrive = anticipation + rise;
  const windup = Math.sin(Math.PI * segmentProgress(ageFrames, 0, anticipation));
  const settle = ageFrames < arrive + follow
    ? decayingWobble((ageFrames - arrive) / fps, 22, 7) * (1 - smoothstep(segmentProgress(ageFrames, arrive, arrive + follow))) : 0;
  const lift = smoothstep(segmentProgress(ageFrames, anticipation, arrive)) + settle * .15 - windup * .12;
  const wave = Math.sin(age * 8);
  const ambientTime = ambientFrame / fps;
  const floating = Math.sin(ambientTime * 2.85 + phase);
  const rest = { left: point(-110, 51), right: point(111, 53) };
  let hands = rest;
  let offset = point(0, floating * 5);
  let lean = floating * 1.4;
  let squash = floating * .013;
  let scale = 1;
  let crownKick = 0;
  let foot = floating * 4;
  let opacity = 1;
  let portal = 0;
  let release = 0;
  let fx: TomHungFxKind = 'none';
  switch (state.motion) {
    case 'idle-breathe': offset = point(0, floating * 2); squash = floating * .027; break;
    case 'talk-gesture': hands = { left: point(-103 - wave * 9, 22 + wave * 15), right: point(114, -7 - wave * 15) }; lean += 3 * wave; break;
    case 'present': hands = { left: point(-114, 33), right: point(129, 1) }; lean += 4 * lift; break;
    case 'look-at': hands = { left: point(-91, 56), right: point(98, 45) }; lean += 7 * lift; break;
    case 'point-left': hands = { ...rest, left: point(-133, -2) }; lean -= 6 * lift; break;
    case 'point-right': hands = { ...rest, right: point(132, -2) }; lean += 6 * lift; break;
    case 'point-up': hands = { ...rest, right: point(101, -34) }; lean -= 5 * lift; break;
    case 'point-down': hands = { left: point(-92, 53), right: point(104, 81) }; lean += 11 * lift; break;
    case 'compare-two':
      hands = { left: point(-127, 11 + 7 * wave), right: point(131, 11 - 7 * wave) };
      lean += 6 * wave * lift;
      break;
    case 'orbit-companion':
      hands = { left: point(-111, 39 + 8 * wave), right: point(127, 31 - 8 * wave) };
      lean += 9 * Math.cos(ambientTime * 1.8 + phase) * lift;
      foot -= 12 * lift;
      break;
    case 'celebrate': {
      const hop = Math.sin(Math.PI * segmentProgress(ageFrames, anticipation, arrive + follow));
      hands = { left: point(-96, -36 + 8 * wave), right: point(98, -39 - 8 * wave) };
      offset.y -= 27 * hop;
      squash += .08 * windup - .075 * hop;
      crownKick += 12 * settle;
      fx = 'sparks';
      break;
    }
    case 'hesitate':
      hands = { left: point(-87, 59), right: point(76, 35 + 8 * wave) };
      offset.x -= 17 * lift;
      lean -= 8 * lift + 3 * windup;
      squash += .045 * windup;
      break;
    case 'follow-object':
      hands = { left: point(-103, 51), right: point(120, 15) };
      offset.y -= 6 * lift;
      lean += 8 * lift;
      break;
    case 'curious': hands = { left: point(-109, 48), right: point(63, 43) }; lean -= 14 * lift; fx = 'question'; break;
    case 'think': hands = { left: point(-83, 63), right: point(40, 55) }; lean += 7 * lift; fx = 'question'; break;
    case 'surprise': {
      hands = { left: point(-119, -11), right: point(120, -15) }; fx = 'shock';
      const recoil = Math.sin(Math.PI * segmentProgress(ageFrames, anticipation, arrive + follow));
      offset.y -= 25 * recoil;
      squash += windup * .07 - recoil * .09;
      scale += .14 * recoil - .055 * windup;
      foot -= 30 * recoil;
      crownKick = 10 * settle;
      break;
    }
    case 'hold-object':
    case 'release-object':
      release = tomHungReleaseProgress(state, frame, fps);
      hands = { left: point(-113, lerp(0, 28, release)), right: point(113, lerp(0, 28, release)) };
      break;
    case 'zero-gravity': {
      const drift = ambientTime * 1.12 + phase;
      offset = point(Math.sin(drift * .71) * 13, Math.sin(drift) * 13);
      lean = Math.sin(drift * .83) * 5;
      hands = { left: point(-119, 33 + wave * 4), right: point(120, 25 - wave * 4) };
      break;
    }
    case 'fly': {
      const flyby = smoothstep(segmentProgress(age, 0, 1.2));
      const arc = Math.sin(flyby * Math.PI);
      hands = { left: point(-115, 53), right: point(120, 5) };
      offset = point(lerp(-92, 92, flyby) + wave * 7, -19 - arc * 38 + floating * 7);
      scale = .86 + .22 * arc;
      lean += 17;
      foot -= 15;
      break;
    }
    case 'enter':
    case 'exit': {
      const progress = smoothstep(segmentProgress(age, 0, .82));
      const travel = state.motion === 'enter' ? 1 - progress : progress;
      offset = point((state.motion === 'enter' ? -1 : 1) * 285 * travel, -55 * Math.sin(travel * Math.PI / 2));
      scale = 1 - .24 * travel + .13 * Math.sin(travel * Math.PI);
      opacity = 1 - travel ** 2; lean += 17 * travel; foot -= 20 * travel;
      hands = { left: point(-122, 48), right: point(119, 4) };
      break;
    }
    case 'brand-signature': {
      const variant = state.brandSignatureVariant ?? 'fly-wave';
      const t = clamp(age / TOMHUNG_MOTION_LIBRARY_MANIFEST.brandSignatures[variant]);
      const arc = Math.sin(Math.PI * t);
      if (variant === 'fly-wave') {
        offset = point(-265 * (1 - smoothstep(t)), -62 * arc);
        lean = 22 * (1 - t);
        opacity = smoothstep(clamp(t * 5));
        hands = { left: point(-108, 52), right: point(104 + 9 * Math.sin(t * 7 * Math.PI), 43 - arc * 79) };
        fx = t < 1 ? 'sparks' : 'none';
      } else if (variant === 'crown-bounce') {
        const bounce = Math.max(0, Math.sin(Math.PI * segmentProgress(t, .18, .83)));
        offset.y -= 26 * bounce;
        squash += .10 * Math.sin(Math.PI * segmentProgress(t, 0, .25)) - .09 * bounce;
        crownKick = 18 * decayingWobble(age - .18, 25, 5) * (1 - smoothstep(t));
        hands = { left: point(-112, 27), right: point(110, 29) };
        fx = t > .23 && t < .88 ? 'sparks' : 'none';
      } else {
        portal = arc;
        opacity = smoothstep(segmentProgress(t, .10, .55));
        offset.y += 111 * (1 - smoothstep(t));
        squash -= .09 * arc;
        hands = { left: point(-112, 22), right: point(115, 20) };
      }
      break;
    }
    default: break;
  }
  const expressiveLean = { neutral: 0, curious: -5, excited: 2, thinking: 4, surprised: -3, explaining: 2, proud: -3, worried: -2 };
  const followArm = (hand: Hand) => {
    const direction = hand === 'left' ? -1 : 1;
    const followThrough = settle * (hand === 'left' ? .74 : 1);
    return add(mix(rest[hand], hands[hand], lift), point(direction * 5 * followThrough, 9 * followThrough));
  };
  return {
    offset, hands: { left: followArm('left'), right: followArm('right') },
    lean: lean + expressiveLean[state.emotion] * (state.motion === 'curious' ? .35 : 1),
    squash: clamp(squash + (state.squash ?? 0), -.24, .24), scale,
    crownKick: crownKick + (state.crownBounce ?? 0) * 26 * decayingWobble(age, 23, 6) + 4 * settle,
    foot, opacity, portal, release, fx: state.fxKind ?? (fx === 'none' ? emotionFx[state.emotion] ?? 'none' : fx),
  };
}

export type TomHungPoseInput = {
  frame: number;
  fps: number;
  seed?: number;
  ambientFrame?: number;
  fallbackTarget?: MotionVec2;
  states?: readonly TomHungStateKeyframe[];
  resolveObject?: (id: string) => MotionVec2 | undefined;
  worldToArt?: (point: MotionVec2) => MotionVec2;
  artToScreen?: (point: MotionVec2) => MotionVec2;
  viewportWidth?: number;
};

function fitTomHungHorizontally(body: Body & { scale: number }, viewportWidth: number, margin: number,
  project: (p: MotionVec2) => MotionVec2, attachment?: TomHungAttachment) {
  const center = project(body.offset).x;
  const ux = project(add(body.offset, point(1, 0))).x - center;
  const uy = project(add(body.offset, point(0, 1))).x - center;
  const screenScale = Math.hypot(ux, uy);
  if (screenScale === 0) return body;
  const x = project(tomHungBodyPoint(body, point(1, 0))).x - center;
  const y = project(tomHungBodyPoint(body, point(0, 1))).x - center;
  // Contain the two-peak crown through its full rotation range, the torso and
  // feet, and the maximum limb reach including mittens.
  const box = (halfWidth: number, top: number, bottom: number) => [
    -halfWidth * Math.abs(x) + Math.min(top * y, bottom * y),
    halfWidth * Math.abs(x) + Math.max(top * y, bottom * y),
  ];
  const reach = TOMHUNG_RIG_SPEC.arm.upper + TOMHUNG_RIG_SPEC.arm.lower + (attachment ? 110 * (attachment.scale ?? 1) : 21);
  const hand = box(76, 16, 31);
  const cushion = reach * Math.hypot(x, y);
  const [crownLeft, crownRight] = box(110, -166, -26);
  const [bodyLeft, bodyRight] = box(94, -74, 99);
  const left = Math.min(crownLeft, bodyLeft, hand[0] - cushion);
  const right = Math.max(crownRight, bodyRight, hand[1] + cushion);
  const fit = Math.min(1, (viewportWidth - 2 * margin) / Math.max(Number.EPSILON, right - left));
  const shift = clamp(center, margin - left * fit, viewportWidth - margin - right * fit) - center;
  return {
    ...body, scale: body.scale * fit,
    offset: add(body.offset, point(shift / screenScale * (ux / screenScale), shift / screenScale * (uy / screenScale))),
  };
}

export function evaluateTomHungPose({ frame, fps, seed = 0, states, ambientFrame = frame, fallbackTarget,
  resolveObject, worldToArt, artToScreen, viewportWidth }: TomHungPoseInput) {
  const { state, previous } = tomHungStateInterval(states, frame);
  const phase = (seed >>> 0) / 0x100000000 * 2 * Math.PI;
  const now = choreograph(state, frame, fps, phase, ambientFrame);
  const before = previous ? choreograph(previous, frame, fps, phase, ambientFrame) : now;
  const blend = previous ? smoothstep(segmentProgress(frame, state.frame, state.frame + state.motionBlendFrames)) : 1;
  const target = (id?: string, position?: MotionVec2) => (id && resolveObject?.(id)) || (position && (worldToArt?.(position) ?? position));
  const look = target(state.lookAtObjectId, state.lookAtPoint) ?? fallbackTarget;
  const previousLook = target(previous?.lookAtObjectId, previous?.lookAtPoint) ?? fallbackTarget;
  const gaze = (p?: MotionVec2) => p
    ? clamp(p.x / 24 + degrees(Math.atan2(p.y, Math.abs(p.x) + 35)) * .12, -11, 11) : 0;
  const attachment = state.handAttachment ?? (state.motion === 'release-object' ? previous?.handAttachment : undefined);
  const normalBody = {
    offset: mix(before.offset, now.offset, blend),
    lean: lerp(before.lean + gaze(previousLook), now.lean + gaze(look), blend),
    squash: lerp(before.squash, now.squash, blend),
    scale: lerp(before.scale, now.scale, blend),
  };
  const defaultMargin = (viewportWidth ?? 1080) * 96 / 1080;
  const margin = lerp(previous?.safeMarginPx ?? defaultMargin, state.safeMarginPx ?? defaultMargin, previous ? blend : 1);
  const body = viewportWidth && artToScreen
    ? fitTomHungHorizontally(normalBody, viewportWidth, Math.min(margin, viewportWidth * .47), artToScreen, attachment)
    : normalBody;
  const view = TOMHUNG_VIEWS[state.facing];
  const lastView = TOMHUNG_VIEWS[previous?.facing ?? state.facing];
  const gestureFor = (key: TomHungStateKeyframe | undefined, lookAt?: MotionVec2) =>
    target(key?.gestureTargetObjectId, key?.gestureTargetPoint)
    ?? (key?.motion === 'follow-object' || key?.motion === 'orbit-companion' ? lookAt : undefined)
    ?? (key?.motion === 'present' ? fallbackTarget : undefined);
  const gesture = gestureFor(state, look);
  const prevGesture = gestureFor(previous, previousLook);
  const pointingHand = (key: TomHungStateKeyframe | undefined, p?: MotionVec2) =>
    key?.motion === 'point-left' ? 'left' : key?.motion === 'point-right' || key?.motion === 'point-up' ? 'right' : (p?.x ?? 0) < 0 ? 'left' : 'right';
  const handName = pointingHand(state, gesture);
  const twoHandGrip = (spec: TomHungAttachment | undefined, p: MotionVec2 | undefined, release: number) =>
    spec?.hand === 'both' && !p ? 1 - release : 0;
  const gripNow = twoHandGrip(attachment, gesture, now.release);
  const gripBefore = previous ? twoHandGrip(previous.handAttachment, prevGesture, before.release) : gripNow;
  const gripWeight = lerp(gripBefore, gripNow, blend);
  const profileGoal = (hand: Hand, goal: MotionVec2, facing: TomHungFacing) =>
    facing === 'side' ? point(hand === 'left' ? -37 : -64, goal.y) : goal;
  const handTarget = (hand: Hand, key: TomHungStateKeyframe | undefined, aimed?: MotionVec2, other?: MotionVec2) => {
    if (key?.motion === 'compare-two' && aimed && other) {
      const ordered = aimed.x < other.x ? [aimed, other] : [other, aimed];
      return ordered[hand === 'left' ? 0 : 1];
    }
    return pointingHand(key, aimed) === hand ? aimed : undefined;
  };
  const gestures = (hand: Hand, shoulder: MotionVec2) => {
    const p = handTarget(hand, state, gesture, look);
    const last = handTarget(hand, previous, prevGesture, previousLook);
    const desired = p && last ? mix(last, p, blend) : p ?? last;
    const weight = p ? last ? 1 : blend : last ? 1 - blend : 0;
    const defaultGoal = mix(profileGoal(hand, before.hands[hand], previous?.facing ?? state.facing),
      profileGoal(hand, now.hands[hand], state.facing), blend);
    const goal = mix(defaultGoal, point(hand === 'left' ? -30 : 30, 61), gripWeight);
    const idleWrist = angle(shoulder, goal);
    const fk = forwardArm(shoulder, [idleWrist + (hand === 'left' ? -.42 : .42), .8], hand);
    const direction = hand === 'left' ? -1 : 1;
    const poseArm = solveTomHungArmIk(shoulder, goal, direction);
    const aimed = desired ? solveTomHungArmIk(shoulder, tomHungBodyPoint(body, desired, true), direction) : poseArm;
    const poseWeight = lerp(.52, 1, gripWeight);
    return { ...blendArm(blendArm(fk, poseArm, poseWeight), aimed, weight), reachable: aimed.reachable };
  };
  const arms = {
    left: gestures('left', mix(lastView.left, view.left, blend)),
    right: gestures('right', mix(lastView.right, view.right, blend)),
  };
  const pivot = TOMHUNG_RIG_SPEC.crown.pivot;
  const crownInertia = 4 * decayingWobble((frame - state.frame - (state.anticipationFrames ?? Math.round(fps * .13))) / fps, 19, 6)
    * (1 - smoothstep(segmentProgress(frame - state.frame, 0, (state.followThroughFrames ?? Math.round(fps * .32)) + fps * .24)));
  const crown = {
    pivot,
    rotation: clamp(lerp(before.crownKick, now.crownKick, blend) + crownInertia * blend - body.lean * .33, -12, 12),
    lift: clamp((lerp(before.crownKick, now.crownKick, blend) + crownInertia * blend) * -.32, -3, 6),
  };
  const handPoints = {
    left: tomHungBodyPoint(body, arms.left.hand),
    right: tomHungBodyPoint(body, arms.right.hand),
  };
  const projection = artToScreen ?? ((p: MotionVec2) => p);
  const attachmentHand = attachment?.hand ?? 'right';
  const grip = attachmentHand === 'both' ? mix(arms.left.hand, arms.right.hand, .5) : arms[attachmentHand].hand;
  return {
    ...body, state, blend, arms, handPoints,
    screenHandPoints: { left: projection(handPoints.left), right: projection(handPoints.right) },
    crown, fx: now.fx, foot: lerp(before.foot, now.foot, blend),
    opacity: lerp(before.opacity, now.opacity, blend), portal: now.portal,
    tEmblem: view.emblem !== null, gestureTarget: gesture, gestureHand: handName,
    gestureErrorPx: gesture ? distance(projection(handPoints[handName]), projection(gesture)) : 0,
    ikReachable: !gesture || arms[handName].reachable,
    attachment: attachment && { spec: attachment, grip: add(grip, attachment.offset ?? point(0, 0)), release: now.release },
  };
}

export type TomHungPose = ReturnType<typeof evaluateTomHungPose>;
