import React from 'react';
import type { StylePack } from '../../../contracts/style.schema.ts';
import { pose } from '../motions/pose.ts';
import { gestureWeights } from '../motions/timing.ts';
import { getExpression } from './expressions.ts';
import { rig } from './geometry.ts';

const heads: Record<string, { hair: string; detail?: string }> = {
  minh: { hair: 'M-90 -190Q-82 -256 0 -257Q69 -257 94 -204Q44 -227 12 -218L-23 -202L-12 -227Q-55 -207 -90 -190Z' },
  lan: {
    hair: 'M-96 -169Q-112 -258 -21 -265Q63 -285 90 -216Q52 -209 25 -234Q-21 -185 -96 -169Z',
    detail: 'M-81 -195l38 -15m-31 24 30 -12',
  },
  bao: {
    hair: 'M-96 -180Q-120 -219 -83 -231Q-79 -268 -45 -253Q-20 -283 11 -258Q55 -279 72 -244Q106 -242 93 -199Q50 -214 27 -222Q-20 -194 -96 -180Z',
    detail: 'M-61 -154h45v27h-45z M16 -154h45v27H16z M-16 -147h32',
  },
};

type LimbProps = {
  x: number;
  y: number;
  angle: number;
  bend: number;
  upper: number;
  lower: number;
  sleeve?: string;
  endColor: string;
  paper: boolean;
  leg?: boolean;
  filled: boolean;
};

const Limb: React.FC<LimbProps> = ({ x, y, angle, bend, upper, lower, sleeve, endColor, paper, leg, filled }) => (
  <g transform={`translate(${x} ${y}) rotate(${angle})`}>
    {filled ? (
      <path
        d={paper ? `M-21 -10L22 -8L17 ${upper + 12}L-16 ${upper + 10}Z` : `M0 0V${upper}`}
        fill={sleeve}
        stroke={sleeve}
        strokeWidth={paper ? 2 : leg ? 46 : 39}
      />
    ) : <path d={`M0 0V${upper}`} />}
    <g transform={`translate(0 ${upper}) rotate(${bend})`}>
      {filled ? (
        <path
          d={paper ? `M-17 -6L17 -10L14 ${lower}L-13 ${lower - 2}Z` : `M0 0V${lower - 14}`}
          fill={sleeve}
          stroke={sleeve}
          strokeWidth={paper ? 2 : leg ? 35 : 30}
        />
      ) : <path d={`M0 0V${leg ? lower - 8 : lower}`} />}
      {leg ? (
        <g transform={`translate(0 ${lower}) rotate(${-angle - bend})`} data-sole="">
          <path
            d={paper ? 'M-17 -30L17 -22L36 -9V0H-19Z' : filled ? 'M-19 -30H7Q17 -29 21 -19Q41 -16 38 0H-20Z' : 'M-9 -10H13Q23 -10 24 0H-11Z'}
            fill={endColor}
            stroke="none"
          />
        </g>
      ) : filled && <circle cy={lower} r={paper ? 17 : 21} fill={endColor} strokeWidth={paper ? 0 : 4} />}
      {paper && <circle r="6" fill={endColor} opacity=".7" stroke="none" />}
    </g>
  </g>
);

export type StickmanRigProps = {
  motion: string;
  expression: string;
  frame: number;
  durationFrames: number;
  fps: number;
  seed?: number;
  characterId?: string;
  stylePack: StylePack;
  characterPalette: { shirt: string; head: string; accent?: string };
  shadowFilter?: string;
};

