import React from 'react';
import { Thumbnail, type PlayerRef } from '@remotion/player';
import type { FilmProps } from '../composition/Film.tsx';
import { Film } from '../composition/Film.tsx';

export function SelectField<T extends string>({ label,value,options,change }: {
  label: string; value: T; options: readonly {value:T;label:string}[]; change: (value:T)=>void;
}) {
  return (
    <label>
      <span>{label}</span>
      <select value={value} onChange={(event) => change(event.target.value as T)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

export function KeyframeStrip({ render, player }: { render: FilmProps; player: React.RefObject<PlayerRef|null> }) {
  const {timeline,styleOverride} = render;
  const thumbnailStyle = styleOverride?.hd2d ? {
    ...styleOverride, renderer:'hd2d-25d' as const, hd2d:{
      ...styleOverride.hd2d, previewProfile:{...styleOverride.hd2d.previewProfile,pixelScale:.25},
    },
  } : styleOverride;
  const count = timeline.totalFrames-1;
  const frames = [...new Set([0,Math.round(count/3),Math.round(count*2/3),count])];
  return (
    <div className="keyframes" role="group" aria-label="Khung hình chính">
      {frames.map((frame) => (
        <button type="button" key={frame} title={`Xem khung hình ${frame}`} onClick={() => {
          player.current?.pause();
          player.current?.seekTo(frame);
        }}>
          <Thumbnail component={Film} inputProps={{...render,styleOverride:thumbnailStyle,qualityProfile:'preview'}}
            frameToDisplay={frame} durationInFrames={timeline.totalFrames} fps={timeline.fps}
            compositionWidth={timeline.width} compositionHeight={timeline.height}
            style={{width:'100%',aspectRatio:`${timeline.width} / ${timeline.height}`}} />
          <span>f{frame}</span>
        </button>
      ))}
    </div>
  );
}
