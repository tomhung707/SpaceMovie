import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import film from '../../projects/tomhung-ep01-last-guest/film.json' with { type: 'json' };
import timeline from '../../projects/tomhung-ep01-last-guest/timeline.json' with { type: 'json' };
import type { CameraMotif, VisualGrade } from '../../contracts/brief.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema } from '../../contracts/timeline.schema.ts';
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import type { Block } from '../../src/visual/hd2d/blocks.ts';
import { project } from '../../src/visual/hd2d/projection.ts';
import type { Camera, Vec3 } from '../../src/visual/hd2d/scene-types.ts';
import { cinematicPixelV1 as stylePack } from '../../src/visual/styles/cinematic-pixel-v1/style.ts';

const width = 960;
const height = 540;
const visualRegistry = VisualRegistrySchema.parse(visualJson);
const shot = CompiledShotSchema.parse({
  id:'motifs', index:0, localDurationFrames:90, globalStartFrame:0, globalEndFrame:90,
  transitionIn:{type:'cut',overlapFrames:0}, seed:71, character:'tomhung-v1',
  background:'inn', lighting:'night', camera:'medium', motion:'talk', expression:'worried',
  characters:[
    {id:'tomhung-v1',motion:'talk',expression:'worried',position:{x:-.7,y:0,z:.7},facing:'right'},
    {id:'gatekeeper',motion:'idle',expression:'worried',position:{x:.95,y:0,z:.35},facing:'left'},
  ],
  props:[{id:'compass',position:{x:.4,y:.92,z:.56}}],
  captions:[], contactEvents:[],
});

const at = (localFrame: number, editing?: typeof shot.editing) =>
  sampleStageFrame({ shot:{...shot,editing}, localFrame, stylePack, visualRegistry, width, height,
    fps:30, qualityProfile:'preview' });
const cameraFor = (cameraMotif: CameraMotif, frame = 40) => at(frame,{cameraMotif}).camera;
const separation = (a: Vec3,b: Vec3) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const cameraDistance = ({eye,target}: Camera) => separation(eye,target);

function episodeShot(id: string) {
  return CompiledShotSchema.parse(timeline.shots.find((item) => item.id === id));
}

const boxMin = (item: Block, axis: number) => item.at[axis]-item.size[axis]/2;
const boxMax = (item: Block, axis: number) => item.at[axis]+item.size[axis]/2;

test('s04 extends the V2 porch facade and foundation past the original doorway set', () => {
  const threshold = episodeShot('s04');
  const scene = prepareScene({ shot:threshold, visualRegistry });
  const legacy = prepareScene({ shot:{...threshold, sceneId:'sc1b-locked-porch', editing:undefined}, visualRegistry });
  assert.deepEqual(scene.scenery.slice(0,legacy.scenery.length),legacy.scenery);
  const extension = scene.scenery.slice(legacy.scenery.length);
  for (const material of ['timber','stone-brick']) {
    assert.ok(extension.some((item) => item.grain === material && boxMin(item,0) <= 3.91 && boxMax(item,0) >= 6.79));
  }
  assert.ok(extension.some(({at,grain}) => grain === 'fir' && at[2] >= -1.8 && at[2] <= .4));
  assert.deepEqual(scene.characters,legacy.characters);
  assert.deepEqual(scene.props,legacy.props);
  assert.deepEqual(scene.target?.at,[1.15,0,.1]);
});

