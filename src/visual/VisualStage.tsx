import React from 'react';
import type { VisualStageProps } from '../../contracts/visual.types.ts';
import { cameraTransform } from './motions/pose.ts';
import { StickmanRig } from './rigs/StickmanRig.tsx';
import { BackgroundScene } from './scenes/BackgroundScene.tsx';

export const VisualStage: React.FC<VisualStageProps> = ({
  shot,
  localFrame,
  fps,
  stylePack,
  visualRegistry,
}) => {
  const cam = cameraTransform(shot.camera, localFrame, shot.localDurationFrames, shot.seed);
  const charEntry = visualRegistry.characters.find((c) => c.id === shot.character);
  const charPalette = charEntry?.palette ?? {
    shirt: stylePack.palette.secondary,
    head: '#FFF9EF',
    accent: stylePack.palette.accent,
  };
  const { accent, secondary } = stylePack.palette;
  const filterId = `style-filter-${stylePack.id}`;
  const hasWobble = stylePack.svgFilters.handDrawnWobble.enabled;

  return (
    <g filter={hasWobble ? `url(#${filterId})` : undefined}>
      {hasWobble && (
        <defs>
          <filter id={filterId}>
            <feTurbulence
              type="fractalNoise"
              baseFrequency={stylePack.svgFilters.handDrawnWobble.baseFrequency}
              numOctaves={2}
              seed={shot.seed}
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale={stylePack.svgFilters.handDrawnWobble.scale}
            />
          </filter>
        </defs>
      )}
      <g
        transform={`translate(${540 + cam.translateX} ${960 + cam.translateY}) scale(${cam.scale}) translate(-540 -960)`}
      >
        <BackgroundScene kind={shot.background} stylePack={stylePack} />
        <StickmanRig
          motion={shot.motion}
          expression={shot.expression}
          frame={localFrame}
          durationFrames={shot.localDurationFrames}
          fps={fps}
          stylePack={stylePack}
          characterPalette={charPalette}
        />
        {shot.motion === 'think' && (
          <g fill={accent}>
            <circle cx="710" cy="730" r="11" />
            <circle cx="741" cy="690" r="16" />
            <text x="758" y="665" fontSize="95" fontWeight="900" fontFamily="Arial">
              ?
            </text>
          </g>
        )}
        {shot.motion === 'celebrate' &&
          localFrame > 45 &&
          Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            return (
              <path
                key={i}
                d={`M${540 + Math.cos(a) * 190} ${760 + Math.sin(a) * 190}l${Math.cos(a) * 45} ${Math.sin(a) * 45}`}
                stroke={i % 2 ? secondary : accent}
                strokeWidth="13"
                strokeLinecap="round"
              />
            );
          })}
      </g>
    </g>
  );
};
