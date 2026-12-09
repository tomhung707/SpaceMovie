import fs from 'node:fs/promises';
import path from 'node:path';
import type { CompiledTimeline } from '../../../contracts/timeline.schema.ts';
import { writeAtomic } from '../local-runtime.ts';

type Cue = { startMs: number; endMs: number; lines: string[] };
type Word = { text: string; startMs: number; endMs: number };
const sentenceEnd = /[.!?…][”’"')\]]*$/u;
const clauseEnd = /[,;:–—][”’"')\]]*$/u;
const linkWord = /^(và|hoặc|nhưng|của|trong|với|cho|để|ở|từ|một|những|các)$/iu;
const width = (text: string) => Array.from(text).length;

const join = (words: Word[]) => words.map(({ text }) => text).join(' ')
  .replace(/ ([,.;:!?…%)\]”’])/gu, '$1')
  .replace(/([(\[“‘]) /gu, '$1');

function lineBreakCost(words: Word[], split: number, line1: string, line2: string) {
  const preceding = words[split - 1].text;
  const semanticCost = sentenceEnd.test(preceding) || clauseEnd.test(preceding) ? -18 : linkWord.test(preceding) ? 20 : 0;
  return semanticCost + Math.abs(width(line1) - width(line2));
}

function wrap(words: Word[], limit: number): string[] | undefined {
  const full = join(words);
  if (width(full) <= limit || words.length === 1) return [full];
  let best: { cost: number; lines: string[] } | undefined;
  for (let split = 1; split < words.length; split++) {
    const first = words.slice(0, split);
    const second = words.slice(split);
    const line1 = join(first);
    const line2 = join(second);
    // A name or long unbroken word stays intact on its own line.
    if ((width(line1) > limit && first.length > 1) || (width(line2) > limit && second.length > 1)) continue;
    const cost = lineBreakCost(words, split, line1, line2);
    if (!best || cost < best.cost) best = { cost, lines: [line1, line2] };
  }
  return best?.lines;
}

export function subtitleCues(timeline: Pick<CompiledTimeline, 'shots' | 'fps' | 'totalFrames' | 'width' | 'height'>, lineWidth = timeline.width > timeline.height ? 42 : 30): Cue[] {
  if (!Number.isInteger(lineWidth) || lineWidth < 1) throw new Error('Subtitle line width must be a positive integer');
  const cues: Cue[] = [];
  for (const shot of timeline.shots) {
    const offset = shot.globalStartFrame * 1_000 / timeline.fps;
    const end = Math.round(shot.globalEndFrame * 1_000 / timeline.fps);
    const words: Word[] = [];
    for (const token of shot.captions) {
      const text = token.text.replace(/[\u0000-\u001f\u007f\s]+/gu, ' ').trim();
      if (!text) continue;
      const startMs = Math.min(end - 1, Math.round(offset + token.startMs));
      const endMs = Math.min(end, Math.max(startMs + 1, Math.round(offset + token.endMs)));
      words.push(...text.split(' ').map((part) => ({ text: part, startMs, endMs })));
    }
    for (let start = 0; start < words.length;) {
      let stop = start + 1;
      let lines = wrap(words.slice(start, stop), lineWidth)!;
      let clause: { stop: number; lines: string[] } | undefined;
      for (; stop < words.length; stop++) {
        const previous = words[stop - 1];
        if (sentenceEnd.test(previous.text) || words[stop].startMs - previous.endMs >= 450) break;
        if (clauseEnd.test(previous.text) && width(lines.join(' ')) >= lineWidth) clause = { stop, lines };
        const candidate = wrap(words.slice(start, stop + 1), lineWidth);
        if (!candidate || words[stop].endMs - words[start].startMs > 6_000) {
          if (clause) ({ stop, lines } = clause);
          break;
        }
        lines = candidate;
      }
      cues.push({ startMs: words[start].startMs, endMs: words[stop - 1].endMs, lines });
      start = stop;
    }
  }

  const end = Math.round(timeline.totalFrames * 1_000 / timeline.fps);
  if (cues.length > end) throw new Error('Subtitle cues exceed the available millisecond timebase');
  cues.sort((a, b) => a.startMs - b.startMs);
  let previousEnd = 0;
  return cues.map((cue, i) => {
    const remaining = cues.length - i;
    const startMs = Math.min(end - remaining, Math.max(previousEnd, cue.startMs));
    const nextStart = cues[i + 1]?.startMs ?? end;
    const endMs = Math.max(startMs + 1, Math.min(end - remaining + 1, nextStart, cue.endMs));
    previousEnd = endMs;
    return { ...cue, startMs, endMs };
  });
}

function timestamp(ms: number, separator: string) {
  const fields = [Math.floor(ms / 3_600_000), Math.floor(ms / 60_000) % 60, Math.floor(ms / 1_000) % 60];
  return fields.map((part) => String(part).padStart(2, '0')).join(':') + separator + String(ms % 1_000).padStart(3, '0');
}

export function formatSubtitles(cues: Cue[], format: 'srt' | 'vtt') {
  const web = format === 'vtt';
  const separator = web ? '.' : ',';
  const captions = cues.map(({ startMs, endMs, lines }, i) => {
    const time = `${timestamp(startMs, separator)} --> ${timestamp(endMs, separator)}`;
    const text = lines.join('\n').replace(/[&<>]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[character]!);
    return web ? `${time}\n${text}` : `${i + 1}\n${time}\n${text}`;
  });
  return (web ? 'WEBVTT\n\n' : '') + (captions.length ? `${captions.join('\n\n')}\n` : '');
}

export async function exportSubtitles(timeline: CompiledTimeline, outputBase: string) {
  const cues = subtitleCues(timeline);
  const files = { srt: `${outputBase}.srt`, vtt: `${outputBase}.vtt` };
  await fs.mkdir(path.dirname(outputBase), { recursive: true });
  await Promise.all([
    writeAtomic(files.srt, formatSubtitles(cues, 'srt')),
    writeAtomic(files.vtt, formatSubtitles(cues, 'vtt')),
  ]);
  return files;
}
