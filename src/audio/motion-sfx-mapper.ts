import type {
  CharacterSfxEventType, MotionEventMarker, MotionEventType, MotionSemanticEventCategory,
} from '../../contracts/motion.schema.ts';
import type { AudioRegistry } from '../../contracts/registry.schema.ts';

const semanticAssets = {
  'camera-arrival': 'cosmic-impact-soft',
  'object-reveal': 'cosmic-pop',
  'scientific-interaction': 'cosmic-orbit-chime',
  'measurement-reveal': 'cosmic-scale-ping',
  'portal-transition': 'cinematic-threshold-whoosh',
  'character-reaction': 'reveal-sting',
} satisfies Record<MotionEventType, string>;

export const MOTION_CATEGORY_SFX = {
  'camera-travel': 'cosmic-whoosh',
  'scale-reveal': 'cosmic-scale-ping',
  'object-transformation': 'cosmic-impact-soft',
  'space-flyby': 'cosmic-whoosh',
  'discovery': 'cosmic-pop',
  'energy-pulse': 'cosmic-pop',
  'portal': 'cinematic-threshold-whoosh',
  'physical-interaction': 'object-place',
} as const satisfies Record<MotionSemanticEventCategory, string>;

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
// The default preview ducking ratio (0.20 / 0.65) puts a single capped cue about 13 dB below unity VO gain.
const MOTION_SFX_MAX_GAIN = 0.72;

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
    || (a.pan ?? -2) - (b.pan ?? -2)
    || compareText(a.motionCategory ?? '', b.motionCategory ?? ''),
  );
  const candidates = sortedMarkers.map((marker) => {
    const { type, motionCategory, characterEvent, intensity, sfxAssetId } = marker;
    const isPortal = motionCategory === 'portal' || (!motionCategory && type === 'portal-transition');
    const legacyId = characterEvent ? CHARACTER_SFX[characterEvent].assetId : semanticAssets[type];
    const defaultId = motionCategory ? MOTION_CATEGORY_SFX[motionCategory] : legacyId;
    const asset = sfxById.get(sfxAssetId ?? '') ?? sfxById.get(defaultId)
      ?? (isPortal && !characterEvent ? sfxById.get('cosmic-whoosh') : undefined);
    const assetEvent = asset && characterSfxEventForAsset(asset.id);
    const characterEvents = new Set([characterEvent, assetEvent].filter((event) => event !== undefined));
    const isCritical = !characterEvents.size && intensity >= 0.9 && (isPortal || type === 'camera-arrival');
    return { marker, asset, defaultId, characterEvents, isCritical, isPortal };
  });
  const criticalPortals = candidates.filter(({ asset, isCritical, isPortal }) => asset && isCritical && isPortal);
  let portalIndex = 0;
  const cues: Array<{ type: string; frame: number; volume: number; pan?: number }> = [];
  let lastCueFrame = -Infinity;
  let lastWhooshFrame = -Infinity;
  let lastPopFrame = -Infinity;
  let lastCharacterFrame = -Infinity;
  const lastCharacterEvent = new Map<CharacterSfxEventType, number>();

  for (const { marker, asset, defaultId, characterEvents, isCritical, isPortal } of candidates) {
    const { type, motionCategory, characterEvent, frame, intensity, pan } = marker;
    if (!isCritical && frame - lastCueFrame < minGapFrames) continue;
    if (!asset) {
      throw new Error('No registered SFX for motion event "' + (motionCategory ?? characterEvent ?? type) +
        '" at frame ' + frame + ' (default "' + defaultId + '")');
    }
    if (characterEvents.size) {
      if (!Number.isFinite(fps) || fps <= 0) throw new Error('Character SFX requires a positive fps');
      if (frame - lastCharacterFrame < Math.ceil(CHARACTER_SFX_MIN_GAP_MS * fps / 1000)) continue;
      if ([...characterEvents].some((event) => frame - (lastCharacterEvent.get(event) ?? -Infinity)
        < Math.ceil(CHARACTER_SFX[event].cooldownMs * fps / 1000))) continue;
    }

    const isWhoosh = isPortal || motionCategory === 'camera-travel' || motionCategory === 'space-flyby'
      || asset.id === semanticAssets['portal-transition'] || asset.id === 'cosmic-whoosh';
    const isPop = motionCategory === 'energy-pulse' || motionCategory === 'discovery'
      || asset.id === semanticAssets['object-reveal'];
    if (isWhoosh) {
      if (frame - lastWhooshFrame < whooshCooldownFrames) continue;
      while ((criticalPortals[portalIndex]?.marker.frame ?? Infinity) < frame) portalIndex++;
      const nextPortal = criticalPortals[portalIndex]?.marker;
      // Preserve legacy-only ordering. In categorized motion, reserve the sweep for a critical portal.
      if (!(isCritical && isPortal) && nextPortal && (motionCategory || nextPortal.motionCategory)
          && nextPortal.frame - frame < whooshCooldownFrames) continue;
    }
    if (isPop && frame - lastPopFrame < popCooldownFrames) continue;

    const gain = type === 'character-reaction' ? 0.65 : 1;
    const volume = characterEvents.size
      ? Math.min(CHARACTER_SFX_MAX_GAIN, intensity * asset.defaultVolume * 0.75)
      : Math.max(0.15, Math.min(MOTION_SFX_MAX_GAIN, intensity * asset.defaultVolume * gain));
    cues.push({ type: asset.id, frame, volume, ...(pan !== undefined ? { pan } : {}) });
    lastCueFrame = frame;
    if (isWhoosh) lastWhooshFrame = frame;
    if (isPop) lastPopFrame = frame;
    if (characterEvents.size) {
      lastCharacterFrame = frame;
      for (const event of characterEvents) lastCharacterEvent.set(event, frame);
    }
  }

  return cues;
}
