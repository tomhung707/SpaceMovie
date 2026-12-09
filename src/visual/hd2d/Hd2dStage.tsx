import React from 'react';
import { AbsoluteFill } from 'remotion';
import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';

/**
 * Minimal Lead placeholder for HD-2D rendering before Codex Visual implements
 * the full Three.js / @remotion/three & layered 2.5D fallback stage in Gate A.
 */
export const Hd2dStage: React.FC<Hd2dStageProps> = ({
  shot,
  localFrame,
  stylePack,
  qualityProfile,
}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: stylePack.palette.paper,
        color: stylePack.palette.ink,
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily: 'monospace',
      }}
    >
      <div style={{ textAlign: 'center', opacity: 0.75 }}>
        <div>HD-2D Stage Stub ({qualityProfile})</div>
        <div>
          {shot.id} | {shot.background} | {shot.character} | frame {localFrame}
        </div>
      </div>
    </AbsoluteFill>
  );
};
