import audioRegistryJson from '../../assets/audio.registry.json';
import { AudioRegistrySchema } from '../../contracts/registry.schema.ts';

export const explorerAudioRegistry = AudioRegistrySchema.parse(audioRegistryJson);
export const explorerAuditionAssets = [...explorerAudioRegistry.sfx, ...explorerAudioRegistry.ambience];
