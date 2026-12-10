
import { BriefShotSchema, type BriefShot, type CosmicBodySpec, type CosmicSceneSpec } from '../../contracts/brief.schema.ts';
import { ProbePoseKindSchema, type BrandSignatureVariant, type ColorMood, type CompositionFamily, type MotionObjectKind,
  type TomHungAttachment, type TomHungEmotion, type TomHungFacing, type TomHungMotion,
} from '../../contracts/motion.schema.ts';
import { resolveComposition } from '../visual/motion-engine/compositions.ts';
import { TOMHUNG_PROP_KINDS, TOMHUNG_RIG_SPEC } from '../visual/motion-engine/tomhung-rig.ts';
import { cosmicMotionV1 } from '../visual/styles/cosmic-motion-v1/style.ts';
import { cosmicExplainerV1 } from '../visual/styles/cosmic-explainer-v1/style.ts';
import { explanationPreviewShot, explanationToolkitShotId } from './explanationSamples.ts';

export const cosmicStyleId = cosmicExplainerV1.id;
export const cosmicRig = 'cosmic-vector-v1';

const { accent, secondary, muted } = cosmicExplainerV1.palette;
const sun: CosmicBodySpec = { id: 'sun', label: 'Mặt Trời', kind: 'star', color: accent, radiusPct: 27 };
const earth: CosmicBodySpec = { id: 'earth', label: 'Trái Đất', kind: 'planet', color: secondary, radiusPct: 12 };
const moon: CosmicBodySpec = { id: 'moon', label: 'Mặt Trăng', kind: 'moon', color: '#CBD5E1', radiusPct: 10 };
const ghost: CosmicBodySpec = { ...sun, id: 'sun-ghost', label: 'Tâm quỹ đạo cũ', color: muted, radiusPct: 16 };
const blackHole: CosmicBodySpec = { id: 'black-hole', label: 'Hố đen', kind: 'black-hole', color: accent, radiusPct: 24 };
const probe: CosmicBodySpec = { id: 'probe', label: 'Tàu thăm dò', kind: 'probe', color: secondary, radiusPct: 14 };
const saturn: CosmicBodySpec = { id: 'saturn', label: 'Sao Thổ', kind: 'ringed-planet', color: accent, radiusPct: 18 };
const enceladus: CosmicBodySpec = { ...moon, id: 'enceladus', label: 'Enceladus', color: secondary, radiusPct: 8 };
const notToScaleLabel = 'Minh họa không theo tỉ lệ';

function sample(background: string, motion: string, scene: Omit<CosmicSceneSpec, 'showGuideProbe'>, caption: string): BriefShot {
  const durationFrames = 120;
  const words = caption.split(' ');
  return BriefShotSchema.parse({
    id: scene.template,
    character: 'cosmic-probe',
    expression: 'focused',
    camera: 'static',
    background,
    motion,
    durationFrames,
    cosmicScene: { showGuideProbe: scene.template === 'fact-callout', ...scene },
    caption: words.map((text, i) => ({
      text,
      startFrame: Math.floor(i * durationFrames / words.length),
      endFrame: Math.floor((i + 1) * durationFrames / words.length),
    })),
  });
}

