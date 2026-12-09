import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import briefJson from './tomhung-preview.brief.json' with { type:'json' };
import audioJson from '../../assets/audio.registry.json' with { type:'json' };
import visualJson from '../../assets/visual.registry.json' with { type:'json' };
import { BriefSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import type { Hd2dStageProps } from '../../contracts/visual.types.ts';
import { add, rotate } from '../../src/visual/hd2d/blocks.ts';
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { actionTiming, spriteMotions, tomhungDirections } from '../../src/visual/hd2d/motion.ts';
import { compileVisualPreview } from '../../src/visual/hd2d/preview.ts';
import type { Actor, Vec3 } from '../../src/visual/hd2d/scene-types.ts';
import { propBlocks } from '../../src/visual/hd2d/scenery.ts';
import { drawActor, spriteFrame } from '../../src/visual/hd2d/sprites.ts';
import { tomhungExpressions, tomhungId } from '../../src/visual/hd2d/tomhung.ts';
import { cinematicPixelV1 as stylePack } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const timeline = compileVisualPreview(BriefSchema.parse(briefJson),visualRegistry,audioRegistry);
const asset = visualRegistry.characters.find(({id}) => id === tomhungId)!;
const compass = visualRegistry.props.find(({id}) => id === 'compass')!;
const vec = ({x,y,z}: {x: number; y: number; z: number}): Vec3 => [x,y,z];
const delta = (a: Vec3,b: Vec3) => Math.hypot(...a.map((n,i) => n-b[i]));

function setup(id: string, changes?: Partial<Hd2dStageProps['shot']>) {
  const shot = {...timeline.shots.find((shot) => shot.id === id)!,...changes};
  const props = {shot,visualRegistry,stylePack,width:1920,height:1080,fps:30,qualityProfile:'preview'} as const;
  const scene = prepareScene(props);
  return {shot,scene,at:(localFrame: number) => sampleStageFrame({...props,localFrame},scene)};
}

// Keep the sprite's actual pixel-center polygon rasterizer in the test. The fake canvas only stores fills.
function pixels(actor: Actor, mapping?: Parameters<typeof drawActor>[2]) {
  const {width,height} = spriteFrame;
  const rgb = Array<string>(width*height).fill('');
  const canvas = {
    canvas:{width,height},fillStyle:'',
    clearRect() { rgb.fill(''); },
    fillRect(left: number, top: number, w: number, h: number) {
      for (let y=Math.max(0,top);y<Math.min(height,top+h);y++) {
        for (let x=Math.max(0,left);x<Math.min(width,left+w);x++) rgb[y*width+x] = this.fillStyle;
      }
    },
  };
  drawActor(canvas as unknown as CanvasRenderingContext2D,actor,mapping);
  return rgb;
}
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const mask = (rgb: string[]) => rgb.map(Boolean);
const rest = (): Actor => ({
  ...setup('hood-up').at(0).actors[0],direction:'front',expression:'neutral',variant:{hood:'down'},breath:0,cloth:0,
});

test('TomHung and compass register with the locked character and original asset metadata', () => {
  assert.deepEqual({
    locked:asset.locked,lockVersion:asset.lockVersion,defaultVoiceId:asset.defaultVoiceId,
    conceptReference:asset.conceptReference,characterBibleRef:asset.characterBibleRef,
  },{
    locked:true,lockVersion:'1.0.0',defaultVoiceId:'voice-tomhung',
    conceptReference:'docs/references/tomhung-concept.jpg',characterBibleRef:'docs/CHARACTER_BIBLE_TOMHUNG.md',
  });
  assert.deepEqual(asset.spriteSpec?.pivot,{x:.5,y:1});
  assert.deepEqual(new Set(asset.spriteSpec?.directions),new Set(tomhungDirections));
  assert.deepEqual(asset.spriteSpec?.animations,spriteMotions);
  assert.equal(asset.spriteSpec?.frameWidth,64);
  assert.equal(asset.spriteSpec?.frameHeight,96);
  const newExpressions = visualRegistry.expressions.filter(({id}) => ['sad','scared','suspicious','determined'].includes(id));
  assert.equal(newExpressions.length,4);
  for (const item of [asset,compass,...newExpressions]) {
    assert.equal(item.version,'1.0.0');
    assert.ok(item.source && item.license && item.preview);
    assert.ok(item.compatibleRigs?.includes('hd2d-sprite-v1'));
  }
  assert.equal(compass.carryable,true);
  assert.ok(compass.bounds && compass.interactionAnchors?.grip && compass.interactionAnchors?.surface);
  assert.ok(propBlocks('compass').some(({grain}) => grain === 'compass-face'));
  assert.equal(timeline.totalFrames,540);
});

test('all six silhouettes and hood states use the 64×96 grid, and each expression changes face pixels', () => {
  const actor = rest();
  for (const hood of ['down','up'] as const) {
    const silhouettes = tomhungDirections.map((direction) => {
      const rgb = pixels({...actor,direction,variant:{hood}});
      const occupied = mask(rgb);
      assert.equal(rgb.length,64*96);
      assert.ok(occupied.filter(Boolean).length > 1250);
      assert.ok(occupied.slice(64*95).some(Boolean));
      assert.ok(occupied.every((opaque,i) => !opaque || i%64 > 0 && i%64 < 63));
      return digest(occupied);
    });
    assert.equal(new Set(silhouettes).size,6);
  }
  assert.notDeepEqual(mask(pixels(actor)),mask(pixels({...actor,variant:{hood:'up'}})));
  for (const direction of ['front','three-quarter-right','right'] as const) {
    const faces = [...tomhungExpressions,'neutral','worried','focused','blink'].map((expression) => {
      const rgb = pixels({...actor,expression,direction});
      return digest(rgb.slice(64*17,64*33));
    });
    assert.equal(new Set(faces).size,10);
  }
  const colors = pixels(actor);
  for (const color of ['#3D2B22','#5A3E2E','#DFB189','#3C3534','#DAC8AD','#6B452C','#254A54','#D79D3B','#C99742']) {
    assert.ok(colors.includes(color),color);
  }
});

test('frame order and seed are deterministic, and turning can start from any facing', () => {
  const {shot,at} = setup('walk');
  const first = at(42);
  at(0);
  at(70);
  assert.deepEqual(at(42),first);
  const alternate = setup('walk',{seed:shot.seed+1}).at(42);
  assert.notDeepEqual(alternate.actors,first.actors);
  assert.notDeepEqual(alternate.particles,first.particles);
  for (const facing of tomhungDirections) {
    const {shot:turn} = setup('turn');
    const {at} = setup('turn',{characters:[{...turn.characters![0],facing}]});
    assert.equal(at(0).actors[0].direction,facing);
    assert.ok(new Set([0,20,37,53].map((frame) => at(frame).actors[0].direction)).size >= 3);
  }
});

test('walk, run, and carry keep planted soles stationary for all six directions', () => {
  for (const action of ['walk','run','carry']) for (const facing of tomhungDirections) {
    const {shot} = setup('walk');
    const {at} = setup('walk',{motion:action,characters:[{...shot.characters![0],motion:action,facing}]});
    let previous = at(0).actors[0].feet;
    let tested = 0;
    for (let frame=1;frame<shot.localDurationFrames;frame++) {
      const {feet} = at(frame).actors[0];
      for (const [i,foot] of feet.entries()) {
        if (foot.raised || previous[i].raised) continue;
        assert.ok(delta(foot.at,previous[i].at) < 1e-9,`${action} ${facing} f${frame} foot ${i}`);
        tested++;
      }
      previous = feet;
    }
    assert.ok(tested > 50);
  }
});

test('hands reach book and door and attach to the grip of lantern, compass and key', () => {
  for (const id of ['compass','book','door','key']) {
    const {shot,scene,at} = setup(id);
    assert.ok(scene.anchor && scene.target);
    const {grip,release} = actionTiming(shot.localDurationFrames);
    const initial = add(scene.target.at,scene.anchor);
    const hand = at(grip).actors[0].hand;
    assert.ok(hand && delta(hand,initial) < 1e-9,id);
    const actor = at(release).actors[0];
    assert.ok(actor.hand);
    if (id === 'door') {
      const hinge = vec(scene.target.asset.interactionAnchors!.hinge);
      const offset = scene.anchor.map((n,i) => n-hinge[i]) as Vec3;
      assert.ok(delta(actor.hand,add(scene.target.at,add(hinge,rotate(offset,1.37)))) < 1e-9);
    } else if (id === 'book') {
      assert.ok(delta(actor.hand,initial) < 1e-9);
    } else {
      const marker = propBlocks(id)[0];
      const translated = add(actor.hand,marker.at.map((n,i) => n-scene.anchor![i]) as Vec3);
      assert.ok(at(release).blocks.some(({color,at}) => color === marker.color && delta(at,translated) < 1e-9));
    }
    // Feed the projected hand directly into the same anchored arm drawing used by both renderers.
    const handPoint = [actor.direction === 'left' ? 5 : 58,41] as const;
    const rgb = pixels(actor,{width:64,height:96,x:0,y:0,point:(at) => at === actor.hand ? [...handPoint] : [32,96]});
    assert.equal(rgb[handPoint[1]*64+handPoint[0]],'#DFB189');
  }
  const lantern = visualRegistry.props.find(({id}) => id === 'lantern')!;
  const offset = vec(lantern.interactionAnchors!.grip);
  const marker = propBlocks('lantern')[0];
  const {at} = setup('lantern');
  for (const frame of [0,30,71]) {
    const {actors,blocks} = at(frame);
    const grip = actors[0].hand!;
    assert.ok(blocks.some(({color,at}) => color === marker.color &&
      delta(add(at,offset),add(grip,marker.at)) < 1e-9));
  }
});

test('compass insert follows the lifted face and close-up keeps the prop in frame', async () => {
  const {project} = await import('../../src/visual/hd2d/projection.ts');
  for (const camera of ['insert','close-up'] as const) {
    const {shot,at} = setup('compass',{camera});
    for (const i of [0,actionTiming(shot.localDurationFrames).release]) {
      const stage = at(i);
      const face = stage.blocks.find(({grain}) => grain === 'compass-face');
      assert.ok(face);
      const [x,y] = project(stage.camera,960,540)(face.at);
      assert.ok(x > 150 && x < 810 && y > 70 && y < 470,`${camera} f${i}: ${x}, ${y}`);
    }
  }
});


function phase5Pixels() {
  return visualRegistry.characters.filter(({version,rigId}) => version === '2.0.0' && rigId === 'hd2d-sprite-v1')
    .flatMap((asset) => (['front','back','left','right'] as const).map((direction) => pixels({
      ...rest(),id:asset.id,asset,direction,variant:undefined,expression:'focused',
      action:'reach',gesture:.7,step:.12,bend:.18,breath:.4,cloth:.32,
    })));
}

test('articulation preserves the Phase 5 pixel output across all four legacy characters and views', () => {
  const frames = phase5Pixels();
  assert.equal(frames.length,16);
  // Baseline from the Phase 5 sprite and arm implementation at 753480d.
  assert.equal(digest(frames),'9376bf09431f04e977ce384c30448fbf688ae84768b7b9dc4f64b5fb9cbcae64');
});
