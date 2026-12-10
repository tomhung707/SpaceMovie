
import React, { useId } from 'react';
import type { CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import type { CompiledShot } from '../../../contracts/timeline.schema.ts';
import type { VisualStageProps } from '../../../contracts/visual.types.ts';
import {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  shouldRenderNotToScaleLabel,
  type ProductionVisibilityPolicy,
} from '../../../contracts/visibility.ts';
import { cameraTransform } from '../motions/pose.ts';
import { ease } from '../rigs/geometry.ts';
import {
  HookDiagram, LightDiagram, OrbitDiagram, ScaleDiagram, PortraitHook, PortraitLight, PortraitOrbit, PortraitScale,
  ReflectedSunlightDiagram, type DiagramProps,
} from './CelestialDiagrams.tsx';
import { Badge, GuideProbe, Label, PlotFrame, Starfield } from './CosmicGraphics.tsx';
import {
  CutawayDiagram, FactDiagram, GravityDiagram, TimelineDiagram, HydrothermalDiagram,
  PortraitCutaway, PortraitFact, PortraitGravity, PortraitTimeline,
} from './ExplanatoryDiagrams.tsx';
import { BoundaryCrossing, DualClock, ParticleField, TidalDeformation } from './SemanticDiagrams.tsx';
import {
  diagramTheme, fallbackScene, layoutFor, nativePortraitLayout, orbitDeparts, plotHeight, plotWidth, portraitDiagramSize, progressAt, shortsSafe,
} from './scene.ts';

type CosmicStageProps = Omit<VisualStageProps, 'visualRegistry' | 'width' | 'height'> & {
  width: number;
  height: number;
};

const semanticTemplates = {
  'boundary-crossing': BoundaryCrossing,
  'dual-clock': DualClock,
  'tidal-deformation': TidalDeformation,
  'particle-field': ParticleField,
};

const templates = {
  ...semanticTemplates,
  'starfield-hook': HookDiagram,
  'scale-compare': ScaleDiagram,
  'orbit-diagram': OrbitDiagram,
  'light-travel': LightDiagram,
  'gravity-well': GravityDiagram,
  'reflected-sunlight': ReflectedSunlightDiagram,
  'cutaway-layers': CutawayDiagram,
  'hydrothermal-ecosystem': HydrothermalDiagram,
  'timeline-sweep': TimelineDiagram,
  'fact-callout': FactDiagram,
} satisfies Record<CosmicSceneSpec['template'], React.FC<DiagramProps>>;

const portraitTemplates = {
  ...semanticTemplates,
  'starfield-hook': PortraitHook,
  'scale-compare': PortraitScale,
  'orbit-diagram': PortraitOrbit,
  'light-travel': PortraitLight,
  'gravity-well': PortraitGravity,
  'reflected-sunlight': ReflectedSunlightDiagram,
  'cutaway-layers': PortraitCutaway,
  'hydrothermal-ecosystem': HydrothermalDiagram,
  'timeline-sweep': PortraitTimeline,
  'fact-callout': PortraitFact,
} satisfies typeof templates;

function headlineLines(headline: string, lineLimit: number) {
  if (headline.length <= lineLimit) return [headline];
  const breaks = Array.from(headline.matchAll(/\s+/g), ({ index }) => index).filter((index) => index > 0);
  const split = breaks.sort((a, b) => Math.abs(a - headline.length / 2) - Math.abs(b - headline.length / 2))[0];
  return split === undefined ? [headline] : [headline.slice(0, split), headline.slice(split).trimStart()];
}

export function CosmicExplainerStage({ shot, localFrame, fps, width, height, stylePack, timeline }: CosmicStageProps) {
  const id = `cosmic-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scene = shot.cosmicScene ?? fallbackScene(shot);
  const theme = diagramTheme(stylePack, scene);
  const visibilityPolicy = timeline?.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY;
  const showScaleBadge = shouldRenderNotToScaleLabel(scene.notToScaleLabel, visibilityPolicy);
  const progress = progressAt(localFrame, shot.localDurationFrames);
  const time = localFrame / fps;
  const native = nativePortraitLayout(scene, width, height);
  const diagramProps = { scene, theme, progress, time, motion: shot.motion, id, seed: shot.seed, portrait: !!native };
  if (native) return <NativePortrait {...{ shot, width, height, localFrame, native, diagramProps, visibilityPolicy }} />;

  const { portrait, scale, plotX, plotY, headingY, badgeY } = layoutFor(width, height);
  const Diagram = templates[scene.template];
  const camera = cameraTransform(shot.camera, localFrame, shot.localDurationFrames, shot.seed);
  const zoom = 1 + (camera.scale - 1) * 0.55 - (shot.motion === 'scale-reveal' ? 0.07 * (1 - ease(progress)) : 0);
  const offset = camera.translateX * 0.55 + (shot.motion === 'trajectory' ? 12 * (ease(progress) - 1) : 0);
  const centeredX = width / 2;
  const headingWidth = portrait ? width - 154 : Math.min(width - 180, 1290);
  const headingSize = portrait ? 63 : 57;
  const leading = headingSize * 1.12;
  const metricInDiagram = scene.template === 'light-travel' || scene.template === 'fact-callout'
    || (scene.template === 'orbit-diagram' && orbitDeparts(scene, shot.motion));
  const metric = metricInDiagram ? '' : [scene.metricValue, scene.metricUnit].filter(Boolean).join(' ');
  const lines = scene.headline ? headlineLines(scene.headline, portrait ? 37 : 54) : [];
  const lastBaseline = headingY + Math.max(0, lines.length - 1) * leading;
  const clipId = `${id}-plot`;
  const guideInPlot = scene.showGuideProbe && scene.template !== 'fact-callout';

  return <g data-cosmic-template={scene.template} data-cosmic-layout="boxed-legacy">
    <Starfield id={id} seed={shot.seed} time={time} width={width} height={height} theme={theme} />
    {(lines.length > 0 || scene.sublabel) && <g>
      <path d={`M${centeredX - 25} ${headingY - headingSize - 22}h50`}
        stroke={theme.accent} strokeWidth="4" strokeLinecap="round" />
      {lines.map((line, i) => <Label key={i} x={centeredX} y={headingY + i * leading} text={line}
        width={headingWidth} size={headingSize} fill={theme.highlight} weight={730} />)}
      {scene.sublabel && <Label x={centeredX} y={lastBaseline + (lines.length ? 43 : 0)} text={scene.sublabel}
        width={headingWidth} size={portrait ? 28 : 25} fill={theme.muted} />}
    </g>}
    <g transform={`translate(${plotX} ${plotY}) scale(${scale})`}>
      <defs><clipPath id={clipId}><rect x="23" y="23" width={plotWidth - 46} height={plotHeight - 46} rx="8" /></clipPath></defs>
      <PlotFrame theme={theme} />
      <g clipPath={`url(#${clipId})`}>
        <g transform={`translate(${plotWidth / 2 + offset} ${plotHeight / 2}) scale(${zoom}) translate(${-plotWidth / 2} ${-plotHeight / 2})`}>
          <Diagram {...diagramProps} />
        </g>
        {guideInPlot && <GuideProbe x={77} y={63} time={time} theme={theme} scale={0.42} />}
      </g>
    </g>
    {(metric || scene.calloutBadge) && <g transform={`translate(${centeredX} ${badgeY}) scale(${scale})`}>
      {metric && <Label x={scene.calloutBadge ? -202 : 0} y={10} text={metric}
        width={scene.calloutBadge ? 335 : 660} size={38} fill={theme.highlight} weight={730} />}
      {scene.calloutBadge && <Badge x={metric ? 194 : 0} y={0} text={scene.calloutBadge}
        width={metric ? 360 : 620} theme={theme} />}
    </g>}
    {showScaleBadge && scene.notToScaleLabel && <g transform={'translate(' + plotX + ' ' + badgeY + ') scale(' + scale + ')'}>
      <Badge x={0} y={0} anchor="start" text={scene.notToScaleLabel} theme={theme} width={236} />
    </g>}
  </g>;
}

type Annotation = NonNullable<CosmicSceneSpec['annotations']>[number];
const annotationPositions = ['top', 'mid-left', 'mid-right', 'bottom'] as const;

function annotationsByPosition(annotations: CosmicSceneSpec['annotations']) {
  const slots: Partial<Record<(typeof annotationPositions)[number], Annotation>> = {};
  for (const annotation of annotations ?? []) {
    const position = annotation.position && !slots[annotation.position]
      ? annotation.position : annotationPositions.find((item) => !slots[item]);
    if (position) slots[position] = annotation;
  }
  return slots;
}

function NativePortrait({ shot, width, height, localFrame, native, diagramProps, visibilityPolicy }: {
  shot: CompiledShot; width: number; height: number; localFrame: number;
  native: NonNullable<ReturnType<typeof nativePortraitLayout>>; diagramProps: DiagramProps;
  visibilityPolicy: Partial<ProductionVisibilityPolicy>;
}) {
  const { scene, theme, id, time, progress } = diagramProps;
  const { left, top, right, bottom } = shortsSafe;
  const { align, headingX, headingY, headingSize, footerY, sublabelBelow } = native;
  const center = (left + right) / 2;
  const clip = id + '-shorts-safe';
  const safeWidth = right - left;
  const sizeText = align === 'middle' ? safeWidth - 40 : right - headingX - 22;
  const lines = scene.headline ? headlineLines(scene.headline, headingSize >= 70 ? 24 : 31) : [];
  const leading = 0.99 * headingSize;
  const sublabelY = sublabelBelow ? footerY - 64 : headingY + Math.max(0, lines.length - 1) * leading + (lines.length ? 41 : 0);
  const slots = annotationsByPosition(scene.annotations);
  const hasMiddleNotes = !!(slots['mid-left'] || slots['mid-right']);
  const sublabels = scene.sublabel ? headlineLines(scene.sublabel, 57) : [];
  const subtitleBottom = sublabelY + Math.max(0, sublabels.length - 1) * 31;
  const middleY = Math.max(native.diagramTop + 13, sublabelBelow ? 397 : subtitleBottom + 28);
  const diagramTop = hasMiddleNotes ? Math.max(native.diagramTop, middleY + 33) : native.diagramTop;
  const diagramScale = Math.min(native.diagramScale, ((sublabelBelow ? sublabelY : footerY) - diagramTop - 16) / portraitDiagramSize);
  const camera = cameraTransform(shot.camera, localFrame, shot.localDurationFrames, shot.seed);
  const zoom = 1 + (camera.scale - 1) * 0.23;
  const offset = camera.translateX * 0.16;
  const stageScale = Math.min(width / 1080, height / 1920);
  const stageX = (width - 1080 * stageScale) / 2;
  const stageY = (height - 1920 * stageScale) / 2;
  const mid = portraitDiagramSize / 2;
  const Diagram = portraitTemplates[scene.template];
  const hidesMetric = scene.template === 'starfield-hook' || scene.template === 'light-travel' || scene.template === 'fact-callout'
    || (scene.template === 'orbit-diagram' && orbitDeparts(scene, shot.motion))
    || (scene.template === 'timeline-sweep' && scene.bodies?.some(({ label }) => label.split(' · ')[0] === scene.metricValue));
  const metric = hidesMetric ? '' : [scene.metricValue, scene.metricUnit].filter(Boolean).join(' ');
  const guide = scene.showGuideProbe && scene.template !== 'fact-callout';
  const wideBadge = !metric;
  const annotationBadge = (position: (typeof annotationPositions)[number], x: number, y: number, anchor: 'start' | 'end') => {
    const note = slots[position];
    return note && <Badge {...{ x, y, theme, anchor }} width={391} text={[note.label, note.value].filter(Boolean).join(' · ')} />;
  };

  return <g data-cosmic-template={scene.template} data-cosmic-layout={native.name}>
    <Starfield {...{ id, time, width, height, theme }} seed={shot.seed} />
    <g transform={'translate(' + stageX + ' ' + stageY + ') scale(' + stageScale + ')'}>
      <defs><clipPath id={clip}><rect x={left} y={top} width={safeWidth} height={bottom - top} /></clipPath></defs>
      <g data-shorts-safe="" clipPath={'url(#' + clip + ')'}>
        <g transform={'translate(' + (center + offset) + ' ' + (diagramTop + mid * diagramScale)
          + ') scale(' + diagramScale * zoom + ') translate(' + -mid + ' ' + -mid + ')'}>
          <Diagram {...diagramProps} />
        </g>
        {lines.length > 0 && !slots.top && <path d={'M' + (align === 'middle' ? center - 29 : headingX) + ' '
          + (headingY - headingSize - 17) + 'h58'} stroke={theme.accent} strokeWidth="4" strokeLinecap="round" />}
        {lines.map((line, index) => <Label key={index} x={headingX} y={headingY + leading * index} anchor={align}
          width={sizeText} size={headingSize} text={line} fill={theme.highlight} weight={750} />)}
        {sublabels.map((line, index) => <Label key={index} x={headingX} y={sublabelY + index * 31} anchor={align}
          width={sizeText} size={31} text={line} fill={theme.muted} />)}
        {metric && <Label x={align === 'middle' && !scene.calloutBadge ? center : 86} y={footerY + 11}
          anchor={align === 'middle' && !scene.calloutBadge ? 'middle' : 'start'} width={scene.calloutBadge ? 336 : 749}
          size={native.name === 'cinematic-data' ? 55 : 41} text={metric} fill={theme.highlight} weight={730} />}
        {scene.calloutBadge && <Badge x={wideBadge ? center : 892} y={footerY} anchor={wideBadge ? 'middle' : 'end'}
          width={wideBadge ? 498 : 448} text={scene.calloutBadge} theme={theme} />}
        {shouldRenderNotToScaleLabel(scene.notToScaleLabel, visibilityPolicy) && scene.notToScaleLabel && (
          <Badge x={76} y={1367} anchor="start" text={scene.notToScaleLabel} theme={theme} width={409} />
        )}
        {guide && <GuideProbe x={823} y={177} time={time} theme={theme} scale={0.34} />}
        {annotationBadge('top', 76, 175, 'start')}
        {annotationBadge('mid-left', 76, middleY, 'start')}
        {annotationBadge('mid-right', 898, middleY, 'end')}
        {annotationBadge('bottom', 898, 1367, 'end')}
      </g>
    </g>
  </g>;
}