export const cosmicSampleShots = [
  sample('deep-space', 'pulse-callout', {
    template: 'starfield-hook',
    metricValue: '00:00',
    notToScaleLabel,
    continuity: { persistBodyId: 'sun', transitionMotion: 'zoom-in', focusTarget: 'sun' },
    headline: 'Nếu Mặt Trời tắt ngay bây giờ?',
    sublabel: 'Một thí nghiệm tưởng tượng',
    bodies: [sun, earth],
    calloutBadge: 'Tín hiệu đến sau',
  }, 'Trái Đất sẽ thấy gì?'),
  sample('planetary-scale', 'scale-reveal', {
    template: 'scale-compare',
    headline: 'Mặt Trời lớn đến mức nào?',
    sublabel: 'So sánh đường kính',
    bodies: [sun, earth],
    compareRatio: {
      leftLabel: 'Mặt Trời', rightLabel: 'Trái Đất',
      leftValue: '1,39 triệu km', rightValue: '12.742 km', scaleFactor: 109,
    },
  }, 'Đường kính Mặt Trời gấp khoảng 109 lần.'),
  sample('solar-orbit', 'trajectory', {
    template: 'orbit-diagram',
    headline: 'Rời quỹ đạo theo tiếp tuyến',
    sublabel: 'Mô hình hai vật thể giản lược',
    metricValue: '~29,78 km/s',
    notToScaleLabel,
    continuity: { persistBodyId: 'earth', transitionMotion: 'zoom-out', focusTarget: 'tangent-vector' },
    bodies: [ghost, { ...earth, orbitPct: 34, phaseDeg: -35 }],
  }, 'Trái Đất tiếp tục đi thẳng theo tiếp tuyến.'),
  sample('solar-orbit', 'trajectory', {
    template: 'light-travel',
    notToScaleLabel,
    continuity: { persistBodyId: 'sun', transitionMotion: 'pan-down', focusTarget: 'photon-stream' },
    headline: 'Ánh sáng đến Trái Đất sau bao lâu?',
    sublabel: 'Từ Mặt Trời đến Trái Đất · 149,6 triệu km',
    metricValue: '8:20',
    metricUnit: 'phút : giây',
    calloutBadge: 'Khoảng cách trung bình',
    bodies: [sun, earth],
  }, 'Ánh sáng mất khoảng tám phút hai mươi giây.'),
  sample('gravity-grid', 'pulse-callout', {
    template: 'gravity-well',
    headline: 'Hấp dẫn không tức thời',
    sublabel: 'Biến thiên hấp dẫn truyền với tốc độ ánh sáng',
    bodies: [sun, earth],
    metricValue: '≈ 300.000 km/s',
    notToScaleLabel,
    continuity: { persistBodyId: 'earth', transitionMotion: 'morph', focusTarget: 'spacetime-wave' },
  }, 'Biến thiên hấp dẫn lan dần tới Trái Đất.'),
  sample('planetary-scale', 'scale-reveal', {
    template: 'reflected-sunlight',
    headline: 'Mặt Trăng chỉ phản chiếu',
    calloutBadge: 'Không tự phát sáng',
    sublabel: 'Từ Mặt Trời qua Mặt Trăng tới Trái Đất',
    notToScaleLabel,
    continuity: { persistBodyId: 'moon', transitionMotion: 'cut', focusTarget: 'moon-silhouette' },
    bodies: [sun, earth, moon],
  }, 'Mặt Trăng tối đi khi mất ánh sáng phản xạ.'),
  sample('deep-space', 'scale-reveal', {
    template: 'cutaway-layers',
    headline: 'Lớp băng cách nhiệt',
    sublabel: 'Mặt cắt giản lược của Trái Đất sau khi bề mặt nguội',
    notToScaleLabel,
    continuity: { persistBodyId: 'earth', transitionMotion: 'zoom-in', focusTarget: 'earth-interior' },
    bodies: [
      { ...earth, id: 'crust', label: 'Lớp băng bề mặt', color: '#B6E2F4' },
      { ...earth, id: 'ocean', label: 'Đại dương lỏng', color: '#347DC8' },
      { ...sun, id: 'core', label: 'Nguồn địa nhiệt' },
    ],
  }, 'Lớp băng giúp cách nhiệt nước ở sâu bên dưới.'),
  sample('deep-space', 'orbit', {
    template: 'hydrothermal-ecosystem',
    headline: 'Hệ sinh thái đáy biển',
    sublabel: 'Vi khuẩn dùng năng lượng hóa học quanh miệng phun',
    notToScaleLabel,
  }, 'Hóa tổng hợp nuôi sống hệ sinh thái quanh miệng phun.'),
  sample('deep-space', 'trajectory', {
    template: 'timeline-sweep',
    headline: 'Chuỗi nhân quả vũ trụ',
    sublabel: 'Nếu Mặt Trời đột ngột biến mất',
    bodies: [
      { ...sun, label: '00:00 · Giả định' },
      { ...earth, label: '8:20 · Sáng & Hấp dẫn' },
      { ...moon, label: 'Tiếp tuyến & Trăng tối' },
      { ...earth, id: 'vents', label: 'Hóa tổng hợp đáy biển', color: '#588BEB' },
    ],
  }, 'Ánh sáng, hấp dẫn và hệ sinh thái thay đổi theo thời gian.'),
  sample('deep-space', 'pulse-callout', {
    template: 'fact-callout',
    headline: 'Từ Mặt Trời đến Trái Đất',
    sublabel: 'Khoảng cách trung bình',
    metricValue: '149,6',
    metricUnit: 'triệu km',
    calloutBadge: 'Một đơn vị thiên văn',
  }, 'Khoảng cách trung bình là 149,6 triệu ki-lô-mét.'),
  sample('deep-space', 'trajectory', {
    template: 'boundary-crossing',
    headline: 'Qua chân trời sự kiện',
    sublabel: 'Ranh giới một chiều quanh hố đen',
    notToScaleLabel,
    bodies: [blackHole, probe],
    visualParams: {
      boundaryMode: 'one-way-horizon',
      boundaryLabel: 'Chân trời sự kiện',
      inboundLabel: 'Tàu và ánh sáng đi vào',
      outboundLabel: 'Tia sáng không thể thoát ra',
    },
  }, 'Ánh sáng bên trong chân trời sự kiện không thể thoát ra ngoài.'),
  sample('deep-space', 'pulse-callout', {
    template: 'dual-clock',
    headline: 'Hai đồng hồ, hai nhịp',
    sublabel: 'So sánh từ góc nhìn của người quan sát ở xa',
    notToScaleLabel,
    bodies: [earth, probe],
    visualParams: {
      leftClockLabel: 'Đồng hồ ở xa',
      leftClockRate: 1,
      leftClockNote: 'Nhịp tham chiếu',
      rightClockLabel: 'Đồng hồ gần hố đen',
      rightClockRate: 0.22,
      rightClockNote: 'Tín hiệu đến thưa và yếu hơn',
    },
  }, 'Người quan sát ở xa thấy đồng hồ đang rơi chạy chậm hơn.'),
  sample('gravity-grid', 'trajectory', {
    template: 'tidal-deformation',
    headline: 'Lực thủy triều kéo giãn',
    sublabel: 'Hai đầu con tàu chịu lực hút khác nhau',
    notToScaleLabel,
    bodies: [blackHole, probe],
    visualParams: {
      stretchFactor: 2.3,
      nearForceLabel: 'Đầu gần: lực hút mạnh hơn',
      farForceLabel: 'Đầu xa: lực hút yếu hơn',
    },
  }, 'Đầu tàu gần hố đen hơn bị hút mạnh hơn.'),
  sample('solar-orbit', 'orbit', {
    template: 'particle-field',
    headline: 'Những hạt băng quanh Sao Thổ',
    sublabel: 'Mặt trăng chăn cừu giữ mép vành, Enceladus nuôi vành E',
    notToScaleLabel,
    bodies: [saturn, enceladus],
    visualParams: {
      particleCount: 100,
      bandInnerPct: 34,
      bandOuterPct: 70,
      gapLabel: 'Mặt trăng chăn cừu trong khe',
      plumeMoonLabel: enceladus.label,
      plumeTargetLabel: 'Luồng băng nuôi vành E',
    },
  }, 'Các hạt băng quay quanh Sao Thổ trên những quỹ đạo riêng.'),
];

