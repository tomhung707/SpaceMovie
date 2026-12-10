import { createElement } from 'react';
import { Composition, registerRoot } from 'remotion';
import { Phase12UniverseJourney } from './Phase12UniverseJourney.tsx';
import { DURATION, FPS, HEIGHT, WIDTH } from './phase12-universe-data.ts';

function Phase12RemotionRoot() {
  return createElement(Composition, {
    id: 'Phase12HybridC',
    component: Phase12UniverseJourney,
    durationInFrames: DURATION,
    fps: FPS,
    width: WIDTH,
    height: HEIGHT,
  });
}

registerRoot(Phase12RemotionRoot);