test('s14 embeds the window in four wall panels and preserves the sightline to the guest', () => {
  const glimpse = episodeShot('s14');
  const scene = prepareScene({ shot:glimpse, visualRegistry });
  const legacy = prepareScene({ shot:{...glimpse,editing:undefined}, visualRegistry });
  assert.deepEqual(scene.characters,legacy.characters);
  assert.deepEqual(scene.props,legacy.props);
  assert.deepEqual(scene.anchor,legacy.anchor);
  assert.deepEqual(scene.innWindow?.at,[1.25,1.2,-.6]);
  assert.deepEqual(scene.scenery.slice(0,legacy.scenery.length),legacy.scenery);
  const wall = scene.scenery.slice(legacy.scenery.length).filter(({shape,at}) => !shape && Math.abs(at[2]+.6) < .2);
  assert.ok(wall.some((item) => boxMax(item,0) <= .54 && boxMax(item,1) >= 2.65),'left jamb');
  assert.ok(wall.some((item) => boxMin(item,0) >= 1.96 && boxMax(item,1) >= 2.65),'right jamb');
  assert.ok(wall.some((item) => boxMin(item,0) < 1.25 && boxMax(item,0) > 1.25 &&
    Math.abs(boxMin(item,1)) < 1e-9 && Math.abs(boxMax(item,1)-1.36) < 1e-9),'wainscot reaches sill and floor');
  assert.ok(wall.some((item) => boxMin(item,0) < 1.25 && boxMax(item,0) > 1.25 && boxMin(item,1) >= 2.65),'header');

  const input = { localFrame:17, stylePack, visualRegistry, width, height, fps:30, qualityProfile:'preview' as const };
  const frame = sampleStageFrame({ ...input, shot:glimpse },scene);
  assert.ok(frame.blocks.some(({at,grain}) => grain === 'wood' && separation(at,[1.25,2.65,-.507]) < 1e-9),
    'upper window rail stays at the authored anchor');
  const guest = frame.actors.find(({id}) => id === 'mysterious');
  assert.ok(guest);
  const hood: Vec3 = [guest.at[0],guest.at[1]+1.7,guest.at[2]];
  const {eye} = frame.camera;
  const pointAtDepth = (z: number) => {
    const t = (z-eye[2])/(hood[2]-eye[2]);
    return [eye[0]+(hood[0]-eye[0])*t,eye[1]+(hood[1]-eye[1])*t];
  };
  for (const item of [...wall,...frame.blocks.filter(({at,shape}) => !shape && Math.abs(at[2]+.6) < .2)]) {
    const [x,y] = pointAtDepth(item.at[2]);
    assert.ok(x < boxMin(item,0) || x > boxMax(item,0) || y < boxMin(item,1) || y > boxMax(item,1));
  }
  assert.ok(!frame.blocks.some(({grain}) => grain === 'glass'));
  assert.ok(sampleStageFrame({ ...input, shot:{...glimpse,editing:undefined} },legacy).blocks.some(({grain}) => grain === 'glass'));
});

test('reverse, shoulder, reaction and insert motifs give four distinct projections on the same stage', () => {
  const reverse = cameraFor('reverse-shot');
  const ots = cameraFor('ots');
  const reaction = cameraFor('reaction');
  const insert = cameraFor('clue-insert');
  const cameras = [reverse,ots,reaction,insert];
  const speaker: Vec3 = [-.7,1.3,.7];
  const listener: Vec3 = [.95,1.3,.35];
  for (const [i,camera] of cameras.entries()) {
    const [x,y] = project(camera,width,height)(speaker);
    for (const other of cameras.slice(i+1)) {
      const [otherX,otherY] = project(other,width,height)(speaker);
      assert.ok(separation(camera.eye,other.eye) > .5);
      assert.ok(Math.hypot(x-otherX,y-otherY) > 10);
    }
  }
  assert.ok(reverse.eye[0] > reverse.target[0] && ots.eye[0] < ots.target[0]);
  assert.ok(Math.abs(project(reverse,width,height)(speaker)[0]-width/2) <
    Math.abs(project(reverse,width,height)(listener)[0]-width/2));
  assert.ok(Math.abs(project(reaction,width,height)(listener)[0]-width/2) < 18);
  assert.ok(cameraDistance(cameraFor('reaction',89)) < cameraDistance(cameraFor('reaction',0)));
  assert.ok(cameraDistance(cameraFor('reveal-closeup',89)) < cameraDistance(cameraFor('reveal-closeup',0)));
  const [x,y] = project(insert,width,height)([.4,1.08,.602]);
  assert.ok(Math.abs(x-width/2) < 18 && Math.abs(y-height/2) < 18);
});