export const cosmicShotLabels: Record<CosmicSceneSpec['template'], string> = {
  'starfield-hook': 'Mở đầu',
  'scale-compare': 'So sánh kích thước',
  'orbit-diagram': 'Sơ đồ quỹ đạo',
  'light-travel': 'Hành trình ánh sáng',
  'gravity-well': 'Giếng hấp dẫn',
  'reflected-sunlight': 'Ánh trăng phản xạ',
  'cutaway-layers': 'Mặt cắt hành tinh',
  'hydrothermal-ecosystem': 'Hệ sinh thái miệng phun',
  'timeline-sweep': 'Dòng thời gian',
  'fact-callout': 'Số liệu nổi bật',
  'boundary-crossing': 'Vượt qua ranh giới',
  'dual-clock': 'Hai nhịp đồng hồ',
  'tidal-deformation': 'Biến dạng thủy triều',
  'particle-field': 'Vành đai hạt băng',
};

export const cosmicLayoutLabels = {
  auto: 'Theo mẫu',
  'full-bleed-hero': 'Chủ thể toàn cảnh',
  'vertical-flow': 'Luồng dọc',
  'split-comparison': 'So sánh hai phần',
  'immersive-diagram': 'Sơ đồ cận cảnh',
  'cinematic-data': 'Dữ liệu điện ảnh',
  'boxed-legacy': 'Khung cố định',
} satisfies Record<NonNullable<CosmicSceneSpec['layout']> | 'auto', string>;

