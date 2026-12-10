import React, { useId } from 'react';
import type { VisualStageProps } from '../../contracts/visual.types.ts';
import { CosmicMotionStage } from './motion-engine/CosmicMotionStage.tsx';
import { CosmicExplainerStage } from './cosmic/CosmicExplainerStage.tsx';
import { cameraTransform } from './motions/pose.ts';
import { gestureTiming, gestureWeights, phaseProgress } from './motions/timing.ts';
import { StickmanRig } from './rigs/StickmanRig.tsx';
import { BackgroundScene, ForegroundScene } from './scenes/BackgroundScene.tsx';

export const VisualStage: React.FC<VisualStageProps> = (props) => {
  const { shot, localFrame, fps, stylePack, visualRegistry, width, height } = props;
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  if (stylePack.renderer === 'svg-motion') {
    return <CosmicMotionStage {...props} width={width ?? props.timeline?.width ?? 1080} height={height ?? props.timeline?.height ?? 1920} />;
  }
  if (stylePack.renderer === 'svg-cosmic') {
    return <CosmicExplainerStage shot={shot} localFrame={localFrame} fps={fps}
      width={width ?? 1080} height={height ?? 1920} stylePack={stylePack} timeline={props.timeline} />;
  }
  const camera = cameraTransform(shot.camera, localFrame, shot.localDurationFrames, shot.seed);
  const character = visualRegistry.characters.find(({ id }) => id === shot.character);
  const characterPalette = character?.palette ?? { shirt: stylePack.palette.secondary, head: '#FFF9EF' };
  const kind = visualRegistry.backgrounds.find(({ id }) => id === shot.background)?.kind ?? shot.background;
  const { ink, accent, secondary } = stylePack.palette;
  const { paperGrain, handDrawnWobble, dropShadow, parallaxDepth } = stylePack.svgFilters;
  const grain = `grain-${id}`;
  const wobble = `wobble-${id}`;
  const shadow = `shadow-${id}`;
  const shadowFilter = dropShadow.enabled ? `url(#${shadow})` : undefined;
  const progress = phaseProgress(localFrame, 0, shot.localDurationFrames - 1);
  const depth = parallaxDepth.enabled ? parallaxDepth.layerSpreadPx * (progress - 0.5) : 0;
  const { amount } = gestureWeights(localFrame, shot.localDurationFrames, fps);
  const { action, hold, end } = gestureTiming(shot.localDurationFrames, fps);
  const burst = phaseProgress(localFrame, hold, Math.min(end, hold + fps * 0.9));
  const seed = Math.abs(shot.seed % 2147483646) + 1;

  return (
    <g>
      <defs>
        {paperGrain.enabled && (
          <filter id={grain} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feTurbulence type="fractalNoise" baseFrequency={paperGrain.baseFrequency} numOctaves="2" seed={seed} />
            <feColorMatrix values={`0 0 0 0 .16   0 0 0 0 .13   0 0 0 0 .10   ${paperGrain.opacity} 0 0 0 0`} />
          </filter>
        )}
        {handDrawnWobble.enabled && (
          <filter id={wobble}>
            <feTurbulence type="fractalNoise" baseFrequency={handDrawnWobble.baseFrequency} numOctaves="2" seed={seed} result="noise" />
            <feDisplacementMap in="SourceGraphic" in2="noise" scale={handDrawnWobble.scale} />
          </filter>
        )}
        {dropShadow.enabled && (
          <filter id={shadow} x="-30%" y="-30%" width="160%" height="170%" colorInterpolationFilters="sRGB">
            <feDropShadow dx={dropShadow.dx} dy={dropShadow.dy} stdDeviation={dropShadow.blur}
              floodColor={ink} floodOpacity={dropShadow.opacity} />
          </filter>
        )}
      </defs>
      <g transform={`translate(${540 + camera.translateX} ${960 + camera.translateY}) scale(${camera.scale}) translate(-540 -960)`}>
        <BackgroundScene kind={kind} stylePack={stylePack} depth={depth} shadowFilter={shadowFilter}
          grainFilter={paperGrain.enabled ? `url(#${grain})` : undefined} />
        <g filter={handDrawnWobble.enabled ? `url(#${wobble})` : undefined}>
          <StickmanRig motion={shot.motion} expression={shot.expression} frame={localFrame}
            durationFrames={shot.localDurationFrames} fps={fps} seed={shot.seed}
            stylePack={stylePack} characterId={shot.character} characterPalette={characterPalette} shadowFilter={shadowFilter} />
        </g>
        {shot.motion === 'think' && amount > 0 && (
          <g fill={accent} opacity={amount}>
            <circle cx="677" cy="856" r="10" />
            <circle cx="705" cy="820" r="14" />
            <text x="713" y="806" fontSize="74" fontWeight="900" fontFamily="Arial">?</text>
          </g>
        )}
        {shot.motion === 'celebrate' && hold > action + 1 && localFrame >= hold && burst < 1 && (
          <g opacity={1 - burst} strokeWidth="10" strokeLinecap="round">
            {Array.from({ length: 10 }, (_, i) => {
              const a = i * Math.PI / 5;
              const radius = 178 + burst * 84;
              return <path key={i} stroke={i % 2 ? secondary : accent}
                d={`M${540 + Math.cos(a) * radius} ${915 + Math.sin(a) * radius}l${Math.cos(a) * 35} ${Math.sin(a) * 35}`} />;
            })}
          </g>
        )}
        {parallaxDepth.enabled && <ForegroundScene kind={kind} stylePack={stylePack} depth={depth} shadowFilter={shadowFilter} />}
      </g>
    </g>
  );
};
