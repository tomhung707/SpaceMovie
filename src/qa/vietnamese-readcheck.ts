import type { Brief } from '../../contracts/brief.schema.ts';
import type { KineticTextCue } from '../../contracts/motion.schema.ts';
import {
  DEFAULT_PRODUCTION_VISIBILITY_POLICY,
  isTextCueVisible,
  shouldRenderNotToScaleLabel,
} from '../../contracts/visibility.ts';
import { motionSafeArea } from '../visual/motion-engine/compositions.ts';

export type VietnameseReadcheckIssue = {
  code:
    | 'CLEAN_VISUAL_FORBIDDEN_TEXT'
    | 'UNICODE_NOT_NFC'
    | 'SAFE_AREA_CLIP'
    | 'CUE_DWELL_SHORT'
    | 'GROUP_OVERLAP';
  severity: 'error' | 'warning';
  shotId: string;
  cueId: string;
  message: string;
};

export type VietnameseReadcheckReport = {
  schemaVersion: '1.0';
  briefId: string;
  passed: boolean;
  checkedCues: number;
  issues: VietnameseReadcheckIssue[];
};

const FORBIDDEN_VISIBLE_RE =
  /(sơ\s*đồ\s*(minh\s*họa\s*)?(không|ko)\s*(vẽ\s*)?theo\s*t[ỉỷ]\s*lệ|không\s*(vẽ\s*)?theo\s*t[ỉỷ]\s*lệ|not\s*to\s*scale|nguồn\s*:|\b(NASA|ESA|NOAA|NSIDC|LIGO)\b|\[debug\]|telemetry|\bCL-[A-Z0-9-]+\b)/iu;

export function countVietnameseSyllables(text: string): number {
  const cleaned = text
    .replace(/[·•\-–—|:.,!?()[\]"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(' ').filter(Boolean).length;
}

export function requiredVietnameseReadSec(
  mainText: string,
  subtext?: string,
  layoutPreset?: KineticTextCue['layoutPreset'],
): number {
  const combined = subtext ? `${mainText} ${subtext}` : mainText;
  const syllables = countVietnameseSyllables(combined);
  // Metric callouts & short numbers scan faster (~4.2 syll/s + 1.05s); prose labels need ~3.6 syll/s + 1.2s
  const rate = layoutPreset === 'editorial-metric' || layoutPreset === 'rolling-counter' ? 4.2 : 3.6;
  const floor = layoutPreset === 'editorial-metric' ? 1.05 : 1.2;
  return Number(Math.max(floor, syllables / rate + 0.5).toFixed(2));
}

export function checkVietnameseReadability(brief: Brief): VietnameseReadcheckReport {
  const issues: VietnameseReadcheckIssue[] = [];
  let checkedCues = 0;
  const policy = brief.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY;
  const safe = motionSafeArea(brief.width, brief.height);
  const fps = brief.fps || 30;

  for (const shot of brief.shots) {
    if (
      policy.showSourceAttribution ||
      policy.showTechnicalAnnotations ||
      policy.showDebugOverlay ||
      policy.showScaleDisclaimerWhenRequired
    ) {
      issues.push({
        code: 'CLEAN_VISUAL_FORBIDDEN_TEXT',
        severity: 'error',
        shotId: shot.id,
        cueId: 'visibilityPolicy',
        message: 'Production visibilityPolicy enables forbidden attribution/debug/scale-disclaimer overlays.',
      });
    }
    const cues = shot.motionScene?.textCues ?? [];
    const byGroup = new Map<string, KineticTextCue[]>();

    for (const cue of cues) {
      checkedCues++;
      const combined = cue.subtext ? `${cue.text} ${cue.subtext}` : cue.text;

      if (cue.text !== cue.text.normalize('NFC') || (cue.subtext && cue.subtext !== cue.subtext.normalize('NFC'))) {
        issues.push({
          code: 'UNICODE_NOT_NFC',
          severity: 'warning',
          shotId: shot.id,
          cueId: cue.id,
          message: `Text cue "${cue.id}" is not UTF-8 NFC normalized (risk of Vietnamese tone-mark artifacts).`,
        });
      }

      const visible = isTextCueVisible(cue, policy);
      if (visible && FORBIDDEN_VISIBLE_RE.test(combined) && !cue.licenseAttributionRequired) {
        issues.push({
          code: 'CLEAN_VISUAL_FORBIDDEN_TEXT',
          severity: 'error',
          shotId: shot.id,
          cueId: cue.id,
          message: `Forbidden Clean Visual text leaked into visible cue "${cue.id}": "${combined}".`,
        });
      }

      if (cue.space === 'screen') {
        if (cue.x < safe.left - 80 || cue.x > safe.right + 80 || cue.y < safe.top - 40 || cue.y > safe.bottom + 40) {
          issues.push({
            code: 'SAFE_AREA_CLIP',
            severity: 'error',
            shotId: shot.id,
            cueId: cue.id,
            message: `Screen cue "${cue.id}" center (${cue.x}, ${cue.y}) falls outside mobile safe bounds.`,
          });
        }
      }

      const spanSec = (cue.endFrame - cue.startFrame) / fps;
      const isRolling = cue.animation === 'metric-counter' || cue.animation === 'number-count-up' || cue.layoutPreset === 'rolling-counter';
      if (visible && !cue.noReadCheck && !isRolling) {
        const needed = requiredVietnameseReadSec(cue.text, cue.subtext, cue.layoutPreset);
        if (spanSec < needed - 0.15) {
          issues.push({
            code: 'CUE_DWELL_SHORT',
            severity: 'warning',
            shotId: shot.id,
            cueId: cue.id,
            message: `Cue "${cue.id}" visible ${spanSec.toFixed(2)}s < calibrated Vietnamese dwell ${needed.toFixed(2)}s.`,
          });
        }
      }

      if (cue.nonOverlappingGroup) {
        const arr = byGroup.get(cue.nonOverlappingGroup) ?? [];
        arr.push(cue);
        byGroup.set(cue.nonOverlappingGroup, arr);
      }
    }

    for (const [group, list] of byGroup.entries()) {
      const sorted = [...list].sort((a, b) => a.startFrame - b.startFrame);
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const curr = sorted[i];
        if (curr.startFrame < prev.endFrame) {
          issues.push({
            code: 'GROUP_OVERLAP',
            severity: 'warning',
            shotId: shot.id,
            cueId: curr.id,
            message: `Non-overlapping group "${group}" has overlapping intervals (${prev.id}: ${prev.startFrame}-${prev.endFrame} vs ${curr.id}: ${curr.startFrame}-${curr.endFrame}); runtime guards exit fade, verify intentional.`,
          });
        }
      }
    }

    if (shouldRenderNotToScaleLabel(shot.motionScene?.notToScaleLabel, policy)) {
      issues.push({
        code: 'CLEAN_VISUAL_FORBIDDEN_TEXT',
        severity: 'error',
        shotId: shot.id,
        cueId: 'notToScaleLabel',
        message: `Shot "${shot.id}" allows rendering notToScaleLabel "${shot.motionScene?.notToScaleLabel}" under active visibilityPolicy.`,
      });
    }
  }

  return {
    schemaVersion: '1.0',
    briefId: brief.id,
    passed: !issues.some((i) => i.severity === 'error'),
    checkedCues,
    issues,
  };
}
