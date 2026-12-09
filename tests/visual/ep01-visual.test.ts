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
const representative = ['s02','s03','s07','s10','s13','s19','s20','s21','s22','s28'];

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
  const state = item.grain === 'north-compass-face' ? 'north' : undefined;
  const reference = propBlocks(kind,0,state).find((block) => block.grain === item.grain && block.color === item.color);
  assert.ok(reference,kind);
  return add(item.at,pitchPoint(minus([grip.x,grip.y,grip.z],reference.at),item.pitch ?? 0));
}

test('all four chapters keep authored framing and hood cuts, with dark village windows through the storm', () => {
  const filmShots = film.chapters.flatMap((chapter) => chapter.scenes.flatMap((scene) =>
    scene.shots.map(({id,camera,lighting}) => ({id,camera,lighting}))));
  assert.equal(filmShots.length,29);
  assert.deepEqual(timeline.shots.map(({id,camera,lighting}) => ({id,camera,lighting})),filmShots);
  for (const [id,hood] of [['s04','up'],['s05','down'],['s14','down'],['s15','up'],['s19','up'],['s24','down']]) {
    const actor = setup(id).at(0).actors.find((item) => item.id === 'tomhung-v1');
    assert.equal(actor?.variant?.hood,hood,id);
  }
  for (const id of ['s02','s03','s04','s15']) {
    const { scene, shot, at } = setup(id);
    assert.equal(shot.background,'ancient-village',id);
    assert.equal(scene.windowState,'dark',id);
    assert.ok(scene.scenery.every(({glow}) => !glow),id);
    assert.ok(at(0).blocks.every(({glow,color}) => !glow || color !== '#F8B365' && color !== '#FFD186'),id);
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

test('planted soles stay fixed in every actor in all 29 shots', (context) => {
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
  assert.ok(plantedPairs > 4_000);
  context.diagnostic(`${plantedPairs} planted pairs, max drift ${maxDrift} world units`);
});

test('knocks, ledger, chest latch and lantern placement land at their visible contact beats', () => {
  const knock = setup('s03');
  assert.ok(knock.scene.target && knock.scene.anchor);
  const taps = knock.shot.audioCues?.cinematicSfx?.filter(({id}) => id === 'object-place').map(({frame}) => frame);
  assert.deepEqual(taps,[16,24,32]);
  for (const frame of taps!) {
    const {actors:[actor],blocks} = knock.at(frame);
    near(actor.hand,add(knock.scene.target.at,knock.scene.anchor),'knocking knuckles');
    const lampBase = blocks.find(({shape,color}) => shape === 'round' && color === '#383B50');
    assert.ok(lampBase);
    near(actor.otherHand,renderedGrip('lantern',lampBase),'other hand holds lantern');
    assert.ok(distance(actor.hand!,actor.otherHand!) > .25);
  }
  const threshold = setup('s04');
  assert.equal(threshold.at(threshold.release).actors[0].direction,'left','gatekeeper addresses TomHưng');
  for (const [id,beat] of [['s13','grip'],['s14','release'],['s26','release']] as const) {
    const shot = setup(id);
    const {scene:{target,anchor}, at} = shot;
    assert.ok(anchor && target);
    const {actors} = at(shot[beat]);
    near(actors.find(({id}) => id === shot.shot.interaction?.actorId)?.hand,add(target.at,anchor),id);
  }
  const chest = setup('s19');
  const {target,anchor} = chest.scene;
  assert.ok(target && anchor);
  const latch = chest.shot.audioCues?.cinematicSfx?.find(({id}) => id === 'gate-latch-metal')?.frame;
  assert.ok(latch);
  assert.ok(chest.at(latch-1).blocks.every(({grain}) => grain !== 'route-map'));
  const {actors:[actor],blocks} = chest.at(latch);
  near(actor.hand,add(target.at,anchor),'compass meets the lock');
  const compass = blocks.find(({grain}) => grain === 'compass-face');
  assert.ok(compass);
  near(actor.hand,renderedGrip('compass',compass),'lock compass grip');
  assert.ok(blocks.some(({grain}) => grain === 'route-map'));
});

test('compass, ledger and route map stay distinct and in frame at 960 by 540', () => {
  for (const [id,grains] of [
    ['s02',['compass-face']], ['s07',['ledger-page']], ['s13',['ledger-page']],
    ['s19',['route-map','compass-face']], ['s28',['route-map','north-compass-face']],
  ] as const) {
    const {at,release} = setup(id);
    const stage = at(release);
    const point = project(stage.camera,width,height);
    for (const grain of grains) {
      const tiles = stage.blocks.filter((block) => block.grain === grain);
      assert.equal(tiles.length,1,`${id} ${grain}`);
      const [x,y,depth] = point(tiles[0].at);
      assert.ok(x > 64 && x < width-64 && y > 42 && y < height-42 && Math.abs(depth) < 1,`${id} ${grain} at ${x},${y}`);
    }
  }
  for (const id of ['s02','s18']) {
    const shot = setup(id);
    const {actors:[actor],blocks} = shot.at(shot.grip);
    const compass = blocks.find(({grain}) => grain === 'compass-face');
    assert.ok(compass,id);
    near(actor.hand,renderedGrip('compass',compass),id);
  }
});

test('Anh Thu reveals the same planted character who then speaks in the close-up', () => {
  const reveal = setup('s20');
  assert.equal(reveal.at(0).actors[0].asset.id,'mysterious');
  assert.equal(reveal.at(0).actors[0].variant,undefined,'the mystery sprite uses its default robe and hood');
  const {actors:[revealed]} = reveal.at(reveal.end);
  const talk = setup('s21');
  const {actors:[speaker,listener],camera} = talk.at(talk.grip);
  assert.equal(revealed.asset.id,'villager');
  assert.equal(speaker.asset.id,revealed.asset.id);
  near(speaker.at,revealed.at,'reveal to dialogue blocking');
  const point = project(camera,width,height);
  assert.ok(Math.abs(point(listener.at)[0]-point(speaker.at)[0]) > 95,'TomHung clears the reveal silhouette');
});

test('V2 spoken movement keeps mouth and nod life on the on-screen speaker only', () => {
  for (const [id,action] of [
    ['s02','pick-up'], ['s04','open-door'], ['s05','turn'], ['s06','idle'], ['s08','walk'],
    ['s13','reach'], ['s14','place-object'], ['s21','talk'], ['s26','place-object'],
  ] as const) {
    const {at,end,shot} = setup(id);
    const frames = Array.from({length:end+1},(_,i) => at(i).actors);
    const speakers = frames.map((actors) => actors.find(({id}) => id === shot.character)!);
    assert.ok(speakers.every((actor) => actor.action === action),id);
    assert.deepEqual(new Set(speakers.map(({mouth}) => mouth)),new Set([0,1,2]),id);
    assert.ok(new Set(speakers.map(({nod}) => nod)).size >= 3,id);
    assert.ok(frames.every((actors) => actors.every((actor) => actor.id === shot.character || !actor.mouth)),id);
  }
  for (const id of ['s01','s07','s10','s20','s22','s24','s28']) {
    const {at,end} = setup(id);
    assert.ok(Array.from({length:end+1},(_,i) => at(i).actors).flat().every(({mouth}) => !mouth),id);
  }
});

test('browser seeks reproduce decoded Episode 01 pixels with clean WebGL logs', {
  skip: process.env.EP01_WEBGL !== '1',
  timeout: 180_000,
}, () => {
  execFileSync(process.execPath,['tests/visual/render-ep01-audit.mjs'],
    {stdio:'inherit',windowsHide:true,timeout:170_000});
});
