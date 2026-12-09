import type { Brief } from '../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../contracts/registry.schema.ts';
import { validateProjectAssets, type MissingAsset } from '../../contracts/validate.ts';

export type AssetResolutionAction = 'reuse-exact' | 'create-variant' | 'missing-new-asset' | 'license-blocked';

export type AssetResolutionItem = {
  kind: MissingAsset['kind'];
  requestedId: string;
  action: AssetResolutionAction;
  resolvedId?: string;
  candidateBaseId?: string;
  license?: string;
  reason: string;
};

export type AssetResolutionReport = {
  schemaVersion: '1.0';
  briefId: string;
  okForProduction: boolean;
  reusedCount: number;
  variantCandidateCount: number;
  missingCount: number;
  licenseBlockedCount: number;
  items: AssetResolutionItem[];
};

const DISALLOWED_AI_OR_NC_LICENSE = [/unverified/i, /ai-generated-unlicensed/i, /cc-by-nc/i, /non-commercial/i, /unknown/i];

/**
 * Inspects a Brief's required visual and audio assets against registries.
 * Prefers exact registry reuse, suggests existing compatible variant bases when missing,
 * flags truly absent assets, and refuses to treat unverified AI outputs as license-cleared.
 */
export function resolveProjectAssets(
  brief: Brief,
  visualRegistry: VisualRegistry,
  audioRegistry: AudioRegistry,
): AssetResolutionReport {
  const baseValidation = validateProjectAssets(brief, visualRegistry, audioRegistry);
  const items: AssetResolutionItem[] = [];
  const seen = new Set<string>();

  const addReused = (kind: MissingAsset['kind'], id: string, license: string) => {
    const key = `${kind}:${id}`;
    if (seen.has(key)) return;
    seen.add(key);

    if (DISALLOWED_AI_OR_NC_LICENSE.some((rx) => rx.test(license))) {
      items.push({
        kind,
        requestedId: id,
        action: 'license-blocked',
        resolvedId: id,
        license,
        reason: `License "${license}" is not cleared for commercial production.`,
      });
      return;
    }

    items.push({
      kind,
      requestedId: id,
      action: 'reuse-exact',
      resolvedId: id,
      license,
      reason: 'Matched verified asset in project registry.',
    });
  };

  const styles = new Map(visualRegistry.styles.map((s) => [s.id, s]));
  const chars = new Map(visualRegistry.characters.map((c) => [c.id, c]));
  const bgs = new Map(visualRegistry.backgrounds.map((b) => [b.id, b]));
  const motions = new Map(visualRegistry.motions.map((m) => [m.id, m]));
  const props = new Map(visualRegistry.props.map((p) => [p.id, p]));
  const sfx = new Map(audioRegistry.sfx.map((x) => [x.id, x]));
  const voices = new Map(audioRegistry.voices.map((v) => [v.id, v]));
  const bgms = new Map(audioRegistry.bgm.map((b) => [b.id, b]));
  const ambiences = new Map((audioRegistry.ambience ?? []).map((a) => [a.id, a]));

  const st = styles.get(brief.style);
  if (st) addReused('style', st.id, st.license);

  for (const shot of brief.shots) {
    const ch = chars.get(shot.character);
    if (ch) addReused('character', ch.id, ch.license);
    for (const ec of shot.characters ?? []) {
      const ech = chars.get(ec.id);
      if (ech) addReused('character', ech.id, ech.license);
    }
    const bg = bgs.get(shot.background);
    if (bg) addReused('background', bg.id, bg.license);
    const mo = motions.get(shot.motion);
    if (mo) addReused('motion', mo.id, mo.license);
    for (const pr of shot.props ?? []) {
      const p = props.get(pr.id);
      if (p) addReused('prop', p.id, p.license);
    }
    if (shot.voiceId) {
      const v = voices.get(shot.voiceId);
      if (v) addReused('voice', v.id, v.license);
    }
    if (shot.audioCues?.ambience) {
      const a = ambiences.get(shot.audioCues.ambience);
      if (a) addReused('ambience', a.id, a.license);
    }
    if (shot.audioCues?.scoreMood) {
      const b = bgms.get(shot.audioCues.scoreMood);
      if (b) addReused('bgm', b.id, b.license);
    }
    for (const cs of shot.audioCues?.cinematicSfx ?? []) {
      const x = sfx.get(cs.id);
      if (x) addReused('sfx', x.id, x.license);
    }
  }

  for (const miss of baseValidation.missingAssets) {
    const key = `${miss.kind}:${miss.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    let candidateBaseId: string | undefined;
    if (miss.kind === 'character' && visualRegistry.characters.length > 0) {
      candidateBaseId = visualRegistry.characters[0].id;
    } else if (miss.kind === 'background' && visualRegistry.backgrounds.length > 0) {
      candidateBaseId = visualRegistry.backgrounds[0].id;
    } else if (miss.kind === 'prop' && visualRegistry.props.length > 0) {
      candidateBaseId = visualRegistry.props[0].id;
    }

    items.push({
      kind: miss.kind,
      requestedId: miss.id,
      action: candidateBaseId ? 'create-variant' : 'missing-new-asset',
      ...(candidateBaseId ? { candidateBaseId } : {}),
      reason: candidateBaseId
        ? `Not in registry (referenced by ${miss.referencedBy}); can derive licensed variant from "${candidateBaseId}".`
        : `Missing from registry (referenced by ${miss.referencedBy}); create & license-audit new reusable asset.`,
    });
  }

  const reusedCount = items.filter((i) => i.action === 'reuse-exact').length;
  const variantCandidateCount = items.filter((i) => i.action === 'create-variant').length;
  const missingCount = items.filter((i) => i.action === 'missing-new-asset').length;
  const licenseBlockedCount = items.filter((i) => i.action === 'license-blocked').length + baseValidation.licenseIssues.length;

  return {
    schemaVersion: '1.0',
    briefId: brief.id,
    okForProduction: variantCandidateCount === 0 && missingCount === 0 && licenseBlockedCount === 0,
    reusedCount,
    variantCandidateCount,
    missingCount,
    licenseBlockedCount,
    items,
  };
}
