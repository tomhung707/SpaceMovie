import { BriefShotSchema } from '../../contracts/brief.schema.ts';
import type { CompositionFamily, MotionObjectKind, MotionObjectSpec } from '../../contracts/motion.schema.ts';

export const explanationToolkitShotId = 'explanation-toolkit';

export const explanationKindLabels = {
  'ocean-cutaway': 'Mặt cắt đại dương',
  'hydrothermal-vent': 'Miệng phun thủy nhiệt',
  'tangent-arrow': 'Vận tốc tiếp tuyến',
  'gravity-wave-ring': 'Mặt sóng hấp dẫn',
  'distance-track': 'Thước khoảng cách',
  'observer-viewpoint': 'Góc nhìn từ Trái Đất',
  'surface-marker': 'Dấu mốc Mặt Trăng',
  'split-panel': 'So sánh hai giả thuyết',
  'optical-inset': 'Khung phóng đại',
  'spacetime-grid': 'Lưới không-thời gian',
  'density-cutaway': 'Mặt cắt mật độ',
  'water-tank': 'Bể nước và sức nổi',
  'spacecraft': 'Tàu vũ trụ',
  'neutron-star': 'Sao neutron',
  'white-dwarf': 'Sao lùn trắng',
  'red-giant': 'Sao khổng lồ đỏ',
  'elliptical-galaxy': 'Thiên hà elip',
  'star-cluster': 'Cụm sao',
  'clock-dial': 'Đồng hồ',
} as const satisfies Partial<Record<MotionObjectKind, string>>;

export type ExplanationKind = keyof typeof explanationKindLabels;
export const explanationKinds = Object.keys(explanationKindLabels) as ExplanationKind[];

