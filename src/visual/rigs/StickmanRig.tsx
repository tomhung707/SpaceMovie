import React from 'react';
import type { StylePack } from '../../../contracts/style.schema.ts';
import { pose } from '../motions/pose.ts';

const Limb: React.FC<{
  x: number;
  y: number;
  angle: number;
  knee?: number;
  length: number;
  tail: number;
}> = ({ x, y, angle, knee = 0, length, tail }) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    <path d={`M0 0 V${length}`} />
    <g transform={`translate(0 ${length}) rotate(${knee})`}>
      <path d={`M0 0 V${tail}`} />
    </g>
  </g>
);

export type StickmanRigProps = {
  motion: string;
  expression: string;
  frame: number;
  durationFrames: number;
  fps: number;
  stylePack: StylePack;
  characterPalette: {
    shirt: string;
    head: string;
    accent?: string;
  };
};

export const StickmanRig: React.FC<StickmanRigProps> = ({
  motion,
  expression,
  frame,
  durationFrames,
  fps,
  stylePack,
  characterPalette,
}) => {
  const p = pose(motion, frame, durationFrames, fps);
  const ink = stylePack.palette.ink;

  return (
    <g
      transform={`translate(${540 + p.x} ${990 + p.y})`}
      stroke={ink}
      strokeWidth={stylePack.stroke.width + 2}
      strokeLinecap={stylePack.stroke.lineCap}
      strokeLinejoin={stylePack.stroke.lineJoin}
      fill="none"
    >
      <ellipse
        cx="0"
        cy={350 - p.y}
        rx="120"
        ry="18"
        fill={ink}
        opacity=".12"
        stroke="none"
      />
      <Limb x={-15} y={128} angle={p.leftLeg} knee={p.leftKnee} length={108} tail={110} />
      <Limb x={15} y={128} angle={p.rightLeg} knee={p.rightKnee} length={108} tail={110} />
      <Limb x={-54} y={-30} angle={p.leftArm} knee={-10} length={85} tail={78} />
      <Limb x={54} y={-30} angle={p.rightArm} knee={12} length={85} tail={78} />
      <rect
        x="-62"
        y="-62"
        width="124"
        height="200"
        rx="48"
        fill={characterPalette.shirt}
      />
      <g transform={`rotate(${p.head} 0 -70)`}>
        <circle cx="0" cy="-155" r="98" fill={characterPalette.head} />
        <path
          d="M-76 -219 Q-37 -267 16 -250 Q60 -245 77 -215"
          fill={ink}
          strokeWidth="5"
        />
        {frame % 96 < 5 ? (
          <path d="M-48 -160h24 M24 -160h24" strokeWidth="8" />
        ) : (
          <>
            <ellipse cx="-36" cy="-160" rx="8" ry="13" fill={ink} stroke="none" />
            <ellipse cx="36" cy="-160" rx="8" ry="13" fill={ink} stroke="none" />
          </>
        )}
        <path
          strokeWidth="7"
          d={
            expression === 'worried'
              ? 'M-35 -116 Q0 -142 35 -116'
              : expression === 'happy'
                ? 'M-35 -126 Q0 -83 35 -126'
                : 'M-22 -118 Q0 -106 22 -118'
          }
        />
      </g>
    </g>
  );
};
