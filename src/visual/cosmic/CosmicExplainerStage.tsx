
import React, { useId } from 'react';
import type { CosmicSceneSpec } from '../../../contracts/brief.schema.ts';
import type { VisualStageProps } from '../../../contracts/visual.types.ts';
import { cameraTransform } from '../motions/pose.ts';
import { ease } from '../rigs/geometry.ts';
import { HookDiagram, LightDiagram, OrbitDiagram, ScaleDiagram, type DiagramProps } from './CelestialDiagrams.tsx';
import { Badge, GuideProbe, Label, PlotFrame, Starfield } from './CosmicGraphics.tsx';
import { CutawayDiagram, FactDiagram, GravityDiagram, TimelineDiagram } from './ExplanatoryDiagrams.tsx';
import { diagramTheme, fallbackScene, layoutFor, plotHeight, plotWidth, progressAt } from './scene.ts';

type CosmicStageProps = Omit<VisualStageProps, 'visualRegistry' | 'width' | 'height'> & {
  width: number;
  height: number;
};

const templates = {
  'starfield-hook': HookDiagram,
  'scale-compare': ScaleDiagram,
  'orbit-diagram': OrbitDiagram,
  'light-travel': LightDiagram,
  'gravity-well': GravityDiagram,
  'cutaway-layers': CutawayDiagram,
  'timeline-sweep': TimelineDiagram,
  'fact-callout': FactDiagram,
} satisfies Record<CosmicSceneSpec['template'], React.FC<DiagramProps>>;

function headlineLines(headline: string, lineLimit: number) {
  if (headline.length <= lineLimit) return [headline];
  const breaks = Array.from(headline.matchAll(/\s+/g), ({ index }) => index).filter((index) => index > 0);
  const split = breaks.sort((a, b) => Math.abs(a - headline.length / 2) - Math.abs(b - headline.length / 2))[0];
  return split === undefined ? [headline] : [headline.slice(0, split), headline.slice(split).trimStart()];
}

export function CosmicExplainerStage({ shot, localFrame, fps, width, height, stylePack }: CosmicStageProps) {
  const id = `cosmic-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scene = shot.cosmicScene ?? fallbackScene(shot);
  const theme = diagramTheme(stylePack, scene);
  const progress = progressAt(localFrame, shot.localDurationFrames);
  const time = localFrame / fps;
  const { portrait, scale, plotX, plotY, headingY, badgeY } = layoutFor(width, height);
  const Diagram = templates[scene.template];
  const camera = cameraTransform(shot.camera, localFrame, shot.localDurationFrames, shot.seed);
  const zoom = 1 + (camera.scale - 1) * 0.55 - (shot.motion === 'scale-reveal' ? 0.07 * (1 - ease(progress)) : 0);
  const offset = camera.translateX * 0.55 + (shot.motion === 'trajectory' ? 12 * (ease(progress) - 1) : 0);
  const centeredX = width / 2;
  const headingWidth = portrait ? width - 154 : Math.min(width - 180, 1290);
  const headingSize = portrait ? 63 : 57;
  const leading = headingSize * 1.12;
  const metricInDiagram = scene.template === 'light-travel' || scene.template === 'fact-callout';
  const metric = metricInDiagram ? '' : [scene.metricValue, scene.metricUnit].filter(Boolean).join(' ');
  const lines = scene.headline ? headlineLines(scene.headline, portrait ? 37 : 54) : [];
  const lastBaseline = headingY + Math.max(0, lines.length - 1) * leading;
  const clipId = `${id}-plot`;
  const guideInPlot = scene.showGuideProbe && scene.template !== 'fact-callout';

  return <g data-cosmic-template={scene.template}>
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
          <Diagram scene={scene} theme={theme} progress={progress} time={time} motion={shot.motion} />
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
  </g>;
}
