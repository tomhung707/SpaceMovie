import type { MotionEventMarker, MotionEventType } from '../../contracts/motion.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';

const semanticAssets = {
  'camera-arrival': 'cosmic-impact-soft',
  'object-reveal': 'cosmic-pop',
  'scientific-interaction': 'cosmic-orbit-chime',
  'measurement-reveal': 'cosmic-scale-ping',
  'portal-transition': 'cinematic-threshold-whoosh',
  'character-reaction': 'reveal-sting',
} satisfies Record<MotionEventType, string>;

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Map motion markers to registered SFX. Gap and cooldown options count frames at any fps. */
export function mapMotionEventMarkersToSfx(
  markers: MotionEventMarker[],
  options: {
    fps: number;
    audioRegistry: AudioRegistry;
    minGapFrames?: number;
    whooshCooldownFrames?: number;
    popCooldownFrames?: number;
  },
): Array<{ type: string; frame: number; volume: number; pan?: number }> {
  const { audioRegistry, minGapFrames = 8, whooshCooldownFrames = 24, popCooldownFrames = 18 } = options;
  const sfxById = new Map(audioRegistry.sfx.map((asset) => [asset.id, asset]));
  const sortedMarkers = [...markers].sort((a, b) =>
    a.frame - b.frame
    || compareText(a.type, b.type)
    || compareText(a.id ?? '', b.id ?? '')
    // When IDs match or are omitted, rank stronger cues first and resolve remaining ties by sound and pan.
    || b.intensity - a.intensity
    || compareText(a.sfxAssetId ?? '', b.sfxAssetId ?? '')
    || (a.pan ?? -2) - (b.pan ?? -2),
  );
  const cues: Array<{ type: string; frame: number; volume: number; pan?: number }> = [];
  let lastCueFrame = -Infinity;
  let lastWhooshFrame = -Infinity;
  let lastPopFrame = -Infinity;

  for (const { type, frame, intensity, pan, sfxAssetId } of sortedMarkers) {
    const isCritical = intensity >= 0.9 && (type === 'camera-arrival' || type === 'portal-transition');
    if (!isCritical && frame - lastCueFrame < minGapFrames) continue;

    const defaultId = semanticAssets[type];
    const asset = sfxById.get(sfxAssetId ?? '') ?? sfxById.get(defaultId)
      ?? (type === 'portal-transition' ? sfxById.get('cosmic-whoosh') : undefined);
    if (!asset) {
      throw new Error(`No registered SFX for motion event "${type}" at frame ${frame} (default "${defaultId}")`);
    }

    const isWhoosh = asset.id === semanticAssets['portal-transition'] || asset.id === 'cosmic-whoosh';
    const isPop = asset.id === semanticAssets['object-reveal'];
    if (isWhoosh && frame - lastWhooshFrame < whooshCooldownFrames) continue;
    if (isPop && frame - lastPopFrame < popCooldownFrames) continue;

    const gain = type === 'character-reaction' ? 0.65 : 1;
    const volume = Math.max(0.15, Math.min(0.72, intensity * asset.defaultVolume * gain));
    cues.push({ type: asset.id, frame, volume, ...(pan !== undefined ? { pan } : {}) });
    lastCueFrame = frame;
    if (isWhoosh) lastWhooshFrame = frame;
    if (isPop) lastPopFrame = frame;
  }

  return cues;
}
