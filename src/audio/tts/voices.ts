import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { AudioRegistrySchema, VoiceRegistryEntrySchema } from '../../../contracts/registry.schema.ts';
import type { RemotionCaption } from '../../../contracts/audio.schema.ts';
import { normalizeText } from '../local-runtime.ts';

const pause = z.number().int().min(0).max(5_000);
const phrase = z.string().trim().min(1).regex(/^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u);
const pausesSchema = z.strictObject({
  commaMs: pause.optional(),
  sentenceMs: pause.optional(),
  clauseMs: pause.optional(),
  ellipsisMs: pause.optional(),
});
export const speechOptionsSchema = z.strictObject({
  speed: z.number().min(0.5).max(1.5).optional(),
  punctuationPauses: pausesSchema.optional(),
  pauseAfterMs: pause.optional(),
  pronunciationMap: z.record(phrase, phrase).refine((dictionary) => {
    const names = Object.keys(dictionary);
    return new Set(names.map((name) => normalizeText(name).toLowerCase())).size === names.length;
  }, 'Pronunciation map contains duplicate names').optional(),
});
export type SpeechOptions = z.infer<typeof speechOptionsSchema>;

const speechRegistrySchema = AudioRegistrySchema.extend({
  voices: VoiceRegistryEntrySchema.extend({
    preset: VoiceRegistryEntrySchema.shape.id.optional(),
    delivery: speechOptionsSchema.optional(),
  }).array(),
});
type SpeechRegistry = z.infer<typeof speechRegistrySchema>;

export async function loadAudioRegistry(root: string) {
  return speechRegistrySchema.parse(JSON.parse(await fs.readFile(path.join(root, 'assets/audio.registry.json'), 'utf8')));
}

const audibleCharacters = (text: string) => text.normalize('NFC').replace(/[^\p{L}\p{M}\p{N}]/gu, '').length;

export function preparePronunciation(text: string, dictionary: Record<string, string> = {}) {
  const normalized = normalizeText(text);
  const entries = new Map(Object.entries(dictionary).map(([name, value]) => [normalizeText(name).toLowerCase(), normalizeText(value)]));
  const names = [...entries.keys()].sort((a, b) => b.length - a.length);
  if (!names.length) return { spoken: normalized, replacements: [] };
  const escaped = names.map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const matches = normalized.matchAll(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(?:${escaped.join('|')})(?![\\p{L}\\p{M}\\p{N}])`, 'giu'));

  let cursor = 0;
  let spoken = '';
  let count = 0;
  const replacements = [];
  for (const match of matches) {
    const opening = normalized.slice(cursor, match.index);
    const name = match[0];
    const reading = entries.get(name.toLowerCase())!;
    count += audibleCharacters(opening);
    const end = count + audibleCharacters(reading);
    replacements.push({ name, start: count, end });
    spoken += opening + reading;
    cursor = match.index + name.length;
    count = end;
  }
  return { spoken: spoken + normalized.slice(cursor), replacements };
}

export function restorePronunciation(captions: RemotionCaption[], replacements: ReturnType<typeof preparePronunciation>['replacements']) {
  if (!replacements.length) return captions;
  const output: RemotionCaption[] = [];
  let offset = 0;
  let cursor = 0;
  for (const replacement of replacements) {
    while (cursor < captions.length && offset < replacement.start) {
      const caption = captions[cursor++];
      output.push(caption);
      offset += audibleCharacters(caption.text);
    }
    if (offset !== replacement.start || cursor === captions.length) throw new Error('Pronunciation start does not match alignment');
    const first = captions[cursor];
    let last = first;
    let confidence = first.confidence;
    while (cursor < captions.length && offset < replacement.end) {
      last = captions[cursor++];
      offset += audibleCharacters(last.text);
      confidence = confidence === null || last.confidence === null ? null : Math.min(confidence, last.confidence);
    }
    if (offset !== replacement.end) throw new Error('Pronunciation end does not match alignment');
    const prefix = first.text.match(/^[^\p{L}\p{M}\p{N}]*/u)![0];
    const suffix = last.text.match(/[^\p{L}\p{M}\p{N}]*$/u)![0];
    output.push({ ...first, text: prefix + replacement.name + suffix, endMs: last.endMs, confidence });
  }
  return [...output, ...captions.slice(cursor)];
}

export function speechTimingOptions(options: SpeechOptions) {
  const { speed = 1, pauseAfterMs, punctuationPauses } = options;
  // Canonical key order keeps identical delivery settings on the same synthesis cache key.
  const pauses = Object.fromEntries(Object.entries(punctuationPauses ?? {}).sort());
  return {
    ...(speed !== 1 ? { speed } : {}),
    ...(Object.keys(pauses).length ? { punctuationPauses: pauses } : {}),
    ...(pauseAfterMs ? { pauseAfterMs } : {}),
  };
}

export function resolveVoice(registry: SpeechRegistry, voiceId: string, text: string, overrides: SpeechOptions = {}) {
  const voice = registry.voices.find((entry) => entry.id === voiceId && entry.provider === 'vieneu-v3-turbo' && entry.language === 'vi');
  if (!voice) throw new Error(`Unregistered Vietnamese VieNeu voice: ${voiceId}`);
  const options = speechOptionsSchema.parse({
    speed: overrides.speed ?? voice.delivery?.speed,
    pauseAfterMs: overrides.pauseAfterMs ?? voice.delivery?.pauseAfterMs,
    punctuationPauses: { ...voice.delivery?.punctuationPauses, ...overrides.punctuationPauses },
    pronunciationMap: { ...voice.delivery?.pronunciationMap, ...overrides.pronunciationMap },
  });
  const pronunciation = preparePronunciation(text, options.pronunciationMap);
  return {
    options, pronunciation, role: voice.role,
    input: {
      voiceId: voice.preset ?? voiceId,
      text: pronunciation.spoken,
      ...speechTimingOptions(options),
    },
  };
}
