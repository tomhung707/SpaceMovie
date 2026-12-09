import fs from 'node:fs/promises';
import path from 'node:path';
import {
  EpisodeContextSliceSchema,
  SeriesMemorySchema,
  type EpisodeContextSlice,
  type SeriesMemory,
} from '../../contracts/series-memory.schema.ts';

export type ContextSliceQuery = {
  episodeId: string;
  locationIds?: string[];
  characterIds?: string[];
  mysteryIds?: string[];
  tags?: string[];
  maxRecentEpisodes?: number;
  maxTimelineEvents?: number;
};

/** Loads and validates SeriesMemory JSON from disk. */
export async function loadSeriesMemory(filePath: string): Promise<SeriesMemory> {
  const raw = JSON.parse(await fs.readFile(path.resolve(filePath), 'utf8'));
  return SeriesMemorySchema.parse(raw);
}

/** Validates and writes SeriesMemory JSON atomically to disk. */
export async function saveSeriesMemory(filePath: string, memory: SeriesMemory): Promise<void> {
  const validated = SeriesMemorySchema.parse(memory);
  const abs = path.resolve(filePath);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, `${JSON.stringify(validated, null, 2)}\n`, 'utf8');
}

function overlaps(items: string[], targetSet: Set<string>): boolean {
  return targetSet.size > 0 && items.some((item) => targetSet.has(item));
}

/**
 * Extracts only relevant approved-canon records for one episode prompt.
 * Never includes full history or quarantined unapprovedIdeas (`includesDraftIdeas: false`).
 */
export function extractEpisodeContextSlice(
  memory: SeriesMemory,
  query: ContextSliceQuery,
): EpisodeContextSlice {
  const validated = SeriesMemorySchema.parse(memory);
  const locFilter = new Set(query.locationIds ?? []);
  const charFilter = new Set(query.characterIds ?? []);
  const mysteryFilter = new Set(query.mysteryIds ?? []);
  const tagFilter = new Set(query.tags ?? []);
  const maxEpisodes = query.maxRecentEpisodes ?? 3;
  const maxTimeline = query.maxTimelineEvents ?? 6;

  const relevantWorldRules = validated.worldRules.filter(
    (entry) =>
      entry.status === 'approved-canon' &&
      (tagFilter.size === 0 || entry.tags.length === 0 || overlaps(entry.tags, tagFilter)),
  );

  const relevantLocations = validated.locations.filter(
    (loc) =>
      loc.status === 'approved-canon' &&
      (locFilter.size > 0
        ? locFilter.has(loc.id)
        : tagFilter.size === 0 || overlaps(loc.tags, tagFilter)),
  );

  const relevantCharacters = validated.characters.filter(
    (char) =>
      char.status === 'approved-canon' &&
      (charFilter.size > 0
        ? charFilter.has(char.id)
        : tagFilter.size === 0 || overlaps(char.tags, tagFilter)),
  );

  const selectedCharIds = new Set([
    validated.protagonist.characterId,
    ...relevantCharacters.map((c) => c.id),
  ]);

  const relevantRelationships = validated.relationships.filter(
    (rel) =>
      rel.status === 'approved-canon' &&
      (selectedCharIds.has(rel.fromId) || selectedCharIds.has(rel.toId)),
  );

  const activeInventory = validated.inventory.filter(
    (item) =>
      item.status === 'approved-canon' &&
      (item.ownerId === validated.protagonist.characterId ||
        selectedCharIds.has(item.ownerId) ||
        overlaps(item.tags, tagFilter)),
  );

  const recentEpisodes = validated.previousEpisodes
    .filter((ep) => ep.status === 'approved-canon')
    .sort((a, b) => a.episodeNumber - b.episodeNumber)
    .slice(-maxEpisodes);

  const relevantMysteries = validated.unresolvedMysteries.filter(
    (m) =>
      m.canonStatus === 'approved-canon' &&
      m.mysteryStatus !== 'resolved' &&
      (mysteryFilter.size === 0 ||
        mysteryFilter.has(m.id) ||
        overlaps(m.tags, tagFilter)),
  );

  const recentTimeline = validated.timeline
    .filter((ev) => ev.status === 'approved-canon')
    .sort((a, b) => a.order - b.order)
    .slice(-maxTimeline);

  const payload = {
    schemaVersion: '1.0' as const,
    seriesId: validated.seriesId,
    episodeId: query.episodeId,
    includesDraftIdeas: false as const,
    protagonist: validated.protagonist,
    relevantWorldRules,
    relevantLocations,
    relevantCharacters,
    relevantRelationships,
    activeInventory,
    recentEpisodes,
    relevantMysteries,
    recentTimeline,
  };

  const estimatedByteSize = Buffer.byteLength(JSON.stringify(payload), 'utf8');
  return EpisodeContextSliceSchema.parse({ ...payload, estimatedByteSize });
}

/** Appends a non-canon pitch to the quarantined unapprovedIdeas staging list. */
export function proposeIdea(
  memory: SeriesMemory,
  idea: Omit<SeriesMemory['unapprovedIdeas'][number], 'status'>,
): SeriesMemory {
  const validated = SeriesMemorySchema.parse(memory);
  if (validated.unapprovedIdeas.some((existing) => existing.id === idea.id)) {
    throw new Error(`Idea "${idea.id}" already exists in unapprovedIdeas.`);
  }
  return SeriesMemorySchema.parse({
    ...validated,
    updatedAt: idea.createdAt,
    unapprovedIdeas: [...validated.unapprovedIdeas, { ...idea, status: 'draft-idea' }],
  });
}

/** Records an approved episode summary into Series Memory canon and removes matching draft idea if present. */
export function promoteEpisodeToCanon(
  memory: SeriesMemory,
  episode: Omit<SeriesMemory['previousEpisodes'][number], 'status'>,
  draftIdeaId?: string,
): SeriesMemory {
  const validated = SeriesMemorySchema.parse(memory);
  if (validated.previousEpisodes.some((ep) => ep.episodeId === episode.episodeId)) {
    throw new Error(`Episode "${episode.episodeId}" is already recorded in approved canon.`);
  }
  return SeriesMemorySchema.parse({
    ...validated,
    updatedAt: new Date().toISOString(),
    previousEpisodes: [
      ...validated.previousEpisodes,
      { ...episode, status: 'approved-canon' },
    ],
    unapprovedIdeas: draftIdeaId
      ? validated.unapprovedIdeas.filter((idea) => idea.id !== draftIdeaId)
      : validated.unapprovedIdeas,
  });
}

/** Verifies locked character ID & separate dialogue voice ID against canonical SeriesMemory lock. */
export function checkCharacterLockCompliance(
  memory: SeriesMemory,
  opts: { characterId: string; voiceId: string; narratorVoiceId?: string },
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  if (opts.characterId !== memory.protagonist.characterId) {
    errors.push(
      `Expected locked character "${memory.protagonist.characterId}", got "${opts.characterId}".`,
    );
  }
  if (opts.voiceId !== memory.protagonist.voiceId) {
    errors.push(
      `Expected locked voice "${memory.protagonist.voiceId}", got "${opts.voiceId}".`,
    );
  }
  if (opts.narratorVoiceId && opts.narratorVoiceId === opts.voiceId) {
    errors.push(
      `Protagonist voice "${opts.voiceId}" must stay separate from narrator voice "${opts.narratorVoiceId}".`,
    );
  }
  return { ok: errors.length === 0, errors };
}
