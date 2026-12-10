// ORIGINAL-INTERNAL layout and lighting presets for Cosmic Motion.
import type { ColorMood, CompositionFamily, MotionObjectSpec, MotionTheme } from '../../../contracts/motion.schema.ts';

export type MotionAspect = '9:16' | '16:9';
type Slot = readonly [xFraction: number, yFraction: number, radiusOfShortEdge: number];
type CompositionLayout = {
  host: Slot;
  hero: Slot;
  support: Slot;
  title: readonly [xFraction: number, yFraction: number, align: 'start' | 'middle' | 'end'];
  showHost?: false;
};

export const COMPOSITION_PRESETS = {
  'character-led-opening': {
    '9:16': { host: [.43, .415, .171], hero: [.73, .56, .098], support: [.23, .58, .073], title: [.46, .151, 'middle'] },
    '16:9': { host: [.35, .52, .208], hero: [.70, .46, .132], support: [.81, .64, .092], title: [.55, .19, 'start'] },
  },
  'side-by-side-comparison': {
    '9:16': { host: [.30, .43, .131], hero: [.68, .43, .147], support: [.55, .595, .082], title: [.46, .207, 'middle'] },
    '16:9': { host: [.27, .54, .157], hero: [.67, .53, .197], support: [.45, .67, .093], title: [.5, .204, 'middle'] },
  },
  'extreme-scale-comparison': {
    '9:16': { host: [.23, .555, .075], hero: [.525, .375, .296], support: [.54, .61, .074], title: [.095, .149, 'start'] },
    '16:9': { host: [.20, .65, .085], hero: [.66, .49, .308], support: [.32, .66, .102], title: [.09, .29, 'start'] },
  },
  'journey-follow-path': {
    '9:16': { host: [.26, .53, .113], hero: [.66, .355, .152], support: [.49, .467, .05], title: [.11, .162, 'start'] },
    '16:9': { host: [.29, .62, .153], hero: [.73, .39, .189], support: [.52, .51, .073], title: [.09, .225, 'start'] },
  },
  'scientific-cutaway': {
    '9:16': { host: [.23, .557, .094], hero: [.51, .39, .224], support: [.65, .575, .084], title: [.46, .16, 'middle'] },
    '16:9': { host: [.25, .62, .112], hero: [.67, .51, .284], support: [.40, .57, .095], title: [.104, .292, 'start'] },
  },
  'fullscreen-science-viz': {
    '9:16': { host: [.2, .59, .08], hero: [.47, .422, .382], support: [.74, .607, .081], title: [.095, .143, 'start'], showHost: false },
    '16:9': { host: [.17, .7, .09], hero: [.54, .48, .386], support: [.78, .635, .109], title: [.104, .208, 'start'], showHost: false },
  },
  'character-reaction-closeup': {
    '9:16': { host: [.43, .426, .251], hero: [.68, .617, .082], support: [.25, .641, .049], title: [.48, .153, 'middle'] },
    '16:9': { host: [.55, .522, .292], hero: [.20, .52, .102], support: [.80, .625, .071], title: [.103, .259, 'start'] },
  },
  'cause-effect-transformation': {
    '9:16': { host: [.24, .426, .111], hero: [.63, .49, .192], support: [.50, .333, .076], title: [.46, .182, 'middle'] },
    '16:9': { host: [.22, .57, .127], hero: [.73, .51, .221], support: [.436, .51, .106], title: [.5, .19, 'middle'] },
  },
  'split-screen-comparison': {
    '9:16': { host: [.17, .63, .08], hero: [.28, .423, .143], support: [.665, .423, .143], title: [.465, .151, 'middle'], showHost: false },
    '16:9': { host: [.17, .68, .09], hero: [.30, .52, .191], support: [.70, .52, .191], title: [.50, .16, 'middle'], showHost: false },
  },
  'top-down-diagram': {
    '9:16': { host: [.19, .62, .085], hero: [.46, .412, .251], support: [.70, .556, .081], title: [.095, .167, 'start'], showHost: false },
    '16:9': { host: [.18, .66, .09], hero: [.50, .49, .279], support: [.758, .635, .093], title: [.104, .165, 'start'], showHost: false },
  },
  'macro-insert': {
    '9:16': { host: [.23, .585, .094], hero: [.48, .375, .304], support: [.69, .571, .060], title: [.46, .143, 'middle'] },
    '16:9': { host: [.21, .635, .106], hero: [.64, .476, .314], support: [.37, .638, .073], title: [.10, .237, 'start'] },
  },
  'pov-observer': {
    '9:16': { host: [.202, .592, .104], hero: [.665, .33, .138], support: [.42, .498, .084], title: [.465, .155, 'middle'] },
    '16:9': { host: [.204, .638, .126], hero: [.751, .361, .15], support: [.408, .537, .102], title: [.50, .164, 'middle'] },
  },
} as const satisfies Record<CompositionFamily, Record<MotionAspect, CompositionLayout>>;

