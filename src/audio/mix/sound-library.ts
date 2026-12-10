import path from 'node:path';
import { z } from 'zod';
import { AudioRegistrySchema, SfxRegistryEntrySchema } from '../../../contracts/registry.schema.ts';

export const masterSampleRate = 48_000;

export function publicAudioPath(publicDir: string, relative: string) {
  const filename = path.resolve(publicDir, relative);
  const inside = path.relative(publicDir, filename);
  if (!inside || path.isAbsolute(inside) || inside === '..' || inside.startsWith('..' + path.sep)) {
    throw new Error('Audio path must be inside public/: ' + relative);
  }
  return filename;
}

export const reverbPresets = {
  'wood-room': { delays: [15, 29, 47, 71, 113, 167], decay: [0.14, 0.1, 0.075, 0.05, 0.035, 0.02] },
  'stone-hall': { delays: [23, 41, 67, 93, 127, 169, 211, 277, 337], decay: [0.16, 0.13, 0.1, 0.08, 0.06, 0.045, 0.03, 0.024, 0.017] },
  forest: { delays: [37, 67, 109, 163, 229], decay: [0.075, 0.05, 0.035, 0.024, 0.014] },
};

export type ReverbPreset = keyof typeof reverbPresets;

const SfxEntrySchema = SfxRegistryEntrySchema.extend({
  variantIds: z.array(z.string().min(1)).min(1).optional(),
  reverbPreset: z.enum(['dry', 'wood-room', 'stone-hall', 'forest']).optional(),
});

export const CinematicAudioRegistrySchema = AudioRegistrySchema.extend({
  sfx: z.array(SfxEntrySchema),
}).superRefine(({ sfx }, ctx) => {
  const registered = new Set(sfx.map(({ id }) => id));
  for (const [assetIndex, asset] of sfx.entries()) {
    const seen = new Set([asset.id]);
    for (const [variantIndex, id] of (asset.variantIds ?? []).entries()) {
      if (seen.has(id) || !registered.has(id)) {
        ctx.addIssue({
          code: 'custom', path: ['sfx', assetIndex, 'variantIds', variantIndex],
          message: `Expected a distinct registered SFX variant for ${asset.id}: ${id}`,
        });
      }
      seen.add(id);
    }
  }
});

export type CinematicAudioRegistry = z.infer<typeof CinematicAudioRegistrySchema>;

export function resolveReverbPreset(environment: string | undefined, fallback: ReverbPreset | 'dry' | undefined) {
  // Unprefixed environment values are scene background IDs from the compiler.
  const override = environment?.startsWith('reverb:') ? environment.slice('reverb:'.length) : undefined;
  if (override === 'dry') return undefined;
  if (override && Object.hasOwn(reverbPresets, override)) return override as ReverbPreset;
  return fallback === 'dry' ? undefined : fallback;
}