export function explanationPreviewShot(width = 1080, height = 1920, kind: ExplanationKind = 'ocean-cutaway') {
  const portrait = height > width;
  const fit = Math.min(width, height);
  const center = portrait ? .46 : .53;
  const durationFrames = 96;
  const orbitAngle = -34;
  const orbitRadians = orbitAngle * Math.PI / 180;
  const circularOrbit = { scaleY: [{ frame: 0, value: 100 / 46 }] };
  const position = (x: number, y: number) => ({ x: width * x, y: height * y });
  const object = (kind: MotionObjectKind, id: string, x: number, y: number, r: number,
    extras: Partial<MotionObjectSpec> = {}) => ({ kind, id, position: position(x, y), baseRadius: fit * r, ...extras });
  const progress = [{ frame: 0, value: 0 }, { frame: 12, value: 0 }, { frame: 83, value: 1 }];
  const tangentOrigin = { x: center - .13 + fit * .22 / width * Math.cos(orbitRadians),
    y: .402 + fit * .22 / height * Math.sin(orbitRadians) };
  const lunarComparison = (suffix: string, x: number, synchronous: boolean) => {
    const earthId = `earth-${suffix}`;
    return [
      object('orbit-ring', `orbit-${suffix}`, x, .413, .073, { tracks: circularOrbit }),
      object('earth', earthId, x, .413, .039),
      object('moon', `moon-${suffix}`, x, .413, .043, {
        orbit: { centerObjectId: earthId, radiusX: fit * .073, startDeg: -70, angularSpeedDegPerSec: 90, trailLength: 0 },
        metadata: { surfaceMarkerColor: '#FFD65E', surfaceMarkerAngleDeg: 110 },
        tracks: synchronous ? { rotationDeg: [{ frame: 0, value: 0 }, { frame: 95, value: 285 }] } : undefined,
      }),
    ];
  };
  const demos = {
    'ocean-cutaway': {
      family: 'scientific-cutaway',
      objects: [object('ocean-cutaway', 'diagram', center, .385, .265, { metadata: { freezeProgress: 1 } })],
    },
    'hydrothermal-vent': {
      family: 'macro-insert',
      objects: [object('hydrothermal-vent', 'diagram', center, .39, .265, { metadata: { plumeIntensity: .92 } })],
    },
    'tangent-arrow': {
      family: 'top-down-diagram',
      objects: [
        object('orbit-ring', 'orbit', center - .13, .402, .22, { tracks: circularOrbit }),
        object('sun', 'sun', center - .13, .402, .067),
        object('earth', 'earth', tangentOrigin.x, tangentOrigin.y, .047),
        object('tangent-arrow', 'diagram', tangentOrigin.x, tangentOrigin.y, .245, {
          metadata: { angleDeg: orbitAngle + 90, lengthPx: fit * .24, velocityLabel: '29,78 km/s' },
        }),
      ],
    },
    'gravity-wave-ring': {
      family: 'fullscreen-science-viz',
      objects: [
        object('sun', 'sun', center, .39, .077),
        object('gravity-wave-ring', 'diagram', center, .39, .275, { metadata: { speedLabel: 'Tốc độ c' }, tracks: { emitProgress: progress } }),
      ],
    },
    'distance-track': {
      family: 'extreme-scale-comparison',
      objects: [
        object('sun', 'sun', center + .27 * fit / width, .39, .052),
        object('marble', 'marble', center - .27 * fit / width, .39, .018),
        object('distance-track', 'diagram', center, .45, .24, {
          metadata: { distanceLabel: '≈ 188 m', startLabel: 'Viên bi', endLabel: 'Mặt Trời' },
          tracks: { emitProgress: progress },
        }),
      ],
    },
    'observer-viewpoint': {
      family: 'pov-observer',
      objects: [
        object('earth', 'earth', center - .247, .48, .068),
        object('observer-viewpoint', 'diagram', center - .247 + .058 * fit / width, .48 - .034 * fit / height, .25, {
          targetObjectId: 'moon', metadata: { fovDeg: 35, viewLabel: 'Đường ngắm' },
        }),
        object('moon', 'moon', center + .24, .353, .055, { metadata: { surfaceMarkerColor: '#FFD65E', surfaceMarkerAngleDeg: 160 } }),
      ],
    },
    'surface-marker': {
      family: 'top-down-diagram',
      objects: [
        object('moon', 'moon', center, .39, .155, { tracks: { rotationDeg: [{ frame: 0, value: -60 }, { frame: 95, value: 255 }] } }),
        object('surface-marker', 'diagram', 0, 0, .145, { parentId: 'moon', metadata: { markerColor: '#FFD65E', markerLabel: 'Dấu mốc' } }),
      ],
    },
    'split-panel': {
      family: 'split-screen-comparison',
      objects: [
        object('split-panel', 'diagram', center, .39, .27, {
          metadata: { leftTitle: 'Không tự quay', rightTitle: 'Quay đồng bộ', orientation: 'horizontal' },
        }),
        ...lunarComparison('fixed', center - .189 * fit / width, false),
        ...lunarComparison('locked', center + .189 * fit / width, true),
      ],
    },
  } satisfies Partial<Record<ExplanationKind, { family: CompositionFamily; objects: ReturnType<typeof object>[] }>>;
  const demo = kind in demos ? demos[kind as keyof typeof demos] : {
    family: 'scientific-cutaway' as const,
    objects: [
      ...(kind === 'optical-inset' ? [object('earth', 'detail', center - .21, .45, .094)] : []),
      ...(kind === 'spacetime-grid' ? [object('marble', 'detail', center, .41, .076)] : []),
      object(kind, 'diagram', kind === 'optical-inset' ? center + .12 : center, kind === 'optical-inset' ? .34 : .41, .23, {
        targetObjectId: kind === 'optical-inset' || kind === 'spacetime-grid' ? 'detail' : undefined,
        motionLayers: kind === 'clock-dial' ? [{ presetId: 'counter-tick', slot: 'primary', enabled: true,
          weight: 1, speed: 1, amplitude: 1, phaseOffset: 0, blendInFrames: 0, blendOutFrames: 0 }] : undefined,
      }),
    ],
  };
  return BriefShotSchema.parse({
    id: explanationToolkitShotId, durationFrames, silent: true,
    background: 'deep-space', character: 'tomhung-cosmic-v1', motion: 'idle', expression: 'neutral', camera: 'static',
    motionScene: {
      compositionFamily: demo.family,
      colorMood: kind === 'hydrothermal-vent' ? 'temperature' : 'discovery',
      notToScaleLabel: kind === 'distance-track' ? 'Minh họa không theo tỉ lệ' : undefined,
      objects: [
        ...demo.objects,
        object('tomhung-cosmic-v1', 'host', portrait ? .25 : .20, portrait ? .612 : .68, .099, {
          layerId: 'foreground',
          tomhungStates: [{ frame: 0, facing: 'three-quarter-right', emotion: 'explaining', motion: 'present',
            lookAtObjectId: 'diagram', gestureTargetObjectId: 'diagram', motionBlendFrames: 0 }],
        }),
      ],
      textCues: [{
        id: 'explanation-title', role: 'title', text: explanationKindLabels[kind],
        ...position(portrait ? center : .08, portrait ? .17 : .154),
        align: portrait ? 'middle' : 'start', startFrame: 0, endFrame: durationFrames, fontSize: fit * .055,
      }],
    },
  });
}
