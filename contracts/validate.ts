import type { Brief } from './brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from './registry.schema.ts';

export type MissingAsset = {
  kind:
    | 'style'
    | 'character'
    | 'rig'
    | 'background'
    | 'motion'
    | 'expression'
    | 'prop'
    | 'sfx'
    | 'voice'
    | 'ambience'
    | 'bgm';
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
  const props = new Map(visualRegistry.props.map((p) => [p.id, p]));
  const sfx = new Map(audioRegistry.sfx.map((x) => [x.id, x]));
  const voices = new Map(audioRegistry.voices.map((v) => [v.id, v]));
  const bgms = new Map(audioRegistry.bgm.map((b) => [b.id, b]));
  const ambiences = new Map((audioRegistry.ambience ?? []).map((a) => [a.id, a]));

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

    for (const extraChar of shot.characters ?? []) {
      const c = chars.get(extraChar.id);
      if (!c) {
        missingAssets.push({ kind: 'character', id: extraChar.id, referencedBy: `${ref}:characters` });
      } else {
        checkLicense('character', c.id, c.license, licenseIssues);
      }
      const m = motions.get(extraChar.motion);
      if (!m) {
        missingAssets.push({ kind: 'motion', id: extraChar.motion, referencedBy: `${ref}:characters` });
      }
      const ex = expressions.get(extraChar.expression);
      if (!ex) {
        missingAssets.push({ kind: 'expression', id: extraChar.expression, referencedBy: `${ref}:characters` });
      }
    }

    for (const propItem of shot.props ?? []) {
      const p = props.get(propItem.id);
      if (!p) {
        missingAssets.push({ kind: 'prop', id: propItem.id, referencedBy: `${ref}:props` });
      } else {
        checkLicense('prop', p.id, p.license, licenseIssues);
      }
    }

    if (shot.audioCues?.ambience) {
      const amb = ambiences.get(shot.audioCues.ambience);
      if (!amb) {
        missingAssets.push({ kind: 'ambience', id: shot.audioCues.ambience, referencedBy: `${ref}:audioCues` });
      } else {
        checkLicense('ambience', amb.id, amb.license, licenseIssues);
      }
    }

    if (shot.audioCues?.scoreMood) {
      const score = bgms.get(shot.audioCues.scoreMood);
      if (!score) {
        missingAssets.push({ kind: 'bgm', id: shot.audioCues.scoreMood, referencedBy: `${ref}:audioCues` });
      } else {
        checkLicense('bgm', score.id, score.license, licenseIssues);
      }
    }

    for (const csfx of shot.audioCues?.cinematicSfx ?? []) {
      const x = sfx.get(csfx.id);
      if (!x) {
        missingAssets.push({ kind: 'sfx', id: csfx.id, referencedBy: `${ref}:cinematicSfx` });
      } else {
        checkLicense('sfx', x.id, x.license, licenseIssues);
      }
    }
  }

  return {
    ok: missingAssets.length === 0 && licenseIssues.length === 0,
    missingAssets,
    licenseIssues,
  };
}
