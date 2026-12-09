
import { BriefShotSchema, type BriefShot, type CosmicBodySpec, type CosmicSceneSpec } from '../../contracts/brief.schema.ts';
import { cosmicExplainerV1 } from '../visual/styles/cosmic-explainer-v1/style.ts';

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
