import React, { useMemo } from 'react';
import { AbsoluteFill } from 'remotion';
import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';
import { Atmosphere } from './Atmosphere.tsx';
import { Hd2dLayeredFallback } from './Hd2dLayeredFallback.tsx';
import { Hd2dWebgl } from './Hd2dWebgl.tsx';
import { hd2dOptions, prepareScene, sampleStageFrame } from './frame.ts';

export function Hd2dStage(props: Hd2dStageProps) {
  const { shot,visualRegistry,stylePack,qualityProfile,width,height } = props;
  const scene = useMemo(() => prepareScene({shot,visualRegistry}),[shot,visualRegistry]);
  const frame = sampleStageFrame(props,scene);
  const config = hd2dOptions(stylePack);
  const profile = qualityProfile === 'final' ? config.finalProfile : config.previewProfile;
  const layered = stylePack.renderer === 'hd2d-25d';
  return (
    <AbsoluteFill style={{overflow:'hidden'}} data-hd2d-renderer={layered ? 'hd2d-25d' : 'hd2d-three'}>
      {layered
        ? <Hd2dLayeredFallback frame={frame} width={width} height={height} pixelScale={profile.pixelScale} shadows={config.shadowsEnabled} />
        : <Hd2dWebgl frame={frame} width={width} height={height} options={{
          pixelScale:profile.pixelScale,shadowMapSize:profile.shadowMapSize,pixelDensity:config.pixelDensity,shadows:config.shadowsEnabled,
        }} />}
      <Atmosphere frame={frame} width={width} height={height} pixelScale={profile.pixelScale}
        bloom={config.bloomEnabled ? profile.bloomIntensity : 0}
        tilt={config.tiltShiftAmount*(.6+.4*profile.dofSamples/32)} vignette={config.vignetteIntensity} />
    </AbsoluteFill>
  );
}
