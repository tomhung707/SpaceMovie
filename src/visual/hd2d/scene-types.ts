import type { ShotCharacterPlacement, VfxPreset, VisualGrade } from '../../../contracts/brief.schema.ts';
import type { VisualRegistry } from '../../../contracts/registry.schema.ts';
import type { Block } from './blocks.ts';

export type Vec3 = [number, number, number];
export type Direction = NonNullable<ShotCharacterPlacement['facing']>;
export type Character = VisualRegistry['characters'][number];
export type Actor = {
  id: string;
  asset: Character;
  at: Vec3;
  direction: Direction;
  action: string;
  step: number;
  lift: number;
  bend: number;
  gesture: number;
  breath: number;
  nod?: number;
  mouth?: number;
  cloth: number;
  feet: { at: Vec3; raised: boolean }[];
  expression: string;
  variant?: ShotCharacterPlacement['variant'];
  hand?: Vec3;
  otherHand?: Vec3;
};

export type Light = { at: Vec3; color: string; power: number; radius: number };
export type Particle = { at: Vec3; size: number; color: string; opacity: number; kind: VfxPreset };
export type Camera = {
  eye: Vec3;
  target: Vec3;
  fov: number;
  aspect: number;
  orthographic: boolean;
  size: number;
};
export type Lighting = {
  sky: string; mist: string; ambient: string; fill: number; key: string; strength: number;
  sun: Vec3;
};
export type StageFrame = {
  blocks: Block[];
  scenery: Block[];
  actors: Actor[];
  particles: Particle[];
  lights: Light[];
  camera: Camera;
  lighting: Lighting;
  fog: number;
  visualGrade?: VisualGrade;
};
