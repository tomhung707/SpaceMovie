import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { AudioRegistrySchema, VoiceRegistryEntrySchema } from '../../../contracts/registry.schema.ts';
import type { RemotionCaption } from '../../../contracts/audio.schema.ts';
import { normalizeText } from '../local-runtime.ts';
import profile from './tomhung-voice-profile.json' with { type: 'json' };

const pause = z.number().int().min(0).max(5_000);
const phrase = z.string().trim().min(1).regex(/^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u);
// Written terms can contain digits or a unit slash, while spoken forms use words.
const pronunciationKey = z.string().trim().regex(/^[\p{L}\p{M}\p{Nd}]+(?:(?:[ '-][\p{L}\p{M}\p{Nd}]+)*|\/[\p{L}\p{M}\p{Nd}]+)$/u);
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
  pronunciationMap: z.record(pronunciationKey, phrase).refine((dictionary) => {
    const names = Object.keys(dictionary);
    return new Set(names.map((name) => normalizeText(name).toLowerCase())).size === names.length;
  }, 'Pronunciation map contains duplicate names').optional(),
});
export type SpeechOptions = z.infer<typeof speechOptionsSchema>;

export const COSMIC_PRONUNCIATION_MAP = {
  CO2: 'xê ô hai',
  AU: 'đơn vị thiên văn',
  NASA: 'Na-sa',
  NOAA: 'Nô-a',
  LIGO: 'Lai-gô',
  ISS: 'Trạm Vũ trụ Quốc tế',
  km: 'ki lô mét',
  'km/s': 'ki lô mét trên giây',
} as const;

export const TOMHUNG_VOICE_ID = 'voice-tomhung';
export const EXPLAINER_VOICE_ID = 'narrator-vi-explainer';
export const VIENEU_MODEL_FINGERPRINT = 'b5daee790bf7f94da74232259b4d8388dd2b80a7';
export const tomhungEmotionSchema = z.enum(['normal', 'worried', 'surprised', 'determined', 'relieved']);
export const voiceOptionsSchema = speechOptionsSchema.extend({ emotion: tomhungEmotionSchema.optional() });
type VoiceOptions = z.infer<typeof voiceOptionsSchema>;

export const tomhungVoiceProfile = z.strictObject({
  voiceId: z.literal(TOMHUNG_VOICE_ID),
  characterId: z.literal('tomhung-v1'),
  lockVersion: z.literal('1.0.0'),
  preset: z.string().min(1),
  region: z.string().min(1),
  modelFingerprint: z.literal(VIENEU_MODEL_FINGERPRINT),
  pronunciationMap: speechOptionsSchema.shape.pronunciationMap.unwrap(),
  emotions: z.record(tomhungEmotionSchema, speechOptionsSchema.pick({
    speed: true, punctuationPauses: true, pauseAfterMs: true,
  }).required().extend({ punctuationPauses: pausesSchema.required() })),
}).parse(profile);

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

export function resolveVoice(registry: SpeechRegistry, voiceId: string, text: string, overrides: VoiceOptions = {}) {
  const voice = registry.voices.find((entry) => entry.id === voiceId && entry.provider === 'vieneu-v3-turbo' && entry.language === 'vi');
  if (!voice) throw new Error(`Unregistered Vietnamese VieNeu voice: ${voiceId}`);
  const isTomhung = voiceId === TOMHUNG_VOICE_ID;
  if (!isTomhung && overrides.emotion !== undefined) {
    throw new Error('VieNeu V3 Turbo style is set by the preset voice');
  }
  let defaults = voice.delivery;
  if (isTomhung) {
    if (voice.locked !== true || voice.lockVersion !== tomhungVoiceProfile.lockVersion ||
        voice.characterId !== tomhungVoiceProfile.characterId || voice.preset !== tomhungVoiceProfile.preset ||
        voice.region !== tomhungVoiceProfile.region || voice.modelFingerprint !== tomhungVoiceProfile.modelFingerprint) {
      throw new Error('TomHưng registry entry does not match the locked voice profile');
    }
    const emotion = tomhungEmotionSchema.parse(overrides.emotion ?? 'normal');
    defaults = { ...tomhungVoiceProfile.emotions[emotion], pronunciationMap: tomhungVoiceProfile.pronunciationMap };
  }
  let pronunciationMap = { ...defaults?.pronunciationMap, ...overrides.pronunciationMap };
  if (voiceId === EXPLAINER_VOICE_ID) {
    const authoredKeys = new Set(Object.keys(pronunciationMap).map((name) => normalizeText(name).toLowerCase()));
    const cosmicDefaults = Object.entries(COSMIC_PRONUNCIATION_MAP).filter(([name]) => !authoredKeys.has(name.toLowerCase()));
    pronunciationMap = { ...Object.fromEntries(cosmicDefaults), ...pronunciationMap };
  }
  const options = speechOptionsSchema.parse({
    speed: overrides.speed ?? defaults?.speed,
    pauseAfterMs: overrides.pauseAfterMs ?? defaults?.pauseAfterMs,
    punctuationPauses: { ...defaults?.punctuationPauses, ...overrides.punctuationPauses },
    pronunciationMap,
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
