import fs from 'node:fs';
import path from 'node:path';
import {
  BrandMemorySchema,
  CreativePreferencesSchema,
  FeedbackHistorySchema,
  ProductionDefaultsSchema,
  TopicHistorySchema,
  type BrandMemory,
  type CreativePreferences,
  type FeedbackHistory,
  type ProductionDefaults,
  type TopicHistory,
} from '../../contracts/memory.schema.ts';

export type StudioMemoryBundle = {
  brand: BrandMemory;
  preferences: CreativePreferences;
  defaults: ProductionDefaults;
  topicHistory: TopicHistory;
  feedbackHistory: FeedbackHistory;
};

function readJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function normalizeTopicText(topic: string): string {
  return topic
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function loadStudioMemory(root = process.cwd()): StudioMemoryBundle {
  const dir = path.join(root, 'memory');
  return {
    brand: BrandMemorySchema.parse(readJson(path.join(dir, 'brand-memory.json'))),
    preferences: CreativePreferencesSchema.parse(readJson(path.join(dir, 'creative-preferences.json'))),
    defaults: ProductionDefaultsSchema.parse(readJson(path.join(dir, 'production-defaults.json'))),
    topicHistory: TopicHistorySchema.parse(readJson(path.join(dir, 'topic-history.json'))),
    feedbackHistory: FeedbackHistorySchema.parse(readJson(path.join(dir, 'feedback-history.json'))),
  };
}

export function checkTopicDuplication(
  topic: string,
  history: TopicHistory,
): { duplicate: boolean; exactMatch?: TopicHistory['topics'][number]; relatedMatches: TopicHistory['topics'] } {
  const normalized = normalizeTopicText(topic);
  const words = new Set(normalized.split(' ').filter((w) => w.length >= 3));
  const exactMatch = history.topics.find((t) => normalizeTopicText(t.topic) === normalized);
  const relatedMatches = history.topics.filter((t) => {
    const otherWords = normalizeTopicText(t.topic).split(' ').filter((w) => w.length >= 3);
    if (words.size === 0 || otherWords.length === 0) return false;
    const overlap = otherWords.filter((w) => words.has(w)).length;
    return overlap / Math.max(words.size, otherWords.length) >= 0.55;
  });
  return {
    duplicate: Boolean(exactMatch),
    exactMatch,
    relatedMatches,
  };
}