export const COLOR_MOOD_THEMES = {
  light: { backgroundTop: '#10204B', backgroundBottom: '#344C86', nebulaTint: '#7C6990', primary: '#FFD42A', accent: '#FFB703', ink: '#FFF5DB', muted: '#D2CEEF' },
  darkness: { backgroundTop: '#0B1224', backgroundBottom: '#1D2B4A', nebulaTint: '#364266', primary: '#ADBED9', accent: '#A7CEE8', ink: '#EDF2FF', muted: '#A1B3D1' },
  temperature: { backgroundTop: '#0A213A', backgroundBottom: '#492333', nebulaTint: '#585887', primary: '#38BDF8', accent: '#FBA585', coral: '#FB7185', ink: '#FFF5EE', muted: '#BFC8EA' },
  danger: { backgroundTop: '#200F2A', backgroundBottom: '#431A30', nebulaTint: '#7D3555', primary: '#FF4D6D', accent: '#FFD079', coral: '#FB7185', ink: '#FFF0EA', muted: '#E2B1C0' },
  mystery: { backgroundTop: '#131233', backgroundBottom: '#272247', nebulaTint: '#443D88', primary: '#A19CFF', accent: '#2DD4BF', ink: '#F1EFFF', muted: '#C0B8E0' },
  discovery: { backgroundTop: '#081B2E', backgroundBottom: '#15435A', nebulaTint: '#21718C', primary: '#45D7EF', accent: '#7DEBCB', mint: '#34D399', ink: '#F2FCFF', muted: '#AED0DF' },
} as const satisfies Record<ColorMood, Partial<MotionTheme>>;

export function motionSafeArea(width: number, height: number) {
  return height > width ? { left: width * .075, right: width * .85, top: height * .09, bottom: height * .723 }
    : { left: width * .06, right: width * .94, top: height * .078, bottom: height * .82 };
}

export function resolveComposition(family: CompositionFamily, width: number, height: number) {
  const aspect = height > width ? '9:16' : '16:9';
  const layout: CompositionLayout = COMPOSITION_PRESETS[family][aspect];
  const fit = Math.min(width, height);
  const scale = ([x, y, radius]: Slot) => ({ position: { x: x * width, y: y * height }, baseRadius: radius * fit });
  return {
    family, aspect,
    title: { x: layout.title[0] * width, y: layout.title[1] * height, align: layout.title[2] },
    host: scale(layout.host), hero: scale(layout.hero), support: scale(layout.support),
    showHost: layout.showHost !== false,
  };
}

export function compositionDefaults(
  spec: MotionObjectSpec, composition: ReturnType<typeof resolveComposition>, role: 'host' | 'hero' | 'support', index: number,
): MotionObjectSpec {
  // Parsed contracts materialize omitted defaults. A constant track can reserve the true origin.
  if (spec.position.x || spec.position.y || spec.tracks?.position?.length || spec.parentId || spec.orbit) return spec;
  const slot = composition[role];
  const stride = role === 'support' ? index * slot.baseRadius * 1.4 : 0;
  return { ...spec, position: { x: slot.position.x + stride, y: slot.position.y },
    baseRadius: spec.baseRadius === 90 ? slot.baseRadius : spec.baseRadius,
    opacity: role === 'host' && !composition.showHost ? 0 : spec.opacity };
}
