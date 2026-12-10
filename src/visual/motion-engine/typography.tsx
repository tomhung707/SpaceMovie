// ORIGINAL-INTERNAL SVG typography. Width-aware clipping was inspired by
// lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/film.js.
import React from 'react';
import type { KineticTextCue, MotionVec2 } from '../../../contracts/motion.schema.ts';
import { classifyTextCueLayer, resolveTypographyHierarchyLevel } from '../../../contracts/visibility.ts';
import { motionSafeArea } from './compositions.ts';
import { applyAffine, worldToScreen } from './camera.ts';
import { clamp, easeOutCubic, easingProgress, lerp, segmentProgress } from './math.ts';
import type { EvaluatedMotionScene } from './scene-graph.ts';

const defaultFont = 'Segoe UI, Arial, sans-serif';

export function formatMotionMetric(value: number, metric: NonNullable<KineticTextCue['metric']>): string {
  const decimals = metric.decimals;
  const vi = (n: number, digits: number) => new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(n);
  const seconds = Math.round(Math.abs(value));
  const clock = `${value < 0 ? '−' : ''}${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  const formatted = metric.format === 'clock-mmss' ? clock : metric.format === 'ratio' ? `1 : ${vi(value, decimals)}`
    : vi(value, metric.format === 'integer' ? 0 : decimals);
  return `${formatted}${metric.unit ? ` ${metric.unit}` : ''}${metric.suffix ?? ''}`;
}

function estimatedWidth(line: string, fontSize: number): number {
  const letters = Array.from(line.normalize('NFD').replace(/\p{Mark}/gu, ''));
  const count = letters.reduce((width, char) => width + (/[lI1i .,:!|]/.test(char) ? .37 : /[MW@%]/.test(char) ? 1 : .76), 0);
  return count * fontSize;
}

function wrapText(text: string, width: number, size: number): string[] {
  return text.split('\n').flatMap((paragraph) => {
    const result: string[] = [];
    let line = '';
    for (const word of paragraph.trim().split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && estimatedWidth(candidate, size) > width) { result.push(line); line = word; }
      else line = candidate;
    }
    result.push(line);
    return result;
  });
}

function LeaderLine({ start, end, progress, style, color }: {
  start: MotionVec2; end: MotionVec2; progress: number; style: NonNullable<KineticTextCue['leaderLine']>['style']; color: string;
}) {
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  if (distance < 8) return null;
  const direction = end.x < start.x ? -1 : 1;
  const line = style === 'bracket'
    ? `M${start.x} ${start.y}V${end.y}H${end.x}m0 -9v18`
    : style === 'dotted-sight' ? `M${start.x} ${start.y}L${end.x} ${end.y}`
      : `M${start.x} ${start.y}H${start.x + Math.min(Math.abs(end.x - start.x) * .55, distance * .52) * direction}L${end.x} ${end.y}`;
  return <g aria-hidden="true" fill="none" stroke={color} strokeWidth="2.25" opacity={progress}>
    <path d={line} pathLength={1} strokeDasharray={style === 'dotted-sight' ? '.025 .025' : 1}
      strokeDashoffset={style === 'dotted-sight' ? (1 - progress) * .25 : 1 - progress} />
    {style !== 'bracket' && <circle cx={end.x} cy={end.y} r={6 + 5 * (1 - progress)} />}
    <circle cx={end.x} cy={end.y} r="2.5" fill={color} />
  </g>;
}

export function KineticText({ cue, frame, fps, scene, id, color, accent, fontFamily = defaultFont, outline }: {
  cue: KineticTextCue; frame: number; fps: number; scene: EvaluatedMotionScene; id: string;
  color: string; accent: string; fontFamily?: string; outline?: { color: string; width: number };
}) {
  if (frame < cue.startFrame || frame >= cue.endFrame) return null;
  const { width, height } = scene.viewport;
  const safe = motionSafeArea(width, height);
  const target = cue.anchorObjectId ? scene.objectsMap.get(cue.anchorObjectId) : undefined;
  const project = (offset = { x: 0, y: 0 }) => target && worldToScreen(
    scene.camera, applyAffine(target.matrix, offset), target.depth, width, height,
  );
  const anchor = project();
  const leaderTarget = project(cue.leaderLine?.targetOffset);
  const dx = cue.offset?.x ?? 0;
  const dy = cue.offset?.y ?? 0;
  const desired = cue.space === 'world-anchored' && anchor
    ? { x: anchor.x + cue.x + dx, y: anchor.y + cue.y + dy }
    : { x: cue.x + dx, y: cue.y + dy };
  const revealFrames = Math.max(1, Math.min(Math.round(fps * .63), (cue.endFrame - cue.startFrame) * .58));
  const age = frame - cue.startFrame;
  const t = segmentProgress(age, 0, revealFrames);
  const fade = segmentProgress(cue.endFrame - frame, 0, Math.min(fps * .15, (cue.endFrame - cue.startFrame) / 4));
  const active = easeOutCubic(t);
  const text = cue.animation === 'metric-counter' && cue.metric
    ? formatMotionMetric(lerp(cue.metric.from, cue.metric.to, easeOutCubic(segmentProgress(age, 0, (cue.endFrame - cue.startFrame) * .72))), cue.metric)
    : cue.text;
  const maxWidth = safe.right - safe.left - 22;
  const fitParagraph = (value: string) => Math.max(...value.split('\n').map((line) => estimatedWidth(line, cue.fontSize)));
  const singleLineMetric = cue.animation === 'metric-counter';
  const size = singleLineMetric && fitParagraph(text) > maxWidth ? cue.fontSize * maxWidth / fitParagraph(text) : cue.fontSize;
  const lines = [
    ...wrapText(text, maxWidth, size).map((line) => ({ line, size, secondary: false })),
    ...(cue.subtext ? wrapText(cue.subtext, maxWidth, size * .56).map((line) => ({ line, size: size * .56, secondary: true })) : []),
  ];
  // Fit exceptional multiline cues within the safe region while reserving tone-mark space.
  const unscaledHeight = lines.reduce((sum, line) => sum + line.size * 1.32, 0);
  const fit = Math.min(1, (safe.bottom - safe.top - 15) / (unscaledHeight + size * .35));
  const mainSize = size * fit;
  const textWidth = Math.min(maxWidth, Math.max(...lines.map((line) => estimatedWidth(line.line, line.size * fit))));
  const span = cue.align === 'middle' ? textWidth / 2 : cue.align === 'end' ? textWidth : 0;
  const x = clamp(desired.x, safe.left + span + 8, safe.right - (textWidth - span) - 8);
  const y = clamp(desired.y, safe.top + mainSize * 1.18, safe.bottom - (unscaledHeight * fit - mainSize * .78) - 7);
  const left = x - span;
  const baseColor = cue.color ?? color;
  const stroke = outline?.color ?? '#061821';
  const widthOfStroke = Math.min(outline?.width ?? 4, mainSize * .12);
  const accentColor = cue.accentColor ?? accent;
  const pop = cue.animation === 'emphasis-pop' ? .92 + .08 * easingProgress(t, 'back-out', undefined, 1.2) : 1;
  const revealOpacity = clamp((t + .03) * 3);
  let baseline = y;
  return <g opacity={fade}>
    {cue.leaderLine?.enabled && leaderTarget && <LeaderLine
      start={{ x: leaderTarget.x < left + textWidth / 2 ? left - 4 : left + textWidth + 4, y: y - mainSize * .32 }}
      end={leaderTarget} progress={active} style={cue.leaderLine.style} color={accentColor} />}
    <g data-motion-text={cue.id} data-motion-full-text={cue.subtext ? `${cue.text} ${cue.subtext}` : cue.text}
      data-motion-main-text={cue.text} data-motion-subtext={cue.subtext ?? ''}
      data-motion-effective-opacity={fade * revealOpacity} data-motion-role={cue.role}
      data-noread={cue.noReadCheck ? '1' : undefined} opacity={revealOpacity}
      data-text-layer={classifyTextCueLayer(cue)} data-hierarchy-level={String(resolveTypographyHierarchyLevel(cue))}
      data-license-attribution={cue.licenseAttributionRequired ? '1' : undefined}
      style={{ fontFamily: `${fontFamily}, ${defaultFont}` }}>
      {lines.map(({ line, size: rawSize, secondary }, index) => {
        const lineSize = rawSize * fit;
        const row = baseline;
        const clip = `${id}-line-${index}`;
        baseline += lineSize * 1.32;
        const stagger = easeOutCubic(segmentProgress(age, index * 3.5, revealFrames + index * 2));
        const rise = cue.animation === 'masked-rise' ? lineSize * .92 * (1 - active)
          : cue.animation === 'line-stagger' ? lineSize * .58 * (1 - stagger) : 0;
        const reveal = cue.animation === 'clip-wipe' ? (textWidth + 20) * active : textWidth + 20;
        const naturalWidth = estimatedWidth(line, lineSize);
        const tight = naturalWidth > maxWidth ? maxWidth : undefined;
        const wordProgress = (word: number) => easeOutCubic(segmentProgress(age, 2.4 * word + index * 2, revealFrames + word));
        return <g key={index} transform={`translate(${x} ${row}) scale(${pop}) translate(${-x} ${-row})`}
          opacity={cue.animation === 'line-stagger' ? stagger : 1}>
          <defs><clipPath id={clip}>
            <rect x={left - 10} y={row - lineSize * 1.35} width={reveal} height={lineSize * 1.91} />
          </clipPath></defs>
          <g clipPath={`url(#${clip})`}>
            <text x={x} y={row + rise} textAnchor={cue.align} fontSize={lineSize}
              textLength={tight} lengthAdjust={tight ? 'spacingAndGlyphs' : undefined}
              fontWeight={secondary ? 500 : cue.role === 'title' || cue.role === 'metric' ? 760 : 650}
              fill={secondary ? accentColor : baseColor} stroke={stroke} strokeWidth={widthOfStroke}
              strokeLinejoin="round" paintOrder="stroke fill">
              {cue.animation === 'word-stagger' ? line.split(' ').map((word, wordIndex) => {
                const progress = wordProgress(wordIndex);
                const prior = wordIndex > 0 ? wordProgress(wordIndex - 1) : 1;
                return <tspan key={wordIndex} dy={(prior - progress) * lineSize * .65} opacity={progress}>
                  {wordIndex > 0 ? ` ${word}` : word}
                </tspan>;
              }) : line}
            </text>
          </g>
        </g>;
      })}
    </g>
  </g>;
}
