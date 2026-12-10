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
const pronunciationKey = z.string().trim().regex(
  /^(?:[%×]|°[CF]|[\p{L}\p{M}\p{N}]+(?:(?:[ '-][\p{L}\p{M}\p{N}]+)*|\/[\p{L}\p{M}\p{N}]+))$/u,
);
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

export const SCIENTIFIC_UNIT_READINGS = {
  mm: 'mi li mét',
  cm: 'xen ti mét',
  m: 'mét',
  km: 'ki lô mét',
  'm/s': 'mét trên giây',
  'km/s': 'ki lô mét trên giây',
  'km/h': 'ki lô mét trên giờ',
  'm²': 'mét vuông',
  'm³': 'mét khối',
  '°C': 'độ xê',
  '°F': 'độ ép',
  '%': 'phần trăm',
  '×': 'lần',
} as const;

export const COSMIC_PRONUNCIATION_MAP = {
  ...SCIENTIFIC_UNIT_READINGS,
  CO2: 'xê ô hai',
  'CO₂': 'xê ô hai',
  AU: 'đơn vị thiên văn',
  NASA: 'Na-sa',
  NOAA: 'Nô-a',
  LIGO: 'Lai-gô',
  ISS: 'Trạm Vũ trụ Quốc tế',
  ESA: 'ê ét a',
  NSIDC: 'en ét i đê xê',
  'tỉ lệ': 'tỉ lệ',
  'tỷ lệ': 'tỉ lệ',
  'chân trời sự kiện': 'chân trời sự kiện',
  'lực thủy triều': 'lực thủy triều',
  Roche: 'Rô-sơ',
  spaghettification: 'sự kéo giãn do lực thủy triều',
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

type PronunciationReplacement = {
  name: string;
  start: number;
  end: number;
  spaceBefore?: boolean;
  spaceAfter?: boolean;
};

export function preparePronunciation(text: string, dictionary: Record<string, string> = {}) {
  const normalized = normalizeText(text);
  const entries = new Map(Object.entries(dictionary).map(([name, value]) => [normalizeText(name).toLowerCase(), normalizeText(value)]));
  const names = [...entries.keys()].sort((a, b) => b.length - a.length);
  if (!names.length) return { spoken: normalized, replacements: [] as PronunciationReplacement[] };

  const scientificUnits = new Set(Object.keys(SCIENTIFIC_UNIT_READINGS).map((name) => name.toLowerCase()));
  const symbols = new Set(['%', '×', '°c', '°f']);
  const word = String.raw`[\p{L}\p{M}\p{N}]`;
  const alternatives = names.map((name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (symbols.has(name)) return name.startsWith('°') ? `${escaped}(?!${word})` : escaped;
    // A unit may follow a digit directly, but never match part of a word or unit fraction.
    if (scientificUnits.has(name)) return String.raw`(?<![\p{L}\p{M}/])${escaped}(?![\p{L}\p{M}\p{N}/])`;
    return `(?<!${word})${escaped}(?!${word})`;
  });

  let cursor = 0;
  let spoken = '';
  let count = 0;
  const replacements: PronunciationReplacement[] = [];
  for (const match of normalized.matchAll(new RegExp(alternatives.join('|'), 'giu'))) {
    const name = match[0];
    const key = name.toLowerCase();
    const after = match.index + name.length;
    const reading = name === '×' && /^\s*\p{Nd}/u.test(normalized.slice(after))
      && entries.get(key) === SCIENTIFIC_UNIT_READINGS['×'] ? 'nhân' : entries.get(key)!;
    if (reading.toLowerCase() === key) continue; // Preserve word-level timing for already spoken Vietnamese terms.
    const opening = normalized.slice(cursor, match.index);
    const spaceBefore = (scientificUnits.has(key) && /[\p{L}\p{M}\p{N}]$/u.test(normalized.slice(0, match.index)));
    const spaceAfter = symbols.has(key) && /^[\p{L}\p{M}\p{N}]/u.test(normalized.slice(after));
    count += audibleCharacters(opening);
    const end = count + audibleCharacters(reading);
    replacements.push({ name, start: count, end, ...(spaceBefore && { spaceBefore }), ...(spaceAfter && { spaceAfter }) });
    spoken += opening + (spaceBefore && !(spoken + opening).endsWith(' ') ? ' ' : '') + reading + (spaceAfter ? ' ' : '');
    cursor = after;
    count = end;
  }
  return { spoken: spoken + normalized.slice(cursor), replacements };
}

function scientificReadings(overrides: Record<string, string>) {
  const authored = new Set(Object.keys(overrides).map((name) => normalizeText(name).toLowerCase()));
  const defaults = Object.entries(COSMIC_PRONUNCIATION_MAP).filter(([name]) => !authored.has(name.toLowerCase()));
  return { ...Object.fromEntries(defaults), ...overrides };
}

export function prepareScientificPronunciation(text: string, overrides: Record<string, string> = {}) {
  return preparePronunciation(text, scientificReadings(overrides));
}

export function restorePronunciation(captions: RemotionCaption[], replacements: ReturnType<typeof preparePronunciation>['replacements']) {
  if (!replacements.length) return captions;
  const output: RemotionCaption[] = [];
  let offset = 0;
  let cursor = 0;
  let trimNextSpace = false;
  const takeCaption = () => {
    const caption = captions[cursor++];
    if (!trimNextSpace) return caption;
    trimNextSpace = false;
    return { ...caption, text: caption.text.replace(/^ /u, '') };
  };
  for (const replacement of replacements) {
    while (cursor < captions.length && offset < replacement.start) {
      const caption = takeCaption();
      output.push(caption);
      offset += audibleCharacters(caption.text);
    }
    if (offset !== replacement.start || cursor === captions.length) throw new Error('Pronunciation start does not match alignment');
    const first = trimNextSpace ? { ...captions[cursor], text: captions[cursor].text.replace(/^ /u, '') } : captions[cursor];
    let last = first;
    let confidence = first.confidence;
    while (cursor < captions.length && offset < replacement.end) {
      last = takeCaption();
      offset += audibleCharacters(last.text);
      confidence = confidence === null || last.confidence === null ? null : Math.min(confidence, last.confidence);
    }
    if (offset !== replacement.end) throw new Error('Pronunciation end does not match alignment');
    const prefix = first.text.match(/^[^\p{L}\p{M}\p{N}]*/u)![0];
    const suffix = last.text.match(/[^\p{L}\p{M}\p{N}]*$/u)![0];
    output.push({
      ...first, text: (replacement.spaceBefore ? prefix.replace(/ $/u, '') : prefix) + replacement.name + suffix,
      endMs: last.endMs, confidence,
    });
    trimNextSpace = replacement.spaceAfter ?? false;
  }
  while (cursor < captions.length) output.push(takeCaption());
  return output;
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
  if (voiceId === EXPLAINER_VOICE_ID) pronunciationMap = scientificReadings(pronunciationMap);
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
