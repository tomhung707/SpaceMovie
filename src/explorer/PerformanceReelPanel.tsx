import { Player, type PlayerRef } from '@remotion/player';
import React, { useRef } from 'react';
import {
  TOMHUNG_PERFORMANCE_BEATS, TOMHUNG_PERFORMANCE_REEL, TomHungPerformanceReel,
} from '../visual/motion-engine/TomHungPerformanceReel.tsx';
import { PlaybackControls } from './PlaybackControls.tsx';

export function PerformanceReelPanel() {
  const player = useRef<PlayerRef>(null);
  const { width, height, fps, durationInFrames } = TOMHUNG_PERFORMANCE_REEL;
  return <div className="workbench">
    <main className="preview" aria-label="TomHưng · Performance Reel">
      <div className="viewport">
        <div className="portrait">
          <Player ref={player} component={TomHungPerformanceReel} fps={fps}
            durationInFrames={durationInFrames} compositionWidth={width} compositionHeight={height}
            loop style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
      <PlaybackControls player={player} duration={durationInFrames} silent />
    </main>
    <aside className="inspector" aria-label="Động tác TomHưng">
      <section>
        <h2>Động tác TomHưng</h2>
        <div className="contact-bar">
          {TOMHUNG_PERFORMANCE_BEATS.map(({ frame, label }) => <button type="button" key={frame} onClick={() => {
            player.current?.pause();
            player.current?.seekTo(frame + 14);
          }}>{label}</button>)}
        </div>
      </section>
    </aside>
  </div>;
}
