import type { Vec3 } from './scene-types.ts';

export type Block = {
  at: Vec3;
  size: Vec3;
  color: string;
  yaw?: number;
  grain?: 'wood' | 'stone' | 'ground';
  glow?: boolean;
};
export const block = (
  x: number, y: number, z: number, w: number, h: number, d: number,
  color: string, grain?: Block['grain'],
): Block => ({ at: [x, y, z], size: [w, h, d], color, grain });

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export function rotate([x, y, z]: Vec3, yaw: number): Vec3 {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return [x * cos + z * sin, y, -x * sin + z * cos];
}
export function move(blocks: Block[], origin: Vec3, yaw = 0): Block[] {
  return blocks.map((part) => ({
    ...part, at: add(origin, rotate(part.at, yaw)), yaw: yaw + (part.yaw ?? 0),
  }));
}
export function noise(seed: number, i: number, channel = 0) {
  let value = Math.imul(seed | 0, 1597334677) ^ Math.imul(i + 1, 747796405) ^ Math.imul(channel + 1, 2891336453);
  value = Math.imul(value ^ (value >>> 16), 2246822519);
  value = Math.imul(value ^ (value >>> 13), 3266489917);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
