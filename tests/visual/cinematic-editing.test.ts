import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import film from '../../projects/tomhung-ep01-last-guest/film.json' with { type: 'json' };
import type { CameraMotif, VisualGrade } from '../../contracts/brief.schema.ts';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { CompiledShotSchema } from '../../contracts/timeline.schema.ts';
import { sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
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
