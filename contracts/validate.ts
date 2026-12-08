import type { Brief } from './brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from './registry.schema.ts';

export type MissingAsset = {
  kind: 'style' | 'character' | 'rig' | 'background' | 'motion' | 'expression' | 'sfx' | 'voice';
  id: string;
  referencedBy: string;
};

export type AssetValidationReport = {
  ok: boolean;
  missingAssets: MissingAsset[];
  licenseIssues: string[];
};

const DISALLOWED_LICENSE_PATTERNS = [/unknown/i, /unlicensed/i, /cc-by-nc/i, /non-commercial/i];

function checkLicense(kind: string, id: string, license: string, issues: string[]) {
  if (!license.trim() || DISALLOWED_LICENSE_PATTERNS.some((rx) => rx.test(license))) {
    issues.push(`${kind}:${id} has missing or non-permissive license "${license}"`);
  }
}

/**
 * Cross-checks a Brief against the Visual and Audio asset registries and returns
 * a structured missing-asset & license report.
 */
export function validateProjectAssets(
  brief: Brief,
  visualRegistry: VisualRegistry,
  audioRegistry: AudioRegistry,
): AssetValidationReport {
  const missingAssets: MissingAsset[] = [];
  const licenseIssues: string[] = [];

  const styles = new Map(visualRegistry.styles.map((s) => [s.id, s]));
  const rigs = new Map(visualRegistry.rigs.map((r) => [r.id, r]));
  const chars = new Map(visualRegistry.characters.map((c) => [c.id, c]));
  const bgs = new Map(visualRegistry.backgrounds.map((b) => [b.id, b]));
  const motions = new Map(visualRegistry.motions.map((m) => [m.id, m]));
  const expressions = new Map(visualRegistry.expressions.map((e) => [e.id, e]));
  const sfx = new Map(audioRegistry.sfx.map((x) => [x.id, x]));
  const voices = new Map(audioRegistry.voices.map((v) => [v.id, v]));

  const styleEntry = styles.get(brief.style);
  if (!styleEntry) {
    missingAssets.push({ kind: 'style', id: brief.style, referencedBy: 'brief.style' });
  } else {
    checkLicense('style', styleEntry.id, styleEntry.license, licenseIssues);
  }

  for (const shot of brief.shots) {
    const ref = `shot:${shot.id}`;

    const charEntry = chars.get(shot.character);
    if (!charEntry) {
      missingAssets.push({ kind: 'character', id: shot.character, referencedBy: ref });
    } else {
      checkLicense('character', charEntry.id, charEntry.license, licenseIssues);
      const rigEntry = rigs.get(charEntry.rigId);
      if (!rigEntry) {
        missingAssets.push({ kind: 'rig', id: charEntry.rigId, referencedBy: `character:${charEntry.id}` });
      } else {
        checkLicense('rig', rigEntry.id, rigEntry.license, licenseIssues);
      }
    }

    const bgEntry = bgs.get(shot.background);
    if (!bgEntry) {
      missingAssets.push({ kind: 'background', id: shot.background, referencedBy: ref });
    } else {
      checkLicense('background', bgEntry.id, bgEntry.license, licenseIssues);
    }

    const motionEntry = motions.get(shot.motion);
    if (!motionEntry) {
      missingAssets.push({ kind: 'motion', id: shot.motion, referencedBy: ref });
    } else {
      checkLicense('motion', motionEntry.id, motionEntry.license, licenseIssues);
    }

    const exprEntry = expressions.get(shot.expression);
    if (!exprEntry) {
      missingAssets.push({ kind: 'expression', id: shot.expression, referencedBy: ref });
    } else {
      checkLicense('expression', exprEntry.id, exprEntry.license, licenseIssues);
    }

    if (shot.voiceId) {
      const voiceEntry = voices.get(shot.voiceId);
      if (!voiceEntry) {
        missingAssets.push({ kind: 'voice', id: shot.voiceId, referencedBy: ref });
      } else {
        checkLicense('voice', voiceEntry.id, voiceEntry.license, licenseIssues);
      }
    }

    for (const ev of shot.events) {
      const sfxEntry = sfx.get(ev.type);
      if (!sfxEntry) {
        missingAssets.push({ kind: 'sfx', id: ev.type, referencedBy: `${ref}:event` });
      } else {
        checkLicense('sfx', sfxEntry.id, sfxEntry.license, licenseIssues);
      }
    }
  }

  return {
    ok: missingAssets.length === 0 && licenseIssues.length === 0,
    missingAssets,
    licenseIssues,
  };
}
