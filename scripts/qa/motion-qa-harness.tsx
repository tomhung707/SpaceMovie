import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import visualRegistryJson from '../../assets/visual.registry.json';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import type { CompiledTimeline } from '../../contracts/timeline.schema.ts';
import { activeShotFromTimeline } from '../../src/compiler/timeline-compiler.ts';
import { VisualStage } from '../../src/visual/VisualStage.tsx';
import { getStylePack } from '../../src/visual/styles/index.ts';

declare global {
  interface Window {
    __setQaState?: (next: { timeline: CompiledTimeline; frame: number }) => void;
    __qaReady?: boolean;
  }
}

const visualRegistry = VisualRegistrySchema.parse(visualRegistryJson);

function QaApp() {
  const [state, setState] = useState<{ timeline: CompiledTimeline; frame: number } | null>(null);

  useEffect(() => {
    window.__setQaState = (next) => {
      setState(next);
    };
    window.__qaReady = true;
    return () => {
      delete window.__setQaState;
      delete window.__qaReady;
    };
  }, []);

  if (!state) return null;
  const { timeline, frame } = state;
  const { shot, localFrame } = activeShotFromTimeline(timeline, frame);
  const stylePack = getStylePack(timeline.style);
  const overlapFrames = shot.transitionIn.overlapFrames;
  const inTransition =
    shot.index > 0 &&
    shot.transitionIn.type !== 'cut' &&
    overlapFrames > 0 &&
    frame >= shot.globalStartFrame &&
    frame < shot.globalStartFrame + overlapFrames;
  const prevShot = inTransition ? timeline.shots[shot.index - 1] : null;
  const prevLocalFrame = prevShot
    ? Math.max(0, Math.min(prevShot.localDurationFrames - 1, frame - prevShot.globalStartFrame))
    : 0;
  const transitionProgress = inTransition
    ? (frame - shot.globalStartFrame + 1) / (overlapFrames + 1)
    : 1;

  return (
    <div style={{ width: timeline.width, height: timeline.height, background: stylePack.palette.paper }}>
      <svg
        id="qa-stage-svg"
        viewBox={`0 0 ${timeline.width} ${timeline.height}`}
        width={timeline.width}
        height={timeline.height}
        style={{ display: 'block' }}
      >
        <VisualStage
          shot={shot}
          localFrame={localFrame}
          fps={timeline.fps}
          width={timeline.width}
          height={timeline.height}
          stylePack={stylePack}
          visualRegistry={visualRegistry}
          timeline={timeline}
          globalFrame={frame}
          prevShot={prevShot}
          prevLocalFrame={prevLocalFrame}
          transitionProgress={transitionProgress}
        />
      </svg>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<QaApp />);
