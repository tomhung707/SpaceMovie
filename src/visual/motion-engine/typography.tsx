// ORIGINAL-INTERNAL SVG typography. Width-aware clipping was inspired by
// lemomo-ai/lemo-opuscar (MIT), styles/flat-space-explainer/demo/film.js.
import React from 'react';
import type { KineticTextCue, MotionVec2 } from '../../../contracts/motion.schema.ts';
import { classifyTextCueLayer, isTextCueVisible, resolveTypographyHierarchyLevel,
  type ProductionVisibilityPolicy, type VisibilityDebugFlags } from '../../../contracts/visibility.ts';
import { motionSafeArea } from './compositions.ts';
import { applyAffine, worldToScreen } from './camera.ts';
import { clamp, easeOutCubic, easingProgress, lerp, segmentProgress } from './math.ts';
import type { EvaluatedMotionScene } from './scene-graph.ts';

const defaultFont = 'Segoe UI, Arial, sans-serif';

export function visibleKineticText(cue: KineticTextCue, policy?: ProductionVisibilityPolicy, debug?: VisibilityDebugFlags) {
  const combined = [cue.text, cue.subtext, cue.eyebrow, cue.unitText, cue.metric?.unit, cue.metric?.suffix].join(' ').normalize('NFC');
  const contentLayer = classifyTextCueLayer({ text: combined });
  const restricted = ['scale-disclaimer', 'technical-annotation', 'source-attribution', 'debug-overlay'].includes(contentLayer);
  return isTextCueVisible(cue, policy, debug) && (!restricted || isTextCueVisible({ ...cue, layer: contentLayer }, policy, debug));
}

export function isolateKineticTextGroups<T extends { cue: KineticTextCue; offset: number }>(entries: readonly T[]): T[] {
  const nextStart = new Map<string, number>();
  const ends = new Map<T, number>();
  // Walk backward so the latest authored cue wins even when two start together.
  const ordered = [...entries].sort((a, b) => a.offset + a.cue.startFrame - b.offset - b.cue.startFrame);
  for (const entry of ordered.reverse()) {
    const { cue, offset } = entry;
    const group = cue.nonOverlappingGroup;
    if (!group) continue;
    ends.set(entry, Math.min(cue.endFrame, (nextStart.get(group) ?? Infinity) - offset));
    nextStart.set(group, offset + cue.startFrame);
  }
  return entries.map((entry) => {
    const endFrame = ends.get(entry) ?? entry.cue.endFrame;
    return endFrame === entry.cue.endFrame ? entry : { ...entry, cue: { ...entry.cue, endFrame } };
  });
}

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

function RollingDigits({ clip, prior, value, progress, x, y, size, align }: {
  clip: string; prior: string; value: string; progress: number; x: number; y: number; size: number; align: KineticTextCue['align'];
}) {
  const glyphs = Array.from(value);
  const previous = Array.from(prior);
  const width = glyphs.map((char) => /\d/.test(char) ? .66 * size : estimatedWidth(char, size));
  const total = width.reduce((sum, w) => sum + w, 0);
  let left = x - (align === 'end' ? total : align === 'middle' ? total / 2 : 0);
  return <g aria-label={value} textAnchor="middle" clipPath={`url(#${clip})`}>
    <defs><clipPath id={clip}>
      <rect x={left - 8} y={y - size * .96} width={total + 16} height={size * 1.24} />
    </clipPath></defs>
    {glyphs.map((char, i) => {
      const old = previous[previous.length - glyphs.length + i] ?? '';
      const center = left + width[i] / 2;
      left += width[i];
      const turn = /\d/.test(char) && old !== char;
      return <g key={i}>
        {turn && <text x={center} y={y - size * progress} opacity={1 - progress}>{old}</text>}
        <text x={center} y={y + (turn ? size * (1 - progress) : 0)} opacity={turn ? progress : 1}>{char}</text>
      </g>;
    })}
  </g>;
}