export const motionStyleId = cosmicMotionV1.id;
export const tomHungCosmicShotId = 'tomhung-cosmic';
export const motionSampleLabels = {
  [tomHungCosmicShotId]: 'TomHưng · Cosmic Host',
  [explanationToolkitShotId]: 'Explanation Toolkit',
  'motion-retarget': 'Bám mục tiêu và thị sai',
  'motion-handoff': 'Chuyển tiếp quả cầu và Trái Đất',
  'motion-primitives': 'Ánh sáng, quỹ đạo và hấp dẫn',
  'motion-legacy': 'Cảnh sơ đồ cũ',
};
export const motionPrimitiveKinds = [
  'moon', 'asteroid', 'photon-stream', 'orbit-ring', 'gravity-grid',
  'particle-field', 'scale-ruler', 'leader-line', 'science-icon', 'custom-shape',
] as const;
export type MotionPrimitiveKind = typeof motionPrimitiveKinds[number];

export function motionSampleScenes(width = 1080, height = 1920, asset?: MotionPrimitiveKind): BriefShot[][] {
  const portrait = height > width;
  const sky = 'deep-space';
  const fit = Math.min(width, height);
  const titleSize = fit * (portrait ? .051 : .060);
  const p = (x: number, y: number) => ({ x: x * width, y: y * height });
  const cam = (frame: number, targetObjectId: string, zoom: number, extra = {}) => ({ frame, targetObjectId, zoom, ...extra });
  const card = (kind: MotionObjectKind, id: string, x: number, y: number, r: number, extra = {}) =>
    ({ kind, id, position: p(x, y), baseRadius: fit * r, ...extra });
  const title = (id: string, text: string, subtext: string, endFrame = 180) => ({
    id, text, subtext, ...p(portrait ? .46 : .5, .164), role: 'title',
    fontSize: titleSize, startFrame: 0, endFrame, animation: 'masked-rise',
  });
  const shot = (id: string, motionScene: unknown, extra = {}) => BriefShotSchema.parse({
    id, character: 'guide-probe-v1', expression: 'focused', camera: 'static',
    background: sky, motion: 'orbit', silent: true, durationFrames: 180, motionScene, ...extra,
  });
  const retarget = shot('motion-retarget', {
    theme: { backgroundTop: '#071C23', backgroundBottom: '#23424A', nebulaTint: '#27777B', primary: '#7EE7D2', accent: '#FFC47E' },
    layers: [{ id: 'foreground', depth: 1.23, opacity: .92 }, { id: 'near-stars', depth: .64, opacity: .48 }],
    objects: [
      card('particle-field', 'far-specks', .5, .52, .44, { layerId: 'near-stars', metadata: { particleCount: 94 } }),
      card('orbit-ring', 'track', .42, .49, .31, { opacity: .46, rotationDeg: -12, tracks: { scaleY: [{ frame: 0, value: .87 }] } }),
      card('earth', 'earth', .42, .48, .195),
      card('moon', 'moon', .65, .53, .06, { orbit: {
        centerObjectId: 'earth', radiusX: fit * .32, radiusY: fit * .106, startDeg: 24, angularSpeedDegPerSec: -20, trailLength: 21,
      } }),
      card('guide-probe-v1', 'probe', .245, .60, .067, {
        layerId: 'foreground', breathing: { amplitude: .037, periodSec: 2.3 },
        tracks: { position: [{ frame: 0, ...p(.21, .58) }, { frame: 43, ...p(.27, .61), easing: 'smoothstep' },
          { frame: 92, ...p(.32, .57), easing: 'smoothstep' }, { frame: 167, ...p(.32, .61), easing: 'smoothstep' }] },
        probeStates: ProbePoseKindSchema.options.map((pose, index) => ({ frame: index * 28, pose, lookAtObjectId: index < 4 ? 'earth' : 'moon' })),
      }),
    ],
    cameraTrack: [
      cam(0, 'earth', 1.05, { targetOffset: { x: -fit * .055, y: 0 } }), cam(41, 'earth', .88),
      cam(112, 'moon', 1.35, { easing: 'spring', spring: { omega: 9, damping: 7.5 }, targetOffset: { x: -fit * .18, y: 0 } }),
      cam(179, 'earth', .97),
    ],
    textCues: [
      { ...title('retarget-title', 'Trái Đất và Mặt Trăng', 'Camera chuyển điểm bám theo quỹ đạo'), animation: 'word-stagger' },
      { id: 'moon-track', text: 'Mặt Trăng', ...p(portrait ? .12 : .20, portrait ? .657 : .73), align: 'start',
        fontSize: fit * .037, role: 'callout', startFrame: 23, endFrame: 173,
        animation: 'clip-wipe', anchorObjectId: 'moon', leaderLine: { enabled: true, style: 'dotted-sight' } },
    ],
    notToScaleLabel,
  });
  const handoffTitleFrames = 116;
  const handoffTitle = portrait ? {} : { ...p(.085, .305), align: 'start' };
  const handoff = shot('motion-handoff', {
    sceneGroupId: 'marble-to-earth',
    theme: { backgroundTop: '#102028', backgroundBottom: '#373347', nebulaTint: '#775653', primary: '#83E5CA', accent: '#FFCD89' },
    objects: [
      card('marble', 'comparison-sphere', portrait ? .43 : .57, .48, .16, { breathing: { amplitude: .022, periodSec: 3.3 } }),
      card('scale-ruler', 'ruler', portrait ? .44 : .57, .69, .139, { metadata: { rulerTicks: 9, rulerLabel: 'Mô hình' },
        entrance: { type: 'slide-up', startFrame: 24, durationFrames: 25 }, exit: { type: 'shrink-out', startFrame: 86, durationFrames: 28 } }),
    ],
    cameraTrack: [{ frame: 0, ...p(.48, .495), zoom: .92 }, { frame: 82, ...p(.44, .492), zoom: 1.07 }],
    textCues: [{ ...title('marble-title', portrait ? 'Nếu Trái Đất nhỏ như viên bi?' : 'Nếu Trái Đất nhỏ\nnhư viên bi?',
      'Cùng hình cầu, khác thang đo', handoffTitleFrames), ...handoffTitle }],
  }, { durationFrames: handoffTitleFrames });
  const earth = shot('motion-handoff-earth', {
    sceneGroupId: 'marble-to-earth',
    theme: { backgroundTop: '#061A26', backgroundBottom: '#163C47', nebulaTint: '#185C78', primary: '#7CDFF7', accent: '#F1C671' },
    transition: { type: 'morph', overlapFrames: 34, persistObjectIds: ['comparison-sphere'] },
    objects: [
      card('earth', 'comparison-sphere', portrait ? .5 : .64, .49, .25),
      card('science-icon', 'ruler-icon', portrait ? .29 : .091, .61, .032, { metadata: { iconKind: 'ruler' } }),
    ],
    cameraTrack: [{ frame: 0, ...p(.45, .49), zoom: 1.10 }, { frame: 110, ...p(.51, .49), zoom: .94 }],
    textCues: [
      { ...title('earth-title', portrait ? 'Từ viên bi đến hành tinh' : 'Từ viên bi\nđến hành tinh', 'Đường kính trung bình', 176),
        ...handoffTitle, startFrame: 21, animation: 'line-stagger' },
      { id: 'earth-diameter', text: '12.742 km', ...p(portrait ? .50 : .122, .638), align: portrait ? 'middle' : 'start', startFrame: 34, endFrame: 177,
        role: 'metric', animation: 'metric-counter', fontSize: fit * .052, noReadCheck: true,
        metric: { from: 0, to: 12742, format: 'integer', unit: 'km' } },
    ],
  }, { transitionIn: { type: 'fade', overlapFrames: 34 } });
  const primitives = shot('motion-primitives', {
    theme: { backgroundTop: '#190F23', backgroundBottom: '#362E46', nebulaTint: '#784C6E', primary: '#A3CEE9', accent: '#FFC672' },
    objects: asset ? [card(asset, asset, .5, .50, .235, {
      variant: 'diamond', metadata: { iconKind: 'prism', particleMode: 'disk-swirl', rulerLabel: 'Thước đo' },
    }), ...(asset === 'gravity-grid' ? [card('black-hole', 'mass', .50, .49, .10)] : [])] : [
      card('gravity-grid', 'grid', .49, .50, .48, { color: '#6BBEE0', layerId: 'nebula' }),
      card('sun', 'sun', .26, .47, .108),
      card('photon-stream', 'photons', .32, .47, .10, { targetObjectId: 'black-hole' }),
      card('black-hole', 'black-hole', .71, .49, .115),
      card('particle-field', 'disk-dust', .71, .49, .15, { rotationDeg: -18, metadata: { particleMode: 'disk-swirl' } }),
      card('asteroid', 'asteroid', .50, .56, .043),
    ],
    textCues: [title('primitive-title', asset ?? 'Ánh sáng và hấp dẫn', asset ? 'Mẫu hình động' : 'Lưới không gian và các xung ánh sáng')],
    notToScaleLabel,
  });
  return [[retarget], [handoff, earth], [primitives], [{ ...cosmicSampleShots[0], id: 'motion-legacy' }]];
}

