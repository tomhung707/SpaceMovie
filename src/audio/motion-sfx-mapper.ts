import type { CharacterSfxEventType, MotionEventMarker, MotionEventType } from '../../contracts/motion.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';

const semanticAssets = {
  'camera-arrival': 'cosmic-impact-soft',
  'object-reveal': 'cosmic-pop',
  'scientific-interaction': 'cosmic-orbit-chime',
  'measurement-reveal': 'cosmic-scale-ping',
  'portal-transition': 'cinematic-threshold-whoosh',
  'character-reaction': 'reveal-sting',
} satisfies Record<MotionEventType, string>;

export const CHARACTER_SFX = {
  'character-float': { assetId: 'tomhung-float', cooldownMs: 1400 },
  'character-jump': { assetId: 'tomhung-jump', cooldownMs: 600 },
  'character-land': { assetId: 'tomhung-land', cooldownMs: 500 },
  'character-flyby': { assetId: 'tomhung-flyby', cooldownMs: 1100 },
  'character-appear': { assetId: 'tomhung-appear', cooldownMs: 900 },
  'character-surprise': { assetId: 'tomhung-surprise', cooldownMs: 800 },
  'character-interact': { assetId: 'tomhung-interact', cooldownMs: 500 },
  'object-contact': { assetId: 'tomhung-contact', cooldownMs: 400 },
  'crown-bounce': { assetId: 'tomhung-crown-bounce', cooldownMs: 750 },
  'scientific-reveal': { assetId: 'tomhung-science-reveal', cooldownMs: 1100 },
  'brand-signature': { assetId: 'tomhung-brand-signature', cooldownMs: 2500 },
} as const satisfies Record<CharacterSfxEventType, { assetId: string; cooldownMs: number }>;

export const CHARACTER_SFX_MIN_GAP_MS = 180;
export const CHARACTER_SFX_MAX_GAIN = 0.28;

export function characterSfxEventForAsset(assetId: string): CharacterSfxEventType | undefined {
  return (Object.keys(CHARACTER_SFX) as CharacterSfxEventType[]).find((event) => CHARACTER_SFX[event].assetId === assetId);
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Legacy options count frames. Character spacing uses elapsed time at the supplied fps. */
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
  const { fps, audioRegistry, minGapFrames = 8, whooshCooldownFrames = 24, popCooldownFrames = 18 } = options;
  const sfxById = new Map(audioRegistry.sfx.map((asset) => [asset.id, asset]));
  const sortedMarkers = [...markers].sort((a, b) =>
    a.frame - b.frame
    || Number(!a.characterEvent) - Number(!b.characterEvent)
    || compareText(a.type, b.type)
    || compareText(a.id ?? '', b.id ?? '')
    || b.intensity - a.intensity
    || compareText(a.characterEvent ?? '', b.characterEvent ?? '')
    || compareText(a.sfxAssetId ?? '', b.sfxAssetId ?? '')
    || (a.pan ?? -2) - (b.pan ?? -2),
  );
  const cues: Array<{ type: string; frame: number; volume: number; pan?: number }> = [];
  let lastCueFrame = -Infinity;
  let lastWhooshFrame = -Infinity;
  let lastPopFrame = -Infinity;
  let lastCharacterFrame = -Infinity;
  const lastCharacterEvent = new Map<CharacterSfxEventType, number>();

  for (const { type, characterEvent, frame, intensity, pan, sfxAssetId } of sortedMarkers) {
    const defaultId = characterEvent ? CHARACTER_SFX[characterEvent].assetId : semanticAssets[type];
    const asset = sfxById.get(sfxAssetId ?? '') ?? sfxById.get(defaultId)
      ?? (!characterEvent && type === 'portal-transition' ? sfxById.get('cosmic-whoosh') : undefined);
    const assetEvent = asset && characterSfxEventForAsset(asset.id);
    const characterEvents = [...new Set([characterEvent, assetEvent].filter((event) => event !== undefined))];
    const isCharacter = characterEvents.length > 0;
    const isCritical = !isCharacter && intensity >= 0.9 && (type === 'camera-arrival' || type === 'portal-transition');
    if (!isCritical && frame - lastCueFrame < minGapFrames) continue;
    if (!asset) {
      throw new Error('No registered SFX for motion event "' + (characterEvent ?? type) +
        '" at frame ' + frame + ' (default "' + defaultId + '")');
    }
    if (isCharacter) {
      if (!Number.isFinite(fps) || fps <= 0) throw new Error('Character SFX requires a positive fps');
      if (frame - lastCharacterFrame < Math.ceil(CHARACTER_SFX_MIN_GAP_MS * fps / 1000)) continue;
      if (characterEvents.some((event) => frame - (lastCharacterEvent.get(event) ?? -Infinity)
        < Math.ceil(CHARACTER_SFX[event].cooldownMs * fps / 1000))) continue;
    }

    const isWhoosh = asset.id === semanticAssets['portal-transition'] || asset.id === 'cosmic-whoosh';
    const isPop = asset.id === semanticAssets['object-reveal'];
    if (isWhoosh && frame - lastWhooshFrame < whooshCooldownFrames) continue;
    if (isPop && frame - lastPopFrame < popCooldownFrames) continue;

    const gain = type === 'character-reaction' ? 0.65 : 1;
    const volume = isCharacter
      ? Math.min(CHARACTER_SFX_MAX_GAIN, intensity * asset.defaultVolume * 0.75)
      : Math.max(0.15, Math.min(0.72, intensity * asset.defaultVolume * gain));
    cues.push({ type: asset.id, frame, volume, ...(pan !== undefined ? { pan } : {}) });
    lastCueFrame = frame;
    if (isWhoosh) lastWhooshFrame = frame;
    if (isPop) lastPopFrame = frame;
    if (isCharacter) {
      lastCharacterFrame = frame;
      for (const event of characterEvents) lastCharacterEvent.set(event, frame);
    }
  }

  return cues;
}