export function KineticText({ cue, frame, fps, scene, id, color, accent, fontFamily = defaultFont, outline, visibilityPolicy, debug }: {
  cue: KineticTextCue; frame: number; fps: number; scene: EvaluatedMotionScene; id: string;
  color: string; accent: string; fontFamily?: string; outline?: { color: string; width: number };
  visibilityPolicy?: ProductionVisibilityPolicy; debug?: VisibilityDebugFlags;
}) {
  if (frame < cue.startFrame || frame >= cue.endFrame || !visibleKineticText(cue, visibilityPolicy, debug)) return null;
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
  const desired = (cue.space === 'world-anchored' || cue.animation === 'label-tracking') && anchor
    ? { x: anchor.x + cue.x + dx, y: anchor.y + cue.y + dy }
    : { x: cue.x + dx, y: cue.y + dy };
  const revealFrames = Math.max(1, Math.min(Math.round(fps * .63), (cue.endFrame - cue.startFrame) * .58));
  const age = frame - cue.startFrame;
  const t = segmentProgress(age, 0, revealFrames);
  const duration = cue.endFrame - cue.startFrame;
  const authoredExit = cue.exitAnimation ?? (cue.animation === 'coordinated-exit' ? 'coordinated-exit' : 'fade-out');
  const isolated = !!cue.nonOverlappingGroup;
  const exit = isolated && authoredExit === 'none' ? 'fade-out' : authoredExit;
  const exitFrames = Math.min(duration, cue.exitDurationFrames ?? (exit === 'coordinated-exit' ? fps * .38 : Math.min(fps * .15, duration / 4)));
  const remaining = exit === 'none' ? 1 : segmentProgress(cue.endFrame - frame - Number(isolated), 0, exitFrames);
  const fade = exit === 'wipe-out' && !isolated ? 1 : remaining;
  if (isolated && (fade === 0 || age === 0)) return null;
  const active = easeOutCubic(t);
  const editorial = cue.layoutPreset === 'editorial-metric';
  const rolling = cue.layoutPreset === 'rolling-counter' && !!cue.metric;
  const hookTitle = cue.layoutPreset === 'hero-question' && cue.id.startsWith('hook-title-');
  const singleLineMetric = hookTitle || editorial || rolling || cue.animation === 'metric-counter' || cue.animation === 'number-count-up'
    || cue.animation === 'data-reveal' && !!cue.metric;
  const unit = cue.unitText ?? ((editorial || rolling) ? cue.metric?.unit : undefined);
  const metric = cue.metric && (unit !== undefined ? { ...cue.metric, unit: undefined } : cue.metric);
  const metricAt = (at: number) => metric && formatMotionMetric(
    lerp(metric.from, metric.to, easeOutCubic(segmentProgress(at, 0, duration * .72))), metric,
  ).normalize('NFC');
  const tickLength = Math.max(2, Math.round(fps * .10));
  const tickFrame = Math.floor(age / tickLength) * tickLength;
  const text = ((singleLineMetric && metricAt(rolling ? tickFrame : age)) || cue.text).normalize('NFC');
  const eyebrow = cue.eyebrow?.normalize('NFC');
  const subtext = cue.subtext?.normalize('NFC');
  const morph = !editorial && !rolling && cue.animation === 'text-to-text-transition' && subtext;
  const swap = morph ? easeOutCubic(segmentProgress(age, revealFrames * .38, revealFrames * 1.25)) : 0;
  const maxWidth = safe.right - safe.left - 22;
  const fitParagraph = (value: string) => Math.max(...value.split('\n').map((line) => estimatedWidth(line, cue.fontSize)));
  const metricWidth = singleLineMetric && metric
    ? Math.max(...[metric.from, metric.to].map((value) => fitParagraph(formatMotionMetric(value, metric).replace(/\d/g, '8'))))
    : fitParagraph(text);
  const size = singleLineMetric || morph ? cue.fontSize * Math.min(1, maxWidth / Math.max(metricWidth, morph ? fitParagraph(morph) : 1)) : cue.fontSize;
  const minorRows = (value: string | undefined, ratio: number, part: 'eyebrow' | 'unit' | 'subtext') =>
    value ? wrapText(value.normalize('NFC'), maxWidth, size * ratio).map((line) => ({ line, size: size * ratio, part })) : [];
  const lines = [
    ...minorRows(eyebrow, .32, 'eyebrow'),
    ...(singleLineMetric || morph ? [text] : wrapText(text, maxWidth, size)).map((line) => ({ line, size, part: 'main' as const })),
    ...minorRows(unit, .43, 'unit'),
    ...minorRows(!morph ? subtext : undefined, .56, 'subtext'),
  ];
  // Keep adjacent row baselines separated enough for mixed-scale pairs (e.g. small eyebrow -> huge metric).
  const stepBetween = (currentSize: number, nextSize?: number) =>
    nextSize === undefined ? currentSize * 1.32 : Math.max(currentSize * 1.32, currentSize * 0.28 + nextSize * 1.08);
  // Fit exceptional multiline cues within the safe region while reserving tone-mark space.
  const firstSize = lines[0]?.size ?? size;
  const unscaledHeight = lines.reduce(
    (sum, line, i) => sum + stepBetween(line.size, lines[i + 1]?.size),
    0,
  );
  const fit = Math.min(1, (safe.bottom - safe.top - 15) / (unscaledHeight + firstSize * .35));
  const mainSize = size * fit;
  const textWidth = Math.min(maxWidth, Math.max(
    (singleLineMetric || morph ? Math.max(metricWidth, morph ? fitParagraph(morph) : 0) * size / cue.fontSize : 0) * fit,
    ...lines.filter(({ part }) => !singleLineMetric || part !== 'main').map((line) => estimatedWidth(line.line, line.size * fit)),
  ));
  const span = cue.align === 'middle' ? textWidth / 2 : cue.align === 'end' ? textWidth : 0;
  const x = clamp(desired.x, safe.left + span + 8, safe.right - (textWidth - span) - 8);
  const y = clamp(desired.y, safe.top + firstSize * fit * 1.18, safe.bottom - (unscaledHeight * fit - firstSize * fit * 1.18) - 7);
  const left = x - span;
  const baseColor = cue.color ?? color;
  const stroke = outline?.color ?? '#061821';
  const widthOfStroke = Math.min(outline?.width ?? 4, mainSize * .12);
  const accentColor = cue.accentColor ?? accent;
  const pop = cue.animation === 'emphasis-pop' ? .92 + .08 * easingProgress(t, 'back-out', undefined, 1.2)
    : cue.animation === 'scale-emphasis' ? .73 + .27 * easingProgress(t, 'back-out', undefined, 1.1)
      : cue.animation === 'characterless-kinetic-title' ? .88 + .12 * active : 1;
  const revealOpacity = hookTitle && cue.startFrame === 0 ? 1 : clamp((t + (isolated ? 0 : .03)) * 3);
  let baseline = y;
  return <g opacity={fade}>
    {cue.leaderLine?.enabled && leaderTarget && <LeaderLine
      start={{ x: leaderTarget.x < left + textWidth / 2 ? left - 4 : left + textWidth + 4, y: y - mainSize * .32 }}
      end={leaderTarget} progress={active} style={cue.leaderLine.style} color={accentColor} />}
    <g data-motion-text={cue.id} data-motion-full-text={[eyebrow, cue.text.normalize('NFC'), unit, subtext].filter(Boolean).join(' ').normalize('NFC')}
      data-motion-main-text={cue.text.normalize('NFC')} data-motion-subtext={subtext ?? ''}
      data-motion-text-layout={cue.layoutPreset}
      data-motion-effective-opacity={fade * revealOpacity * (exit === 'wipe-out' ? remaining : 1)} data-motion-role={cue.role}
      data-noread={cue.noReadCheck ? '1' : undefined} opacity={revealOpacity}
      data-text-layer={classifyTextCueLayer(cue)} data-hierarchy-level={String(resolveTypographyHierarchyLevel(cue))}
      data-license-attribution={cue.licenseAttributionRequired ? '1' : undefined}
      clipPath={`url(#${id}-safe)`}
      style={{ fontFamily: `${fontFamily}, ${defaultFont}`, fontVariantNumeric: singleLineMetric ? 'tabular-nums' : undefined }}>
      <defs><clipPath id={`${id}-safe`}><rect x={safe.left} y={safe.top} width={safe.right - safe.left} height={safe.bottom - safe.top} /></clipPath></defs>
      {lines.map(({ line, size: rawSize, part }, index) => {
        const secondary = part !== 'main';
        const lineSize = rawSize * fit;
        const row = baseline;
        const clip = `${id}-line-${index}`;
        baseline += stepBetween(rawSize, lines[index + 1]?.size) * fit;
        const rowDelay = Math.min(duration * .58, index * (cue.staggerFrames ?? (editorial ? 4 : 3.5)));
        const stagger = easeOutCubic(segmentProgress(age, rowDelay, Math.min(duration, rowDelay + revealFrames)));
        const staggered = cue.staggerFrames !== undefined || editorial || cue.animation === 'line-stagger' || cue.animation === 'data-reveal';
        const rise = hookTitle && cue.startFrame === 0 ? 0 : editorial ? lineSize * .42 * (1 - stagger)
          : cue.animation === 'masked-rise' || cue.animation === 'characterless-kinetic-title' ? lineSize * .92 * (1 - active)
          : cue.animation === 'line-stagger' || cue.animation === 'data-reveal' ? lineSize * .58 * (1 - stagger) : 0;
        const wipe = ['clip-wipe', 'masked-reveal', 'highlight-wipe', 'data-reveal'].includes(cue.animation);
        const coordinated = exit === 'coordinated-exit' ? 1 - remaining : 0;
        const reveal = (textWidth + 20) * (wipe ? (cue.animation === 'data-reveal' ? stagger : active) : 1)
          * (exit === 'wipe-out' ? remaining : 1);
        const naturalWidth = estimatedWidth(line, lineSize);
        const tight = naturalWidth > maxWidth ? maxWidth : undefined;
        const wordProgress = (word: number) => {
          const delay = Math.min(duration * .58, (cue.staggerFrames ?? 2.4) * word + rowDelay);
          return easeOutCubic(segmentProgress(age, delay, Math.min(duration, delay + revealFrames)));
        };
        return <g key={index} transform={`translate(${x} ${row - coordinated * lineSize * .32}) scale(${pop * (1 - coordinated * .09)}) translate(${-x} ${-row})`}
          data-text-part={part} opacity={staggered ? stagger : 1}>
          <defs><clipPath id={clip}>
            <rect x={left - 10} y={row - lineSize * 1.35} width={reveal} height={lineSize * 1.91} />
          </clipPath></defs>
          <g clipPath={`url(#${clip})`}>
            {cue.animation === 'highlight-wipe' && <rect x={left - 4} y={row - lineSize * .82}
              width={textWidth + 8} height={lineSize} rx={4} fill={accentColor} opacity={(1 - active) * .38} />}
            {rolling && !secondary ? <g fontSize={lineSize} fontWeight={760} fill={baseColor}
              stroke={stroke} strokeWidth={widthOfStroke} paintOrder="stroke fill">
              <RollingDigits clip={`${clip}-digits`} prior={metricAt(Math.max(0, tickFrame - tickLength)) ?? text} value={text}
                progress={easeOutCubic((age - tickFrame + 1) / tickLength)} x={x} y={row} size={lineSize} align={cue.align} />
            </g> : <text x={x} y={row + rise - swap * lineSize * .55} textAnchor={cue.align} fontSize={lineSize} opacity={1 - swap}
              textLength={tight} lengthAdjust={tight ? 'spacingAndGlyphs' : undefined}
              fontWeight={part === 'eyebrow' ? 700 : secondary ? 500 : editorial || cue.role === 'title' || cue.role === 'metric' ? 760 : 650}
              fill={secondary ? accentColor : baseColor} stroke={stroke} strokeWidth={widthOfStroke}
              strokeLinejoin="round" paintOrder="stroke fill">
              {cue.animation === 'word-stagger' ? line.split(' ').map((word, wordIndex) => {
                const progress = wordProgress(wordIndex);
                const prior = wordIndex > 0 ? wordProgress(wordIndex - 1) : 1;
                return <tspan key={wordIndex} dy={(prior - progress) * lineSize * .65} opacity={progress}>
                  {wordIndex > 0 ? ` ${word}` : word}
                </tspan>;
              }) : line}
            </text>}
            {morph && <text x={x} y={row + (1 - swap) * lineSize * .65} textAnchor={cue.align} fontSize={lineSize}
              fontWeight="650" fill={accentColor} stroke={stroke} strokeWidth={widthOfStroke} paintOrder="stroke fill" opacity={swap}>{morph}</text>}
          </g>
        </g>;
      })}
    </g>
  </g>;
}