export const StickmanRig: React.FC<StickmanRigProps> = ({
  motion, expression, frame, durationFrames, fps, seed = 42, characterId = 'minh',
  stylePack, characterPalette, shadowFilter,
}) => {
  const p = pose(motion, frame, durationFrames, fps, seed);
  const { ink, accent } = stylePack.palette;
  const { shirt, head, accent: trim = accent } = characterPalette;
  const paper = stylePack.dimension === '2.5d';
  const cartoon = stylePack.id === 'flat-cartoon-v1';
  const filled = paper || cartoon;
  const face = getExpression(expression);
  const design = Object.hasOwn(heads, characterId) ? heads[characterId] : heads.minh;
  const { amount } = gestureWeights(frame, durationFrames, fps);
  const speaking = motion === 'talk' && amount > 0.15;
  const blink = (frame + 11 + Math.abs(seed % 29)) % Math.max(5, Math.round(fps * 2.8)) < Math.max(1, Math.round(fps / 10));
  const spread = Math.abs(p.leftLeg - p.rightLeg);
  const rootX = rig.centerX + p.x;
  const rootY = rig.centerY + p.y;

  return (
    <g>
      <ellipse cx={rootX + 9} cy={rig.floorY + 4} rx={75 + spread * 0.45} ry={paper ? 24 : 12}
        fill={ink} opacity={paper ? 0.23 : 0.13} />
      <g transform={`translate(${rootX} ${rootY})`} filter={shadowFilter}
        fill="none" stroke={ink} strokeWidth={stylePack.stroke.width} strokeLinecap={stylePack.stroke.lineCap}
        strokeLinejoin={stylePack.stroke.lineJoin}>
        <Limb x={rig.hip.x} y={rig.hip.y} angle={p.rightLeg} bend={p.rightKnee} upper={rig.hip.upper}
          lower={rig.hip.lower} sleeve={ink} endColor={ink} paper={paper} leg filled={filled} />
        <Limb x={-rig.hip.x} y={rig.hip.y} angle={p.leftLeg} bend={p.leftKnee} upper={rig.hip.upper}
          lower={rig.hip.lower} sleeve={ink} endColor={filled ? trim : ink} paper={paper} leg filled={filled} />
        <Limb x={rig.shoulder.x} y={rig.shoulder.y} angle={p.rightArm} bend={paper ? 18 : 22}
          upper={rig.shoulder.upper} lower={rig.shoulder.lower} sleeve={shirt} endColor={head} paper={paper} filled={filled} />
        <path
          d={paper ? 'M-57 -66L61 -59L73 134L-70 130Z'
            : cartoon ? 'M-45 -69Q0 -83 56 -65Q74 -59 81 0L83 103Q78 147 26 148H-32Q-80 145 -82 111L-73 -28Q-70 -55 -45 -69Z'
              : 'M-59 -25Q-59 -65 -16 -65H16Q59 -65 59 -25V100Q59 137 21 137H-21Q-59 137 -59 100Z'}
          fill={shirt}
        />
        {filled && <path d={paper ? 'M-46 -56L49 -49L44 -31L-44 -38Z' : 'M-68 65Q0 81 73 64V83Q0 101 -68 86Z'}
          fill={trim} stroke="none" />}
        <Limb x={-rig.shoulder.x} y={rig.shoulder.y} angle={p.leftArm} bend={paper ? -18 : -22}
          upper={rig.shoulder.upper} lower={rig.shoulder.lower} sleeve={shirt} endColor={head} paper={paper} filled={filled} />
        <g transform={`rotate(${p.head} ${rig.neck.x} ${rig.neck.y})`}>
          {paper ? <path d="M-93 -208L-55 -249L30 -253L88 -212L100 -143L65 -78L-22 -63L-83 -102Z" fill={head} />
            : <ellipse cy={cartoon ? -147 : -155} rx={cartoon ? 106 : 95} ry={cartoon ? 99 : 95} fill={head} />}
          <path d={design.hair} fill={ink} stroke="none" />
          {design.detail && <path d={design.detail} transform={characterId === 'bao' ? 'translate(0 -12)' : undefined}
            stroke={characterId === 'lan' ? trim : ink} strokeWidth="5" />}
          {face.brows && <path d={face.brows} strokeWidth="6" />}
          {blink ? <path d="M-47 -153h22 M25 -153h22" strokeWidth="6" /> :
            <g fill={ink} stroke="none">
              <ellipse cx="-36" cy="-153" rx={cartoon ? 10 : 7} ry={cartoon ? 16 : 11} />
              <ellipse cx="36" cy="-153" rx={cartoon ? 10 : 7} ry={cartoon ? 16 : 11} />
            </g>}
          {cartoon && <path d="M-74 -126h16 M58 -126h16" stroke={trim} strokeWidth="10" />}
          {speaking ? <ellipse cy="-115" rx="22" ry={5 + Math.abs(Math.sin(frame / fps * 11)) * 13} fill={ink} stroke="none" />
            : <path d={face.mouth} strokeWidth="7" fill={face.open ? ink : 'none'} />}
        </g>
      </g>
    </g>
  );
};