export const tomHungCameraPresets = ['wide', 'host-closeup', 'follow-hero', 'drift'] as const;
export const tomHungTargetObjects = ['earth', 'marble', 'human'] as const;
export type TomHungPreviewConfig = {
  motion: TomHungMotion;
  brand: BrandSignatureVariant;
  emotion: TomHungEmotion;
  facing: TomHungFacing;
  blend: number;
  gesture: 'none' | 'point' | typeof tomHungTargetObjects[number];
  targetX: number;
  targetY: number;
  attachment: '' | keyof typeof TOMHUNG_PROP_KINDS | 'scene-marble' | 'scene-earth';
  hand: TomHungAttachment['hand'];
  family: CompositionFamily;
  mood: ColorMood;
  camera: typeof tomHungCameraPresets[number];
};

export const defaultTomHungPreview: TomHungPreviewConfig = {
  motion: 'present', brand: 'fly-wave', emotion: 'neutral', facing: 'front', blend: 8,
  gesture: 'none', targetX: 56, targetY: 40, attachment: '', hand: 'right',
  family: 'character-led-opening', mood: 'discovery', camera: 'wide',
};

const compositionCopy = {
  'character-led-opening': ['TomHưng', 'Cosmic Host'],
  'side-by-side-comparison': ['Hai góc nhìn', 'Mô hình và hành tinh'],
  'extreme-scale-comparison': ['Chênh lệch kích thước', 'Từ con người đến Trái Đất'],
  'journey-follow-path': ['Bay theo quỹ đạo', 'Theo đường chuyển động'],
  'scientific-cutaway': ['Bên trong Trái Đất', 'Mặt cắt qua lõi'],
  'fullscreen-science-viz': ['Trường hấp dẫn', 'Hình dung quanh Trái Đất'],
  'character-reaction-closeup': ['TomHưng bất ngờ', 'Phản ứng cận cảnh'],
  'cause-effect-transformation': ['Từ bi đến hành tinh', 'Đổi thang quan sát'],
  'split-screen-comparison': ['Đối chiếu hai mô hình', 'So sánh song song'],
  'top-down-diagram': ['Sơ đồ từ trên xuống', 'Quỹ đạo và góc quay'],
  'macro-insert': ['Cận cảnh khoa học', 'Phóng đại chi tiết'],
  'pov-observer': ['Góc nhìn người quan sát', 'Từ mặt đất nhìn lên'],
} satisfies Record<CompositionFamily, [string, string]>;

