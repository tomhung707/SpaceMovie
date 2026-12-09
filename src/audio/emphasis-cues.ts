import type { RemotionCaption, TimingSource, VoManifest } from '../../contracts/audio.schema.ts';
import { normalizeText } from './local-runtime.ts';

export const DEFAULT_EMPHASIS_CONFIDENCE = 0.5;
const DEFAULT_PAUSE_MS = 120;
const PHRASE_GAP_MS = 250;
const phraseEnd = /[,.!?…;:–—][”’"')\]]*\s*$/u;

// Keep decimals, compound units and the written science symbols intact for matching.
function words(text: string) {
  return normalizeText(text).toLowerCase()
    .match(/(?:\p{Nd}+(?:[.,]\p{Nd}+)*|°[cf]|[%×]|[\p{L}\p{M}\p{N}]+(?:[-/][\p{L}\p{M}\p{N}]+)*)/gu) ?? [];
}

type Span = { startMs: number; endMs: number };
type TimedPhrase = Span & { text: string; confidence: number | null };
type EmphasisCue = TimedPhrase & {
  anchor: string;
  occurrence: number;
  precision: 'word' | 'phrase' | 'phrase-fallback';
  timingSource: TimingSource | 'unavailable';
  reason?: 'synthetic-timing' | 'unusable-alignment' | 'low-confidence' | 'unknown-confidence' | 'partial-caption';
};

type EmphasisInput = {
  captions: readonly RemotionCaption[];
  timingSource: TimingSource;
  durationMs: number;
  text?: string;
  anchors?: readonly string[];
  minConfidence?: number;
  minPauseMs?: number;
};

function minConfidence(captions: readonly RemotionCaption[]) {
  return captions.reduce<number | null>((minimum, { confidence }) =>
    minimum === null || confidence === null ? null : Math.min(minimum, confidence), 1);
}

/** All times are shot-local milliseconds. Caption gaps are timing estimates, not measured silence. */
export function extractEmphasisCues({
  captions, timingSource, durationMs, text, anchors = [], minConfidence: confidenceFloor = DEFAULT_EMPHASIS_CONFIDENCE,
  minPauseMs = DEFAULT_PAUSE_MS,
}: EmphasisInput) {
  if (!Number.isFinite(durationMs) || durationMs <= 0 || !Number.isFinite(minPauseMs) || minPauseMs <= 0 ||
    !Number.isFinite(confidenceFloor) || confidenceFloor < 0 || confidenceFloor > 1) {
    throw new Error('Invalid emphasis timing bounds or thresholds');
  }

  let previousEnd = 0;
  const invalidCaptionIndices: number[] = [];
  const usable = captions.flatMap((caption, index) => {
    if (!Number.isFinite(caption.startMs) || !Number.isFinite(caption.endMs) ||
      caption.startMs < previousEnd || caption.endMs <= caption.startMs || caption.endMs > durationMs ||
      (caption.confidence !== null && (!Number.isFinite(caption.confidence) || caption.confidence < 0 || caption.confidence > 1))) {
      invalidCaptionIndices.push(index);
      return [];
    }
    previousEnd = caption.endMs;
    return [{ caption, index, tokens: words(caption.text) }];
  });
  const speech = usable.filter(({ tokens }) => tokens.length);
  const lowConfidenceIndices = speech.filter(({ caption }) =>
    caption.confidence !== null && caption.confidence < confidenceFloor).map(({ index }) => index);
  const unknownConfidenceIndices = speech.filter(({ caption }) => caption.confidence === null).map(({ index }) => index);
  const captionTranscript = usable.map(({ caption }) => caption.text).join('');
  const transcript = text ?? captionTranscript;
  const lexical = speech.flatMap(({ tokens }, index) => tokens.map((token, within) => ({ token, index, within })));
  const expectedWords = words(transcript);
  const transcriptMatches = text === undefined || (expectedWords.length === lexical.length &&
    expectedWords.every((token, index) => token === lexical[index].token));
  const usableTiming = speech.length > 0 && invalidCaptionIndices.length === 0 && transcriptMatches;
  const usableAlignment = timingSource === 'aligned-vo' && usableTiming;

  const groups: typeof usable[] = [];
  for (const item of usable) {
    const group = groups.at(-1);
    const previous = group?.at(-1)?.caption;
    if (!group || !previous || phraseEnd.test(previous.text) || item.caption.startMs - previous.endMs >= PHRASE_GAP_MS) {
      groups.push([item]);
    } else {
      group.push(item);
    }
  }
  const phrases = (usableTiming ? groups : []).flatMap((group) => {
    const spoken = group.filter(({ tokens }) => tokens.length);
    if (!spoken.length) return [];
    return [{
      text: group.map(({ caption }) => caption.text).join('').trim(),
      startMs: spoken[0].caption.startMs, endMs: spoken.at(-1)!.caption.endMs,
      confidence: minConfidence(spoken.map(({ caption }) => caption)),
    }];
  });
  const wordSpans = usableAlignment ? speech.flatMap(({ caption, tokens }) =>
    tokens.length === 1 && caption.confidence !== null && caption.confidence >= confidenceFloor
      ? [{ text: caption.text.trim(), startMs: caption.startMs, endMs: caption.endMs, confidence: caption.confidence }] : [],
  ) : [];

  const pauses: (Span & { kind: 'leading' | 'between' | 'trailing'; timingSource: TimingSource })[] = [];
  if (usableTiming) {
    let startMs = 0;
    for (const [index, { caption }] of speech.entries()) {
      if (caption.startMs - startMs >= minPauseMs) {
        pauses.push({ startMs, endMs: caption.startMs, kind: index === 0 ? 'leading' : 'between', timingSource });
      }
      startMs = caption.endMs;
    }
    if (durationMs - startMs >= minPauseMs) pauses.push({ startMs, endMs: durationMs, kind: 'trailing', timingSource });
  }

  const emphasis: EmphasisCue[] = [];
  const unmatchedAnchors: string[] = [];
  const search = usableTiming ? lexical.map(({ token }) => token) : expectedWords;
  for (const anchor of anchors) {
    const target = words(anchor);
    let occurrence = 0;
    for (let i = 0; target.length && i <= search.length - target.length; i++) {
      if (!target.every((token, j) => token === search[i + j])) continue;
      occurrence++;
      if (!usableTiming) {
        emphasis.push({ anchor, occurrence, text: transcript, startMs: 0, endMs: durationMs, confidence: null,
          precision: 'phrase-fallback', timingSource: 'unavailable', reason: 'unusable-alignment' });
        continue;
      }
      const first = lexical[i];
      const last = lexical[i + target.length - 1];
      const matched = speech.slice(first.index, last.index + 1);
      const startMs = matched[0].caption.startMs;
      const endMs = matched.at(-1)!.caption.endMs;
      const confidence = minConfidence(matched.map(({ caption }) => caption));
      const partial = first.within !== 0 || last.within !== matched.at(-1)!.tokens.length - 1;
      const reason = timingSource === 'synthetic' ? 'synthetic-timing'
        : confidence === null ? 'unknown-confidence' : confidence < confidenceFloor ? 'low-confidence'
          : partial ? 'partial-caption' : undefined;
      const context = reason ? phrases.filter((phrase) => phrase.startMs < endMs && phrase.endMs > startMs) : [];
      emphasis.push({
        anchor, occurrence,
        text: context.length ? context.map((phrase) => phrase.text).join(' ') : matched.map(({ caption }) => caption.text).join('').trim(),
        startMs: context[0]?.startMs ?? startMs, endMs: context.at(-1)?.endMs ?? endMs,
        confidence, timingSource, reason, precision: reason ? 'phrase-fallback' : target.length === 1 ? 'word' : 'phrase',
      });
    }
    if (!occurrence) unmatchedAnchors.push(anchor);
  }

  return {
    emphasis, wordSpans, phrases: phrases.map((phrase) => ({ ...phrase, timingSource })),
    pauses,
    diagnostics: {
      timingSource, usableAlignment, transcriptMatches, invalidCaptionIndices, lowConfidenceIndices, unknownConfidenceIndices,
      unmatchedAnchors, fallbackCount: emphasis.filter(({ precision }) => precision === 'phrase-fallback').length,
    },
  };
}

/** Supply the shot's authored emphasisWord or narration anchors. Manifest order is preserved. */
export function extractManifestEmphasis(
  manifest: VoManifest,
  anchorsByShot: Readonly<Partial<Record<string, readonly string[]>>> = {},
) {
  return manifest.utterances.map((utterance) => ({
    shotId: utterance.shotId,
    ...extractEmphasisCues({ ...utterance, anchors: anchorsByShot[utterance.shotId] }),
  }));
}
