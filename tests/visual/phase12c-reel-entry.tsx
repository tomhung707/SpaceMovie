import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { TOMHUNG_PERFORMANCE_REEL, TomHungPerformanceReel } from '../../src/visual/motion-engine/TomHungPerformanceReel.tsx';

function ReviewRoot() {
  return <Composition id="TomHungPerformanceReel" component={TomHungPerformanceReel} {...TOMHUNG_PERFORMANCE_REEL} />;
}

registerRoot(ReviewRoot);
