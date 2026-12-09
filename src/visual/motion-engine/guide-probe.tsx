// ORIGINAL-INTERNAL artwork, drawn for Animation Studio.
import React from 'react';
import { ProbePoseKindSchema, type MotionVec2, type ProbeStateKeyframe } from '../../../contracts/motion.schema.ts';
import { clamp, decayingWobble, easingProgress, segmentProgress } from './math.ts';

export const probePoses = ProbePoseKindSchema.options;

type Props = {
  id: string;
  seconds: number;
  elapsed?: number;
  state?: ProbeStateKeyframe;
  target?: MotionVec2;
};

export function GuideProbe({ id, seconds, elapsed = 0, state, target }: Props) {
  const pose = state?.pose ?? 'idle';
  const direction = state?.facing ? (state.facing === 'left' ? -1 : 1) : target && target.x < 0 ? -1 : 1;
  const thrust = state?.thrust ?? (pose === 'fly' ? .92 : .18);
  const pulse = .5 + .5 * Math.sin(seconds * 13);
  const turn = pose === 'turn' ? 1 - .62 * Math.sin(Math.PI * segmentProgress(elapsed, 0, .62)) : 1;
  const bank = pose === 'fly' ? -9 : pose === 'turn' ? 18 * decayingWobble(elapsed, 10, 3) : 0;
  const reaction = pose === 'react' ? 1 - easingProgress(clamp(elapsed / .76), 'spring') : 0;
  const squash = (state?.squash ?? 0) - reaction * .23;
  const bodyY = 2.6 * Math.sin(seconds * 3.7) + 8 * reaction;
  const aim = target ? Math.atan2(target.y - bodyY, Math.abs(target.x - direction * 15)) * 180 / Math.PI : pose === 'look' ? -25 : 13;
  const sensorY = clamp(aim / 3, -13, 13);
  const wing = (pose === 'fly' ? 18 : pose === 'inspect' ? -18 : 0) + 5 * Math.sin(seconds * 6) + 19 * decayingWobble(elapsed, 12, 4);
  const scanLength = target ? clamp(Math.hypot(target.x - direction * 31, target.y - bodyY), 110, 1700) : 205;
  return (
    <g data-probe-pose={pose}>
      <defs>
        <linearGradient id={`${id}-brass`} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#FFF0BC" /><stop offset=".35" stopColor="#D6A358" /><stop offset=".68" stopColor="#9A592D" /><stop offset="1" stopColor="#4C2D33" />
        </linearGradient>
        <linearGradient id={`${id}-visor`}>
          <stop stopColor="#063445" /><stop offset=".43" stopColor="#16A3A9" /><stop offset=".83" stopColor="#A7FFF3" /><stop offset="1" stopColor="#3AD2E0" />
        </linearGradient>
        <linearGradient id={`${id}-scan`}>
          <stop stopColor="#94FDEB" stopOpacity=".44" /><stop offset="1" stopColor="#56CDE8" stopOpacity=".045" />
        </linearGradient>
      </defs>
      {pose === 'inspect' && <g transform={`translate(${direction * 30} ${bodyY + sensorY}) scale(${direction} 1) rotate(${aim})`}>
        <path d={`M0 0L${scanLength} ${-scanLength * .16}Q${scanLength + 17} 0 ${scanLength} ${scanLength * .16}Z`}
          fill={`url(#${id}-scan)`} stroke="#6EEEDD" strokeOpacity=".38" strokeWidth="2" />
        <path d={`M4 0H${scanLength}`} stroke="#C4FFF7" strokeOpacity=".66" strokeDasharray="4 10" />
        <ellipse cx={scanLength} rx="11" ry={scanLength * .125} fill="none" stroke="#8BF9E9" strokeOpacity={.25 + .3 * pulse} />
      </g>}
      {pose === 'react' && <g fill="none" stroke="#FFAB69" opacity={clamp(1 - elapsed / 1.25)}>
        <circle r={83 + 34 * clamp(elapsed)} strokeWidth="2" strokeDasharray="32 9 2 9" />
        <path d="M-12 -81L0 -98L12 -81Z M0 -92v6" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.3" />
      </g>}
      <g transform={`translate(0 ${bodyY}) scale(${direction * turn} 1) rotate(${bank}) scale(${1+squash} ${1/(1+squash)})`}>
        <g transform={`translate(-51 4) rotate(${wing * .45})`}>
          <path d={`M-10 -10Q${-28 - 55 * thrust} -18 ${-42 - 54 * thrust} 1Q${-27 - 55 * thrust} 17 -10 9Z`} fill="#10CCE2" opacity={.19 + thrust * .42} />
          <path d={`M-13 -3L${-29 - 46 * thrust} 0L-13 5Z`} fill="#C5FFF0" opacity={.35 + thrust * .56} />
          <path d="M0 -15H-17L-26 0L-17 15H0" fill="#274556" stroke="#E4BC6A" strokeWidth="3" />
          <ellipse cx="-24" rx="10" ry="22" fill="none" stroke="#57DAE3" strokeWidth="3" strokeDasharray="9 4" strokeDashoffset={-seconds * 13} />
        </g>
        <g transform={`translate(-31 -34) rotate(${-wing})`}>
          <path d="M-7 6L-40 -7L-56 -26L-22 -18L16 2Z" fill="#9F6738" stroke="#E8BB75" strokeWidth="2" />
          <path d="M-48 -24L-39 -14L-28 -11" fill="none" stroke="#7BE2DA" strokeWidth="2" />
        </g>
        <g transform={`translate(-26 32) rotate(${wing})`}>
          <path d="M-3 -8L-32 6L-48 27L-13 17L20 -4Z" fill="#693F39" stroke="#C99253" strokeWidth="2" />
          <path d="M-41 21L-30 13L-20 9" fill="none" stroke="#7BE2DA" strokeWidth="2" />
        </g>
        <path d="M-43 -34L9 -48L57 -28L73 9L31 47L-30 39L-57 9Z" fill={`url(#${id}-brass)`} stroke="#F1C785" strokeWidth="2.1" />
        <path d="M-43 -34L9 -48L1 -29L-33 -19L-57 9Z" fill="#FFE8AD" opacity=".51" />
        <path d="M-57 9L-33 21L19 34L31 47L-30 39Z" fill="#5B3935" />
        <path d="M9 -48L57 -28L73 9L47 -18L1 -29Z" fill="#FBDA98" opacity=".57" />
        <path d="M-38 -9L-7 -23L48 -19L64 3L38 27L-22 21L-39 9Z" fill="#101C28" stroke="#674539" strokeWidth="3" />
        <path d="M-29 -6L-4 -16L44 -13L55 3L35 19L-21 14L-29 7Z" fill={`url(#${id}-visor)`} stroke="#53D8DA" strokeWidth="1.6" />
        <path d="M-19 -3L-1 -10L32 -7" fill="none" stroke="#CEFFF8" strokeOpacity=".65" strokeWidth="1.4" />
        <g transform={`translate(0 ${sensorY * .55})`}>
          <path d="M14 -9L28 -7L36 0L27 9L14 8L8 0Z" fill="#102E44" stroke="#C5FFF2" strokeWidth="2" />
          <path d="M16 0H28M22 -4V4" stroke="#B6FFF3" strokeWidth="1.6" />
        </g>
        <path d="M-29 27L-13 31M-22 -27L-12 -31M45 28L49 24" stroke="#FFE0A3" strokeWidth="2" strokeLinecap="round" />
        <circle cx="-43" cy="3" r="3" fill={pose === 'react' ? '#FF6F59' : '#FCE298'} opacity={.55 + .45 * pulse} />
      </g>
    </g>
  );
}
