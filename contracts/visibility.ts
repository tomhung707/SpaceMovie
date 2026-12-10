import { z } from 'zod';

export const TextLayerCategorySchema = z.enum([
  'title',
  'subtitle',
  'scientific-label',
  'data-value',
  'educational-callout',
  'scale-disclaimer',
  'source-attribution',
  'technical-annotation',
  'debug-overlay',
]);
export type TextLayerCategory = z.infer<typeof TextLayerCategorySchema>;

export const ProductionVisibilityPolicySchema = z.object({
  showSourceAttribution: z.boolean().default(false),
  showTechnicalAnnotations: z.boolean().default(false),
  showDebugOverlay: z.boolean().default(false),
  showSubtitles: z.boolean().default(true),
  showScientificLabels: z.boolean().default(true),
  showEducationalCallouts: z.boolean().default(true),
  showScaleDisclaimerWhenRequired: z.boolean().default(false),
});
export type ProductionVisibilityPolicy = z.infer<typeof ProductionVisibilityPolicySchema>;

export const DEFAULT_PRODUCTION_VISIBILITY_POLICY: ProductionVisibilityPolicy =
  ProductionVisibilityPolicySchema.parse({});

export type VisibilityDebugFlags = {
  safeZones?: boolean;
  rig?: boolean;
  focalTarget?: boolean;
  collision?: boolean;
  sourceAttribution?: boolean;
  technicalAnnotations?: boolean;
  debugOverlay?: boolean;
  scaleDisclaimer?: boolean;
};

export type TextCueLike = {
  id?: string;
  role?: string;
  layer?: TextLayerCategory;
  hierarchyLevel?: 1 | 2 | 3;
  text?: string;
  subtext?: string;
  licenseAttributionRequired?: boolean;
};

const SOURCE_ATTRIBUTION_RE =
  /(^|\s)(nguồn(\s+tham\s+khảo|\s+khoa\s+học|\s*(nasa|esa|noaa|nsidc|ligo|usgs|jaxa))?\s*:?|source\s*:|credit\s*:|attribution\s*:)|\b(NASA|ESA|NOAA|NSIDC|LIGO|JAXA)\b/iu;
const TECHNICAL_ANNOTATION_RE =
  /(technical evidence|internal annotation|claim[-\s]*(id|ledger)|chú thích kỹ thuật|chú giải kỹ thuật|evidence note|telemetry|\bCL-[A-Z0-9-]+\b|\bSRC-[A-Z0-9-]+\b)/iu;
const DEBUG_OVERLAY_RE =
  /(\[debug\]|\bdebug\b\s*:|\bQA\b\s*:|frame\s*=\s*\d|sceneGroupId|safe[-\s]*zone\s*overlay)/iu;
const SCALE_DISCLAIMER_RE = /(sơ\s*đồ\s*(minh\s*họa\s*)?(không|ko)\s*(vẽ\s*)?theo\s*t[ỉỷ]\s*lệ|không\s*(vẽ\s*)?theo\s*t[ỉỷ]\s*lệ|not\s*to\s*scale|thu\s*hẹp)/iu;

export function classifyScaleNote(
  text?: string,
): 'scale-disclaimer' | 'source-attribution' | 'technical-annotation' | 'debug-overlay' {
  const value = (text ?? '').trim();
  if (!value) return 'scale-disclaimer';
  if (DEBUG_OVERLAY_RE.test(value)) return 'debug-overlay';
  if (TECHNICAL_ANNOTATION_RE.test(value)) return 'technical-annotation';
  if (SOURCE_ATTRIBUTION_RE.test(value) && !SCALE_DISCLAIMER_RE.test(value)) {
    return 'source-attribution';
  }
  return 'scale-disclaimer';
}

export function classifyTextCueLayer(cue: TextCueLike): TextLayerCategory {
  if (cue.layer) return cue.layer;
  switch (cue.role) {
    case 'title':
      return 'title';
    case 'subtitle':
      return 'subtitle';
    case 'metric':
    case 'data-value':
      return 'data-value';
    case 'scientific-label':
      return 'scientific-label';
    case 'educational-callout':
      return 'educational-callout';
    case 'scale-note':
    case 'scale-disclaimer':
      return classifyScaleNote(`${cue.text ?? ''} ${cue.subtext ?? ''}`);
    case 'source-attribution':
      return 'source-attribution';
    case 'technical-annotation':
      return 'technical-annotation';
    case 'debug-overlay':
      return 'debug-overlay';
    default:
      break;
  }

  const combined = `${cue.text ?? ''} ${cue.subtext ?? ''}`.trim();
  if (DEBUG_OVERLAY_RE.test(combined)) return 'debug-overlay';
  if (TECHNICAL_ANNOTATION_RE.test(combined)) return 'technical-annotation';
  if (SOURCE_ATTRIBUTION_RE.test(combined)) return 'source-attribution';
  if (SCALE_DISCLAIMER_RE.test(combined)) return 'scale-disclaimer';
  return 'educational-callout';
}

export function resolveTypographyHierarchyLevel(cue: TextCueLike): 1 | 2 | 3 {
  if (cue.hierarchyLevel) return cue.hierarchyLevel;
  const layer = classifyTextCueLayer(cue);
  if (layer === 'title' || layer === 'data-value' || layer === 'educational-callout') {
    return 1;
  }
  if (layer === 'subtitle') {
    return 3;
  }
  return 2;
}

export function isTextCueVisible(
  cue: TextCueLike,
  policy: Partial<ProductionVisibilityPolicy> | undefined,
  debug?: VisibilityDebugFlags,
): boolean {
  if (cue.licenseAttributionRequired) return true;
  const resolved = { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, ...policy };
  const layer = classifyTextCueLayer(cue);
  switch (layer) {
    case 'source-attribution':
      return Boolean(resolved.showSourceAttribution || debug?.sourceAttribution);
    case 'technical-annotation':
      return Boolean(resolved.showTechnicalAnnotations || debug?.technicalAnnotations);
    case 'debug-overlay':
      return Boolean(resolved.showDebugOverlay || debug?.debugOverlay);
    case 'scientific-label':
      return resolved.showScientificLabels;
    case 'educational-callout':
      return resolved.showEducationalCallouts;
    case 'scale-disclaimer':
      return Boolean(resolved.showScaleDisclaimerWhenRequired || debug?.scaleDisclaimer);
    case 'subtitle':
      return resolved.showSubtitles;
    case 'title':
    case 'data-value':
    default:
      return true;
  }
}

export function shouldRenderNotToScaleLabel(
  text: string | undefined,
  policy: Partial<ProductionVisibilityPolicy> | undefined,
  debug?: VisibilityDebugFlags,
): boolean {
  if (!text?.trim()) return false;
  const resolved = { ...DEFAULT_PRODUCTION_VISIBILITY_POLICY, ...policy };
  const category = classifyScaleNote(text);
  if (category === 'source-attribution') {
    return Boolean(resolved.showSourceAttribution || debug?.sourceAttribution);
  }
  if (category === 'technical-annotation') {
    return Boolean(resolved.showTechnicalAnnotations || debug?.technicalAnnotations);
  }
  if (category === 'debug-overlay') {
    return Boolean(resolved.showDebugOverlay || debug?.debugOverlay);
  }
  return Boolean(resolved.showScaleDisclaimerWhenRequired || debug?.scaleDisclaimer);
}
