
import type { CosmicBodySpec, CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import type { StylePack } from '../../../contracts/style.schema.ts';
import type { CompiledShot } from '../../../contracts/timeline.schema.ts';
import { clamp } from '../rigs/geometry.ts';

export const plotWidth = 960;
export const plotHeight = 550;
export const cream = '#FFF6E8';
export const diagramFont = 'Segoe UI, Arial, sans-serif';

export type DiagramTheme = StylePack['palette'] & { highlight: string };

export function diagramTheme(style: StylePack, scene: CosmicSceneSpec): DiagramTheme {
  return {
    ...style.palette,
    accent: scene.accentColor ?? style.palette.accent,
    highlight: scene.highlightColor ?? cream,
  };
}

export function fallbackScene(shot: CompiledShot): CosmicSceneSpec {
  switch (shot.background) {
    case 'solar-orbit': return { template: 'orbit-diagram', showGuideProbe: false };
    case 'planetary-scale': return { template: 'scale-compare', showGuideProbe: false };
    case 'gravity-grid': return { template: 'gravity-well', showGuideProbe: false };
  }
  switch (shot.motion) {
    case 'walk':
    case 'orbit': return { template: 'orbit-diagram', showGuideProbe: false };
    case 'think':
    case 'scale-reveal': return { template: 'scale-compare', showGuideProbe: false };
    case 'trajectory': return { template: 'light-travel', showGuideProbe: false };
    case 'celebrate':
    case 'pulse-callout': return { template: 'starfield-hook', showGuideProbe: false };
    default: return { template: 'starfield-hook', showGuideProbe: false };
  }
}

export function layoutFor(width: number, height: number) {
  const portrait = width < height;
  const scale = portrait ? width / 1140 : Math.min(width / 1340, height / 1015);
  return {
    portrait,
    scale,
    plotX: (width - plotWidth * scale) / 2,
    plotY: height * (portrait ? 0.317 : 0.219),
    headingY: height * (portrait ? 0.158 : 0.104),
    badgeY: height * (portrait ? 0.641 : 0.787),
  };
}

export function diagramBody(
  kind: CosmicBodySpec['kind'], label: string, color: string, radiusPct: number,
): CosmicBodySpec {
  return { id: kind, kind, label, color, radiusPct };
}

export function orbitDeparts(scene: CosmicSceneSpec, motion: string) {
  return motion === 'trajectory' || scene.bodies?.some(({ id }) => id.endsWith('-ghost')) === true;
}

export function progressAt(frame: number, duration: number) {
  return duration <= 1 ? 1 : clamp(frame / (duration - 1), 0, 1);
}

export function elapsedMetric(value: string, progress: number): string {
  if (progress >= 1) return value;
  const clock = /^(\d{1,3}):([0-5]\d)$/.exec(value);
  if (clock) {
    const seconds = Math.floor((Number(clock[1]) * 60 + Number(clock[2])) * progress);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }
  const decimal = /^([+-]?\d{1,12})(?:([.,])(\d{1,8}))?$/.exec(value);
  if (!decimal) return value;
  return (Number(value.replace(',', '.')) * progress).toFixed(decimal[3]?.length ?? 0)
    .replace('.', decimal[2] ?? '.');
}

// One hashed sample per layer, star and channel. Seeking never advances shared state.
export function starSample(seed: number, index: number, channel: number) {
  let value = (seed | 0) ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(channel + 1, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 16), 0x7feb352d);
  value = Math.imul(value ^ (value >>> 15), 0x846ca68b);
  return ((value ^ (value >>> 16)) >>> 0) / 0x100000000;
}

export const shortsSafe = { left: 64, top: 150, right: 910, bottom: 1400 };
export const portraitDiagramSize = 800;

type NativeLayout = Exclude<NonNullable<CosmicSceneSpec['layout']>, 'boxed-legacy'>;

const portraitDefaults: Record<CosmicSceneSpec['template'], NativeLayout> = {
  'starfield-hook': 'full-bleed-hero',
  'scale-compare': 'split-comparison',
  'orbit-diagram': 'immersive-diagram',
  'light-travel': 'vertical-flow',
  'gravity-well': 'immersive-diagram',
  'reflected-sunlight': 'split-comparison',
  'cutaway-layers': 'vertical-flow',
  'hydrothermal-ecosystem': 'immersive-diagram',
  'timeline-sweep': 'cinematic-data',
  'fact-callout': 'cinematic-data',
  'boundary-crossing': 'vertical-flow',
  'dual-clock': 'split-comparison',
  'tidal-deformation': 'immersive-diagram',
  'particle-field': 'immersive-diagram',
};

type PortraitLayout = {
  headingX: number;
  headingY: number;
  headingSize: number;
  align: 'middle' | 'start';
  diagramTop: number;
  diagramScale: number;
  footerY: number;
  sublabelBelow?: boolean;
};

const portraitLayouts: Record<NativeLayout, PortraitLayout> = {
  'full-bleed-hero': {
    headingX: 487, headingY: 258, headingSize: 76, align: 'middle',
    diagramTop: 374, diagramScale: 1.02, footerY: 1301, sublabelBelow: true,
  },
  'vertical-flow': {
    headingX: 90, headingY: 243, headingSize: 58, align: 'start',
    diagramTop: 392, diagramScale: 0.96, footerY: 1262,
  },
  'split-comparison': {
    headingX: 487, headingY: 249, headingSize: 59, align: 'middle',
    diagramTop: 397, diagramScale: 0.96, footerY: 1250,
  },
  'immersive-diagram': {
    headingX: 81, headingY: 253, headingSize: 62, align: 'start',
    diagramTop: 344, diagramScale: 1.04, footerY: 1298, sublabelBelow: true,
  },
  'cinematic-data': {
    headingX: 112, headingY: 267, headingSize: 66, align: 'start',
    diagramTop: 420, diagramScale: 0.94, footerY: 1279,
  },
};

export function nativePortraitLayout(scene: CosmicSceneSpec, width: number, height: number) {
  if (width >= height || scene.layout === 'boxed-legacy') return undefined;
  const name = scene.layout ?? portraitDefaults[scene.template];
  return { name, ...portraitLayouts[name] };
}