test('match cuts and flashbacks hold lens distance and horizontal eye-line across seeks', () => {
  for (const motif of ['match-cut','flashback'] as const) {
    assert.deepEqual(cameraFor(motif,89),cameraFor(motif,0));
  }
});

test('authored talk survives a carry interaction without moving planted feet', () => {
  const carrying = CompiledShotSchema.parse({
    ...shot, editing:{cameraMotif:'reverse-shot'},
    interaction:{actorId:'tomhung-v1',targetPropId:'compass',anchor:'grip',action:'carry'},
  });
  const frames = Array.from({length:shot.localDurationFrames},(_,localFrame) =>
    sampleStageFrame({shot:carrying,localFrame,stylePack,visualRegistry,width,height,fps:30,qualityProfile:'preview'}).actors[0]);
  assert.ok(frames.every(({action}) => action === 'carry'));
  assert.deepEqual(new Set(frames.map(({mouth}) => mouth)),new Set([0,1,2]));
  assert.ok(new Set(frames.map(({nod}) => nod)).size >= 3);
  for (const [i,actor] of frames.slice(1).entries()) for (const [j,foot] of actor.feet.entries()) {
    const before = frames[i].feet[j];
    if (!foot.raised && !before.raised) assert.ok(separation(foot.at,before.at) < 1e-9);
  }
});

test('explicit grades reach the Atmosphere overlay, and omitted grades remain absent', async () => {
  const atmosphere = new URL('../../src/visual/hd2d/Atmosphere.tsx',import.meta.url);
  // Node runs these tests directly, so transpile the one JSX module under test.
  const hooks = registerHooks({ load(url,context,nextLoad) {
    if (url !== atmosphere.href) return nextLoad(url,context);
    const { outputText } = ts.transpileModule(readFileSync(atmosphere,'utf8'),{
      compilerOptions:{module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.React},
    });
    return { format:'module', shortCircuit:true, source:outputText };
  } });
  try {
    const { Atmosphere } = await import('../../src/visual/hd2d/Atmosphere.tsx');
    const render = (frame: ReturnType<typeof at>) => renderToStaticMarkup(createElement(Atmosphere,{
      frame, width, height, pixelScale:.5, bloom:0, tilt:0, vignette:.2,
    }));
    const omitted = at(40);
    assert.ok(!Object.hasOwn(omitted,'visualGrade'));
    assert.doesNotMatch(render(omitted),/data-visual-grade/);
    assert.equal(render(at(40,{visualGrade:'normal'})),render(omitted));
    for (const [grade,filter] of [
      ['flashback-sepia',/backdrop-filter:sepia/],
      ['flashback-cool',/backdrop-filter:grayscale/],
      ['tension-vignette',/backdrop-filter:contrast/],
    ] as const satisfies ReadonlyArray<readonly [VisualGrade,RegExp]>) {
      const frame = at(40,{visualGrade:grade});
      assert.equal(frame.visualGrade,grade);
      const {visualGrade,...rest} = frame;
      assert.deepEqual(rest,omitted);
      const markup = render(frame);
      assert.ok(markup.includes(`data-visual-grade="${grade}"`));
      assert.match(markup,filter);
    }
  } finally {
    hooks.deregister();
  }
});

test('Episode 01 V2 never repeats camera, background and motion for three consecutive shots', () => {
  const shots = film.chapters.flatMap(({scenes}) => scenes.flatMap(({shots}) =>
    shots.map(({id,camera,background,motion}) => ({id,camera,background,motion}))));
  assert.equal(shots.length,29);
  const signature = ({camera,background,motion}: (typeof shots)[number]) => JSON.stringify([camera,background,motion]);
  for (let i=2; i<shots.length; i++) {
    const [a,b,c] = shots.slice(i-2,i+1).map(signature);
    assert.ok(a !== b || b !== c,`${shots[i-2].id} to ${shots[i].id}`);
  }
});