export function tomHungPreviewShot(width = 1080, height = 1920, config: TomHungPreviewConfig = defaultTomHungPreview) {
  const layout = resolveComposition(config.family, width, height);
  const fit = Math.min(width, height);
  const center = { x: width / 2, y: height / 2 };
  const hasHost = layout.showHost;
  const transformation = config.family === 'cause-effect-transformation';
  const journey = config.family === 'journey-follow-path';
  const fullscreen = config.family === 'fullscreen-science-viz';
  const cutaway = config.family === 'scientific-cutaway';
  const comparison = config.family === 'side-by-side-comparison' || config.family === 'extreme-scale-comparison';
  const reaction = config.family === 'character-reaction-closeup';
  const marblePosition = height > width ? { x: width * .34, y: height * .615 }
    : { x: width * (comparison ? .51 : .44), y: height * .705 };
  const cameraTrack = {
    wide: [],
    'host-closeup': [{ frame: 0, targetObjectId: hasHost ? 'tomhung' : 'earth', zoom: 1.14,
      targetOffset: { x: 0, y: fit * .065 } }],
    'follow-hero': [{ frame: 0, x: center.x, y: center.y, zoom: 1 },
      { frame: 104, x: layout.hero.position.x, y: layout.hero.position.y, zoom: 1.11 }],
    drift: [{ frame: 0, x: center.x - width * .029, y: center.y + height * .013, zoom: .94, rotationDeg: -1.5 },
      { frame: 125, x: center.x + width * .025, y: center.y - height * .01, zoom: 1.08, rotationDeg: 1.8 }],
  }[config.camera];
  const handAttachment = config.attachment ? {
    hand: config.hand,
    ...(config.attachment === 'scene-marble' || config.attachment === 'scene-earth'
      ? { objectId: config.attachment === 'scene-marble' ? 'marble' : 'earth' } : { propKind: config.attachment }),
  } : undefined;
  const state = { facing: config.facing, emotion: config.emotion, motionBlendFrames: config.blend };
  const gesture = config.gesture === 'point' ? {
    gestureTargetPoint: { x: width * config.targetX / 100, y: height * config.targetY / 100 },
  } : config.gesture === 'none' ? {} : { gestureTargetObjectId: config.gesture };
  const brandOrEnter = config.motion === 'brand-signature' || config.motion === 'enter';
  const keyframe = { frame: brandOrEnter ? 0 : 10, ...state, ...gesture, motion: config.motion,
    lookAtObjectId: config.motion === 'look-at' && config.gesture !== 'point'
      ? config.gesture === 'none' ? 'earth' : config.gesture : undefined,
    lookAtPoint: config.motion === 'look-at' && config.gesture === 'point' ? gesture.gestureTargetPoint : undefined,
    brandSignatureVariant: config.brand, handAttachment };
  const durationFrames = 126;
  const [text, subtext] = compositionCopy[config.family];
  return BriefShotSchema.parse({
    id: tomHungCosmicShotId, character: TOMHUNG_RIG_SPEC.id, expression: 'neutral', camera: 'static',
    background: 'deep-space', motion: 'idle', silent: true, durationFrames,
    motionScene: {
      compositionFamily: config.family, colorMood: config.mood, cameraTrack,
      objects: [
        fullscreen && { id: 'grid', kind: 'gravity-grid', position: layout.hero.position, baseRadius: fit * .6,
          opacity: .47, layerId: 'nebula' },
        journey && { id: 'path', kind: 'orbit-ring', position: layout.hero.position, baseRadius: fit * .30,
          rotationDeg: -22, opacity: .78, tracks: { scaleY: [{ frame: 0, value: .83 }] } },
        { id: 'earth', kind: transformation ? 'marble' : 'earth', variant: cutaway ? 'cutaway' : undefined,
          isHero: !hasHost || !['character-led-opening', 'character-reaction-closeup'].includes(config.family),
          breathing: { amplitude: .018, periodSec: 3.2 },
          ...(transformation && { morphTargetKind: 'earth', tracks: {
            scale: [{ frame: 0, value: .39 }, { frame: 57, value: 1, easing: 'log-zoom' }],
            morphProgress: [{ frame: 12, value: 0 }, { frame: 55, value: 1, easing: 'smoothstep' }],
          } }) },
        ((!fullscreen && !reaction) || config.gesture === 'human') &&
          { id: 'human', kind: 'human-silhouette', metadata: { humanHeightMeters: 1.7 } },
        ((!fullscreen && !reaction && !cutaway) || config.gesture === 'marble' || config.attachment === 'scene-marble') &&
          { id: 'marble', kind: 'marble', baseRadius: fit * (comparison ? .052 : .039), position: marblePosition },
        hasHost && { id: 'tomhung', kind: TOMHUNG_RIG_SPEC.id, layerId: 'foreground',
          isHero: ['character-led-opening', 'character-reaction-closeup'].includes(config.family),
          tomhungStates: brandOrEnter ? [keyframe] : [
            { frame: 0, ...state, motion: config.motion === 'release-object' ? 'hold-object' : 'idle-float',
              handAttachment: config.motion === 'release-object' ? handAttachment : undefined },
            keyframe,
          ] },
      ].filter(Boolean),
      textCues: [{ id: 'tomhung-title', role: 'title', text, subtext, x: 0, y: 0,
        fontSize: fit * (config.family === 'character-led-opening' ? .066 : .049), startFrame: 2, endFrame: durationFrames }],
      notToScaleLabel: comparison || cutaway || transformation ? notToScaleLabel : undefined,
    },
  });
}

export const motionSampleShots = [tomHungPreviewShot(), explanationPreviewShot(), ...motionSampleScenes().map(([first]) => first)];
