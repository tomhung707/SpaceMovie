import React from 'react';
import { Html5Audio, Sequence, staticFile } from 'remotion';
import type { DuckingConfig, SfxCue } from '../../contracts/audio.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';
import type { VoSpan } from '../../contracts/timeline.schema.ts';
import { computeDuckingGain } from '../audio/mix/ducking.ts';
import { msToFrame } from '../../contracts/timebase.ts';

export type AudioTrackLayerProps = {
  voSpans: VoSpan[];
  sfxCues: SfxCue[];
  ducking: DuckingConfig;
  audioRegistry: AudioRegistry;
  fps?: number;
};

export const AudioTrackLayer: React.FC<AudioTrackLayerProps> = ({
  voSpans,
  sfxCues,
  ducking,
  audioRegistry,
  fps = 30,
}) => {
  const sfxById = new Map(audioRegistry.sfx.map((s) => [s.id, s]));

  return (
    <>
      {voSpans.map((span) => (
        <Sequence
          key={`vo-${span.shotId}`}
          from={span.globalStartFrame}
          durationInFrames={span.durationFrames}
        >
          <Html5Audio
            src={staticFile(span.audioPath)}
            startFrom={span.sourceStartMs ? msToFrame(span.sourceStartMs, fps) : 0}
            volume={1}
          />
        </Sequence>
      ))}
      {sfxCues.map((cue) => {
        const asset = sfxById.get(cue.sfxAssetId);
        if (!asset) return null;
        return (
          <Sequence
            key={cue.id}
            from={cue.globalFrame}
            durationInFrames={cue.durationFrames}
          >
            <Html5Audio
              src={staticFile(asset.path)}
              volume={(localF) => {
                const globalF = cue.globalFrame + localF;
                const duckMultiplier =
                  voSpans.length > 0
                    ? computeDuckingGain(globalF, voSpans, ducking) /
                      Math.max(0.001, ducking.baseGain)
                    : 1;
                return Math.max(0, Math.min(1, cue.volume * duckMultiplier));
              }}
            />
          </Sequence>
        );
      })}
    </>
  );
};
