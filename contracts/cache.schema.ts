import { z } from 'zod';

export const CacheNamespaceSchema = z.enum([
  'reference',
  'audio-tts',
  'audio-align',
  'render-shot',
]);

export type CacheNamespace = z.infer<typeof CacheNamespaceSchema>;

export const CacheManifestEntrySchema = z.object({
  schemaVersion: z.literal('1.0'),
  key: z.string().min(1),
  namespace: CacheNamespaceSchema,
  dependencyHash: z.string().regex(/^[0-9a-f]{64}$/),
  createdAt: z.string().min(1),
  inputsMeta: z.record(z.string(), z.unknown()),
  artifactPaths: z.array(z.string().min(1)),
  payload: z.unknown().optional(),
});

export type CacheManifestEntry = z.infer<typeof CacheManifestEntrySchema>;
