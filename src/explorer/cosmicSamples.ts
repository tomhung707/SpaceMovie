
import { BriefShotSchema, type BriefShot, type CosmicBodySpec, type CosmicSceneSpec } from '../../contracts/brief.schema.ts';
import { cosmicExplainerV1 } from '../visual/styles/cosmic-explainer-v1/style.ts';

export const cosmicStyleId = cosmicExplainerV1.id;
export const cosmicRig = 'cosmic-vector-v1';

const { accent, secondary, muted, ground } = cosmicExplainerV1.palette;
const sun: CosmicBodySpec = { id: 'sun', label: 'Mặt Trời', kind: 'star', color: accent, radiusPct: 27 };
const earth: CosmicBodySpec = { id: 'earth', label: 'Trái Đất', kind: 'planet', color: secondary, radiusPct: 12 };
const jupiter: CosmicBodySpec = { id: 'jupiter', label: 'Sao Mộc', kind: 'planet', color: accent, radiusPct: 31 };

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
    headline: 'Nếu Mặt Trời tắt ngay bây giờ?',
    sublabel: 'Một thí nghiệm tưởng tượng',
    bodies: [sun, earth],
    calloutBadge: 'Tín hiệu đến sau',
  }, 'Trái Đất sẽ thấy gì?'),
  sample('planetary-scale', 'scale-reveal', {
    template: 'scale-compare',
    headline: 'Sao Mộc lớn đến mức nào?',
    sublabel: 'So sánh đường kính',
    bodies: [jupiter, earth],
    compareRatio: {
      leftLabel: 'Sao Mộc', rightLabel: 'Trái Đất',
      leftValue: '≈ 140 000 km', rightValue: '≈ 12 700 km', scaleFactor: 11,
    },
  }, 'Đường kính Sao Mộc gấp khoảng 11 lần.'),
  sample('solar-orbit', 'orbit', {
    template: 'orbit-diagram',
    headline: 'Vận tốc trên quỹ đạo',
    sublabel: 'Mũi tên chỉ theo tiếp tuyến',
    metricValue: '≈ 30',
    metricUnit: 'km/s',
    calloutBadge: 'Sơ đồ minh họa',
    bodies: [sun, { ...earth, orbitPct: 36, phaseDeg: -139 }],
  }, 'Vận tốc luôn tiếp tuyến với đường đi.'),
  sample('solar-orbit', 'trajectory', {
    template: 'light-travel',
    headline: 'Ánh sáng đến Trái Đất sau bao lâu?',
    sublabel: 'Từ Mặt Trời đến Trái Đất',
    metricValue: '8:20',
    metricUnit: 'phút : giây',
    calloutBadge: 'Khoảng cách trung bình',
    bodies: [sun, earth],
  }, 'Ánh sáng mất khoảng tám phút hai mươi giây.'),
  sample('gravity-grid', 'pulse-callout', {
    template: 'gravity-well',
    headline: 'Độ cong quanh một hành tinh',
    sublabel: 'Lưới minh họa độ cong không-thời gian',
    bodies: [earth],
    calloutBadge: 'Mô hình định tính',
  }, 'Khối lượng làm cong không-thời gian.'),
  sample('deep-space', 'scale-reveal', {
    template: 'cutaway-layers',
    headline: 'Bên trong Trái Đất',
    sublabel: 'Mặt cắt giản lược',
    bodies: [
      { ...earth, id: 'crust', label: 'Lớp vỏ' },
      { ...earth, id: 'mantle', label: 'Lớp phủ', color: accent },
      { ...earth, id: 'core', label: 'Lõi', color: '#FFF6E8' },
    ],
  }, 'Vỏ, lớp phủ và lõi nằm ở các độ sâu khác nhau.'),
  sample('deep-space', 'trajectory', {
    template: 'timeline-sweep',
    headline: 'Một ngôi sao hình thành ra sao?',
    sublabel: 'Các mốc trong quá trình hình thành',
    bodies: [
      { id: 'cloud', label: 'Mây khí bụi', kind: 'comet', color: muted, radiusPct: 9 },
      { id: 'collapse', label: 'Co sụp', kind: 'planet', color: ground, secondaryColor: muted, radiusPct: 11 },
      { id: 'protostar', label: 'Tiền sao', kind: 'ringed-planet', color: secondary, radiusPct: 13 },
      { id: 'main-sequence', label: 'Dãy chính', kind: 'star', color: accent, radiusPct: 17 },
    ],
    calloutBadge: 'Trình tự minh họa',
  }, 'Khí bụi co lại và hình thành một tiền sao.'),
  sample('deep-space', 'pulse-callout', {
    template: 'fact-callout',
    headline: 'Từ Mặt Trời đến Trái Đất',
    sublabel: 'Khoảng cách trung bình',
    metricValue: '149,6',
    metricUnit: 'triệu km',
    calloutBadge: 'Một đơn vị thiên văn',
  }, 'Khoảng cách trung bình là 149,6 triệu ki-lô-mét.'),
];

export const cosmicShotLabels: Record<CosmicSceneSpec['template'], string> = {
  'starfield-hook': 'Mở đầu',
  'scale-compare': 'So sánh kích thước',
  'orbit-diagram': 'Sơ đồ quỹ đạo',
  'light-travel': 'Hành trình ánh sáng',
  'gravity-well': 'Giếng hấp dẫn',
  'cutaway-layers': 'Mặt cắt hành tinh',
  'timeline-sweep': 'Dòng thời gian',
  'fact-callout': 'Số liệu nổi bật',
};
