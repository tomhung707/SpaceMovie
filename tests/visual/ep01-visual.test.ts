import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import audioJson from '../../assets/audio.registry.json' with { type: 'json' };
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import film from '../../projects/tomhung-ep01-last-guest/film.json' with { type: 'json' };
import storyboardJson from '../../projects/tomhung-ep01-last-guest/storyboard.json' with { type: 'json' };
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StoryboardSchema } from '../../contracts/storyboard.schema.ts';
import { compileTimeline } from '../../src/compiler/timeline-compiler.ts';
import { add, pitchPoint, type Block } from '../../src/visual/hd2d/blocks.ts';
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { actionTiming } from '../../src/visual/hd2d/motion.ts';
import { project } from '../../src/visual/hd2d/projection.ts';
import { propBlocks } from '../../src/visual/hd2d/scenery.ts';
import type { Vec3 } from '../../src/visual/hd2d/scene-types.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { cinematicPixelV1 as stylePack } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const storyboard = StoryboardSchema.parse(storyboardJson);
const timeline = compileTimeline(storyboard, { visualRegistry, audioRegistry, contactExtractor: extractMotionContacts });
const width = 960;
const height = 540;
const epsilon = 1e-9;
const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const representative = ['s02','s03','s14','s15','s32','s34','s35','s42'];

function setup(id: string) {
  const shot = timeline.shots.find((item) => item.id === id);
  assert.ok(shot,id);
  const input = { shot, visualRegistry, stylePack, width, height, fps:timeline.fps, qualityProfile:'preview' as const };
  const scene = prepareScene(input);
  const at = (localFrame: number) => sampleStageFrame({ ...input, localFrame },scene);
  return { shot, scene, at, ...actionTiming(shot.localDurationFrames) };
}

function near(actual: Vec3 | undefined, expected: Vec3, description: string) {
  assert.ok(actual && distance(actual,expected) < epsilon,description);
}

// Recover the world grip from an actual rendered block and the prop's registered local grip.
function renderedGrip(kind: string, item: Block) {
  const asset = visualRegistry.props.find(({id}) => id === kind);
  const grip = asset?.interactionAnchors?.grip;
  assert.ok(grip,kind);
  const state = kind === 'key' && item.size[0] === .48 ? 'at-lock' : undefined;
  const reference = propBlocks(kind,0,state).find((block) => block.grain === item.grain && block.color === item.color);
  assert.ok(reference,kind);
  return add(item.at,pitchPoint(minus([grip.x,grip.y,grip.z],reference.at),item.pitch ?? 0));
}

test('all four chapters keep authored framing and hood cuts, with dark village windows through the storm', () => {
  const filmShots = film.chapters.flatMap((chapter) => chapter.scenes.flatMap((scene) =>
    scene.shots.map(({id,camera,lighting}) => ({id,camera,lighting}))));
  assert.equal(filmShots.length,44);
  assert.deepEqual(timeline.shots.map(({id,camera,lighting}) => ({id,camera,lighting})),filmShots);
  for (const [id,hood] of [['s08','up'],['s09','down'],['s22','down'],['s23','up'],['s35','up'],['s36','down']]) {
    const actor = setup(id).at(0).actors.find((item) => item.id === 'tomhung-v1');
    assert.equal(actor?.variant?.hood,hood,id);
  }
  for (const shot of timeline.shots) {
    if (shot.background !== 'ancient-village' || !['night','storm'].includes(shot.lighting ?? '')) continue;
    const { scene } = setup(shot.id);
    assert.equal(scene.windowState,'dark',shot.id);
    assert.ok(scene.scenery.every(({glow}) => !glow),shot.id);
  }
});

test('representative Episode 01 stage frames survive shuffled seeks', () => {
  for (const id of representative) {
    const { at, grip, release, end } = setup(id);
    const expected = at(grip);
    at(end);
    at(0);
    at(release);
    assert.deepEqual(at(grip),expected,id);
  }
});

test('planted soles stay fixed in every actor in all 44 shots', (context) => {
  let maxDrift = 0;
  let plantedPairs = 0;
  for (const {id} of timeline.shots) {
    const { at, end } = setup(id);
    let previous = at(0).actors;
    for (let frame = 1; frame <= end; frame++) {
      const {actors} = at(frame);
      for (const [i, actor] of actors.entries()) for (const [j, foot] of actor.feet.entries()) {
        const before = previous[i].feet[j];
        if (before.raised || foot.raised) continue;
        const drift = distance(foot.at,before.at);
        assert.ok(drift < epsilon,`${id} frame ${frame} ${actor.id} sole ${j}: ${drift}`);
        maxDrift = Math.max(maxDrift,drift);
        plantedPairs++;
      }
      previous = actors;
    }
  }
  assert.ok(plantedPairs > 10_000);
  context.diagnostic(`${plantedPairs} planted pairs, max drift ${maxDrift} world units`);
});

