import type { MotionVec2 } from '../../../contracts/motion.schema.ts';
import {
  dampedSpring, decayingWobble, lerp, logSpaceLerp, monotoneSpline, segmentProgress, smoothstep,
} from '../motion-engine/math.ts';

export const WIDTH = 1080;
export const HEIGHT = 1920;
export const FPS = 30;
export const DURATION = 1379;
export const BEAT_EDGES = [0, 165, 415, 661, 855, 1138, DURATION] as const;
export const ARRIVAL = 336;

export const point = (x: number, y: number): MotionVec2 => ({ x, y });
export const mixPoint = (a: MotionVec2, b: MotionVec2, t: number) => point(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
export const ease = (frame: number, start: number, end: number) => smoothstep(segmentProgress(frame, start, end));
export const logZoom = logSpaceLerp;
export const spring = dampedSpring;
export const wobble = decayingWobble;

// Positions share one space, measured in AU. Icon sizes and the grid are illustrative.
export const OBSERVER = point(0, 0);
export const SUN = point(-Math.sqrt(1 - .24 ** 2), -.24);
export const PROXIMA = point(251_000, -99_000);
export const GALACTIC_CENTER = point(1.55e9, -4.5e8);
export const GALACTIC_RADIUS = 3.16e9;
export const HORIZON_RADIUS = 2.94e15;

type CameraKey = { frame: number; observer: MotionVec2; zoom: number };
const cameraKeys: CameraKey[] = [
  { frame: 0, observer: point(666, 1690), zoom: 2550 },
  { frame: 62, observer: point(723, 1520), zoom: 1640 },
  { frame: 128, observer: point(832, 1240), zoom: 860 },
  { frame: 165, observer: point(849, 1060), zoom: 635 },
  { frame: 220, observer: point(837, 1040), zoom: 665 },
  { frame: ARRIVAL, observer: point(733, 1009), zoom: 623 },
  { frame: 411, observer: point(669, 949), zoom: 557 },
  { frame: 442, observer: point(534, 940), zoom: 4 },
  { frame: 478, observer: point(231, 1020), zoom: .00257 },
  { frame: 551, observer: point(204, 1004), zoom: .00242 },
  { frame: 642, observer: point(233, 995), zoom: .00224 },
  { frame: 661, observer: point(252, 975), zoom: .00155 },
  { frame: 690, observer: point(302, 948), zoom: 9e-6 },
  { frame: 728, observer: point(345, 932), zoom: 1.18e-7 },
  { frame: 790, observer: point(380, 945), zoom: 1.04e-7 },
  { frame: 851, observer: point(368, 914), zoom: 9e-8 },
  { frame: 950, observer: point(300, 873), zoom: 7.25e-8 },
  { frame: 1100, observer: point(198, 873), zoom: 5.25e-8 },
  { frame: 1138, observer: point(176, 873), zoom: 3.8e-8 },
  { frame: 1187, observer: point(440, 912), zoom: 6.3e-13 },
  { frame: 1232, observer: point(499, 950), zoom: 1.46e-13 },
  { frame: 1301, observer: point(502, 961), zoom: 1.31e-13 },
  { frame: DURATION, observer: point(490, 969), zoom: 1.18e-13 },
];

const xTrack = monotoneSpline(cameraKeys.map(({ frame, observer }) => [frame, observer.x]));
const yTrack = monotoneSpline(cameraKeys.map(({ frame, observer }) => [frame, observer.y]));
const zoomTrack = monotoneSpline(cameraKeys.map(({ frame, zoom }) => [frame, Math.log(zoom)]));
const SCREEN_ANCHOR = point(540, 880);

export type JourneyCamera = { center: MotionVec2; zoom: number; observer: MotionVec2 };

export function cameraAt(frame: number): JourneyCamera {
  const zoom = Math.exp(zoomTrack(frame));
  const observer = point(xTrack(frame), yTrack(frame));
  const center = point((SCREEN_ANCHOR.x - observer.x) / zoom, (SCREEN_ANCHOR.y - observer.y) / zoom);
  return { center, zoom, observer };
}

export function worldToScreen({ center, zoom }: JourneyCamera, p: MotionVec2): MotionVec2 {
  return point((p.x - center.x) * zoom + SCREEN_ANCHOR.x, (p.y - center.y) * zoom + SCREEN_ANCHOR.y);
}

export const parallax = (zoom: number, depth: number) => (zoom / cameraKeys[0].zoom) ** depth;

export function clipReveal(y: number, fontSize: number, frame: number, start: number, length = 15) {
  const bottom = y + fontSize * .32;
  const height = fontSize * 1.38 * ease(frame, start, start + length);
  return { y: bottom - height, height };
}

export const beatAt = (frame: number) => BEAT_EDGES.slice(1, -1).filter((start) => frame >= start).length;

type CaptionToken = readonly [start: number, end: number, text: string];
type CaptionLine = readonly CaptionToken[];
type CaptionPhrase = readonly CaptionLine[];

// Frozen projection of the benchmark pack's captions (global frames and original tokens).
// The line breaks are editorial, and timing remains exactly as supplied by alignment.
const phrases: readonly CaptionPhrase[] = [
  [
    [[3, 6, " Vũ"], [7, 22, " trụ mới mười"], [22, 27, " ba"], [27, 32, " phẩy"], [32, 40, " tám"]],
    [[40, 46, " tỷ"], [46, 50, " năm"], [50, 60, " tuổi."]],
  ],
  [
    [[73, 77, " Sao"], [77, 82, " phần"], [82, 93, " ta thấy"], [93, 97, " lại"], [97, 106, " rộng"]],
    [[110, 118, " tới chín"], [118, 126, " mươi"], [126, 138, " ba tỷ"], [139, 142, " năm"], [142, 148, " ánh"], [148, 158, " sáng?"]],
  ],
  [
    [[168, 171, " Thử"], [171, 177, " bắt"], [177, 181, " đầu"], [181, 196, " từ Trái"], [196, 201, " Đất."]],
  ],
  [
    [[220, 222, " Ánh"], [222, 227, " sáng"], [227, 232, " Mặt"], [234, 238, " Trời"], [238, 244, " mất"], [247, 250, " khoảng"]],
    [[250, 264, " tám phút"], [264, 283, " hai mươi giây"], [287, 291, " để"], [291, 303, " tới đây."]],
  ],
  [
    [[322, 328, " Quãng"], [328, 330, " đường"], [330, 337, " ánh"], [337, 342, " sáng"], [342, 348, " đi"], [348, 355, " trong"], [355, 358, " một"]],
    [[358, 363, " năm"], [363, 373, " gọi"], [373, 379, " là"], [379, 384, " một"], [384, 390, " năm"], [390, 398, " ánh"], [398, 408, " sáng."]],
  ],
  [
    [[418, 421, " Rời"], [421, 427, " Hệ"], [427, 432, " Mặt"], [432, 440, " Trời,"]],
  ],
  [
    [[454, 463, " tới ngôi"], [463, 467, " sao"], [467, 474, " gần"], [474, 480, " nhất"], [486, 489, " cũng"], [489, 494, " đã"]],
    [[494, 499, " hơn"], [499, 508, " bốn"], [508, 511, " năm"], [511, 520, " ánh"], [520, 529, " sáng."]],
  ],
  [
    [[548, 553, " Nghĩa"], [553, 556, " là"], [556, 564, " ánh"], [564, 569, " sáng"], [569, 574, " bạn"], [574, 580, " nhận"]],
    [[581, 585, " hôm"], [585, 590, " nay"], [590, 605, " đã"], [605, 611, " rời"], [611, 617, " ngôi"], [617, 622, " sao"]],
  ],
  [
    [[622, 626, " ấy"], [626, 632, " hơn"], [632, 640, " bốn"], [640, 645, " năm"], [645, 654, " trước."]],
  ],
  [
    [[664, 668, " Lùi"], [668, 679, " thêm một"], [679, 686, " bước,"]],
  ],
  [
    [[701, 710, " cả vùng"], [710, 722, " sao lân"], [722, 727, " cận"], [727, 734, " chỉ"]],
    [[734, 738, " là"], [738, 742, " một"], [742, 749, " chấm"], [749, 756, " nhỏ."]],
  ],
  [
    [[771, 776, " Đĩa"], [776, 782, " sao"], [782, 788, " của"], [788, 793, " Ngân"], [793, 800, " Hà"], [800, 806, " rộng"]],
    [[808, 812, " khoảng"], [812, 823, " một trăm"], [823, 828, " nghìn"], [828, 832, " năm"], [832, 838, " ánh"], [838, 848, " sáng."]],
  ],
  [
    [[858, 861, " Giờ"], [861, 867, " tưởng"], [867, 873, " tượng"], [873, 878, " một"], [879, 882, " tia"], [882, 890, " sáng"]],
    [[890, 896, " đang"], [896, 904, " bay"], [904, 910, " về"], [910, 915, " phía"], [915, 933, " ta,"]],
  ],
  [
    [[934, 935, " trong"], [935, 940, " khi"], [940, 951, " các khoảng"], [951, 957, " cách"]],
    [[957, 966, " trong"], [966, 971, " không"], [971, 978, " gian"], [984, 987, " giãn"], [987, 994, " ra."]],
  ],
  [
    [[1009, 1014, " Vì"], [1014, 1032, " thế,"], [1032, 1036, " nơi"], [1036, 1041, " phát"], [1041, 1051, " ra ánh"], [1051, 1057, " sáng"]],
    [[1057, 1063, " có"], [1063, 1073, " thể ở"], [1073, 1081, " xa"], [1081, 1086, " hơn"], [1086, 1093, " nhiều"], [1093, 1099, " vào"]],
  ],
  [
    [[1099, 1104, " lúc"], [1104, 1115, " ta nhận"], [1115, 1120, " được"], [1120, 1131, " nó."]],
  ],
  [
    [[1140, 1154, " Con số chín"], [1154, 1159, " mươi"], [1159, 1169, " ba tỷ"], [1169, 1174, " năm"], [1177, 1181, " ánh"], [1183, 1187, " sáng"]],
    [[1187, 1203, " là"], [1203, 1208, " bề"], [1208, 1216, " ngang"], [1216, 1221, " của"], [1221, 1227, " vùng"], [1227, 1238, " ta quan"]],
  ],
  [
    [[1238, 1247, " sát"], [1247, 1253, " được"], [1253, 1259, " hôm"], [1259, 1266, " nay."]],
  ],
  [
    [[1282, 1283, " Còn"], [1283, 1291, " toàn"], [1291, 1296, " bộ"], [1296, 1302, " vũ"], [1306, 1309, " trụ"], [1309, 1317, " lớn"], [1317, 1321, " đến"]],
    [[1321, 1331, " đâu,"], [1339, 1340, " chúng"], [1340, 1350, " ta vẫn"], [1350, 1358, " chưa"], [1358, 1366, " biết."]],
  ],
];

export const alignedTokens = phrases.flatMap((phrase) => phrase.flat());

export function captionAt(frame: number): CaptionPhrase | undefined {
  return phrases.find((lines) => {
    const first = lines[0][0];
    const last = lines[lines.length - 1].at(-1)!;
    return frame >= first[0] && frame < last[1];
  });
}
