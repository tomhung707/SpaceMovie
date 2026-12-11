import type { RemotionCaption } from '../../../contracts/audio.schema.ts';

const minimumConfidence = 0.15;
const minimumTokenMs = 30;
const maximumGapMs = 250;
const phraseEnd = /[,.!?…;:–—][”’"')\]]*\s*$/u;

export function captionIssues(token: RemotionCaption) {
  return {
    lowConfidence: token.confidence !== null && token.confidence < minimumConfidence,
    shortDuration: token.endMs - token.startMs < minimumTokenMs,
  };
}

function unstable(token: RemotionCaption) {
  const { lowConfidence, shortDuration } = captionIssues(token);
  return lowConfidence || shortDuration;
}

function canJoin(left: RemotionCaption, right: RemotionCaption) {
  return !phraseEnd.test(left.text) && right.startMs - left.endMs <= maximumGapMs;
}

function join(left: RemotionCaption, right: RemotionCaption): RemotionCaption {
  return {
    ...left,
    text: left.text + right.text,
    endMs: right.endMs,
    confidence: left.confidence === null || right.confidence === null
      ? null
      : Math.min(left.confidence, right.confidence),
  };
}

export function stabilizeCaptions(tokens: readonly RemotionCaption[]) {
  const groups: { token: RemotionCaption; size: number }[] = [];
  for (let i = 0; i < tokens.length;) {
    const start = i;
    let token = tokens[i++];
    if (!unstable(token)) {
      groups.push({ token, size: 1 });
      continue;
    }

    while (i < tokens.length && unstable(tokens[i]) && canJoin(token, tokens[i])) {
      token = join(token, tokens[i++]);
    }

    // A lone weak syllable or a cluster of spikes needs a neighboring timing anchor.
    let size = i - start;
    if (size === 1 || token.endMs - token.startMs < 100) {
      const prior = groups.at(-1);
      if (i < tokens.length && canJoin(token, tokens[i])) {
        token = join(token, tokens[i++]);
        size++;
      } else if (prior && canJoin(prior.token, token)) {
        prior.token = join(prior.token, token);
        prior.size += size;
        continue;
      }
    }
    groups.push({ token, size });
  }

  return {
    captions: groups.map(({ token }) => token),
    fallbackCount: groups.filter(({ size }) => size > 1).length,
  };
}

export function buildCinematicCaptionChunks(
  captions: readonly Pick<RemotionCaption, 'text' | 'startMs' | 'endMs'>[],
  maxChars: number,
) {
  const chunks: { text: string; startMs: number; endMs: number }[] = [];
  let chunk: (typeof chunks)[number] | undefined;
  for (const token of captions) {
    const text = token.text.trim();
    if (!text) continue;
    if (!chunk || chunk.text.length + 1 + text.length > maxChars) {
      chunk = { text, startMs: token.startMs, endMs: token.endMs };
      chunks.push(chunk);
    } else {
      chunk.text += ' ' + text;
      chunk.endMs = token.endMs;
    }
    if (/[.!?;:,]$/.test(text) && chunk.text.length >= 22) chunk = undefined;
  }
  return chunks;
}