test('door, ledger, wick and lantern contacts land on anchors at their visible contact beats', () => {
  const knock = setup('s03');
  assert.ok(knock.scene.target && knock.scene.anchor);
  const first = knock.shot.contactEvents.find(({type}) => type === 'object-place')?.localFrame;
  assert.ok(first);
  for (const frame of [first,first+8,first+16]) {
    const {actors:[actor],blocks} = knock.at(frame);
    near(actor.hand,add(knock.scene.target.at,knock.scene.anchor),'knocking knuckles');
    const lampBase = blocks.find(({shape,color}) => shape === 'round' && color === '#383B50');
    assert.ok(lampBase);
    near(actor.otherHand,renderedGrip('lantern',lampBase),'other hand holds lantern');
    assert.ok(distance(actor.hand!,actor.otherHand!) > .25);
  }
  for (const [id,beat] of [['s13','grip'],['s18','release'],['s38','release']] as const) {
    const shot = setup(id);
    const {scene:{target,anchor}, at} = shot;
    assert.ok(anchor && target);
    const {actors} = at(shot[beat]);
    near(actors.find(({id}) => id === shot.shot.interaction?.actorId)?.hand,add(target.at,anchor),id);
  }
  const wick = setup('s18');
  const coil = ({blocks}: ReturnType<typeof wick.at>) => blocks.find(({color}) => color === '#EAD3A3')!;
  assert.ok(coil(wick.at(wick.release)));
  near(coil(wick.at(wick.end)).at,coil(wick.at(wick.release)).at,'wick remains on the barrel');
});

test('compass, key, ledger and north map stay distinct and in frame at 960 by 540', () => {
  for (const [id,grains] of [
    ['s02',['compass-face']], ['s14',['ledger-page']], ['s15',['ledger-page','compass-face']],
    ['s32',['key-face','compass-face']], ['s33',['key-face','compass-face']], ['s42',['route-map','north-compass-face']],
  ] as const) {
    const {at,grip,release} = setup(id);
    const stage = at(id === 's32' ? grip : release);
    const point = project(stage.camera,width,height);
    for (const grain of grains) {
      const tiles = stage.blocks.filter((block) => block.grain === grain);
      assert.equal(tiles.length,1,`${id} ${grain}`);
      const [x,y,depth] = point(tiles[0].at);
      assert.ok(x > 64 && x < width-64 && y > 42 && y < height-42 && depth < 1,`${id} ${grain}`);
    }
  }
  for (const id of ['s02','s15','s32','s33']) {
    const shot = setup(id);
    const {actors:[actor],blocks} = shot.at(id === 's32' ? shot.grip : shot.release);
    const compass = blocks.find(({grain}) => grain === 'compass-face');
    assert.ok(compass,id);
    near(id === 's32' ? actor.otherHand : actor.hand,renderedGrip('compass',compass),id);
    if (id === 's32') {
      const key = blocks.find(({grain}) => grain === 'key-face');
      assert.ok(key);
      near(actor.hand,renderedGrip('key',key),'key meets the lock hand');
      assert.ok(distance(actor.hand!,actor.otherHand!) > .25);
    }
  }
});

test('Anh Thu reveals the same planted character who then speaks in the close-up', () => {
  const reveal = setup('s34');
  assert.equal(reveal.at(0).actors[0].asset.id,'mysterious');
  assert.equal(reveal.at(0).actors[0].variant,undefined,'the mystery sprite uses its default robe and hood');
  const {actors:[revealed]} = reveal.at(reveal.end);
  const talk = setup('s35');
  const {actors:[speaker,listener],camera} = talk.at(talk.grip);
  assert.equal(revealed.id,'villager');
  assert.equal(speaker.asset.id,revealed.asset.id);
  near(speaker.at,revealed.at,'reveal to dialogue blocking');
  const point = project(camera,width,height);
  assert.ok(point(listener.at)[0]-point(speaker.at)[0] > 95,'TomHung clears the reveal silhouette');
  for (const id of ['s22','s29','s35','s36','s39','s43']) {
    const {at} = setup(id);
    const frames = Array.from({length:60},(_,i) => at(i+12).actors);
    assert.deepEqual(new Set(frames.map(([actor]) => actor.mouth)),new Set([0,1,2]),id);
    assert.ok(new Set(frames.map(([actor]) => actor.nod)).size >= 3,id);
    assert.ok(frames.every((actors) => actors.slice(1).every(({mouth}) => !mouth)),id);
  }
});

test('browser seeks reproduce decoded Episode 01 pixels with clean WebGL logs', {
  skip: process.env.EP01_WEBGL !== '1',
  timeout: 180_000,
}, () => {
  execFileSync(process.execPath,['tests/visual/render-ep01-audit.mjs'],
    {stdio:'inherit',windowsHide:true,timeout:170_000});
});
