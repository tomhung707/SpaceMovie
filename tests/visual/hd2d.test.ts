import assert from 'node:assert/strict';
import { test } from 'node:test';
import audioJson from '../../assets/audio.registry.json' with { type: 'json' };
import visualJson from '../../assets/visual.registry.json' with { type: 'json' };
import { CameraPresetSchema, LightingPresetSchema, VfxPresetSchema } from '../../contracts/brief.schema.ts';
import { AudioRegistrySchema, VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { StylePackSchema } from '../../contracts/style.schema.ts';
import { CompiledTimelineSchema } from '../../contracts/timeline.schema.ts';
import type { Hd2dStageProps } from '../../contracts/visual.types.ts';
import { resolveProjectAssets } from '../../src/brief/asset-resolver.ts';
import { sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { actionTiming, spriteMotions } from '../../src/visual/hd2d/motion.ts';
import { cameraAt, lightingPresets, particlesAt } from '../../src/visual/hd2d/presets.ts';
import { compileVisualPreview, hd2dSampleBrief } from '../../src/visual/hd2d/preview.ts';
import { extractMotionContacts } from '../../src/visual/motions/contacts.ts';
import { getStylePack, listStylePacks } from '../../src/visual/styles/index.ts';

const visualRegistry = VisualRegistrySchema.parse(visualJson);
const audioRegistry = AudioRegistrySchema.parse(audioJson);
const stylePack = getStylePack('cinematic-pixel-v1');
const brief = hd2dSampleBrief();
const timeline = CompiledTimelineSchema.parse(compileVisualPreview(brief,visualRegistry,audioRegistry));
const base: Hd2dStageProps = {shot:timeline.shots[0],stylePack,visualRegistry,localFrame:45,fps:30,width:1920,height:1080,qualityProfile:'preview'};

test('cinematic style, sprite rig, assets and sample briefs resolve from the registry', () => {
  assert.deepEqual(listStylePacks('hd-2d'),[stylePack]);
  assert.ok(listStylePacks('all').includes(stylePack));
  const style = visualRegistry.styles.find(({id}) => id === stylePack.id);
  assert.ok(style);
  for (const key of ['version','source','license','dimension','renderer','preview','compatibleRigs'] as const) {
    assert.deepEqual(style[key],stylePack[key]);
  }
  const rig = 'hd2d-sprite-v1';
  const characters = visualRegistry.characters.filter(({rigId}) => rigId === rig);
  assert.deepEqual(characters.map(({id}) => id),['traveler','villager','gatekeeper','mysterious']);
  for (const {spriteSpec} of characters) {
    assert.deepEqual(spriteSpec,characters[0].spriteSpec);
    assert.deepEqual(spriteSpec?.animations,spriteMotions);
    assert.deepEqual(spriteSpec?.pivot,{x:.5,y:1});
    assert.deepEqual(spriteSpec?.directions,['left','right','front','back']);
  }
  assert.deepEqual(visualRegistry.backgrounds.filter(({surfaceType}) => surfaceType).map(({id,surfaceType}) => [id,surfaceType]),[
    ['ancient-village','dirt'],['forest','grass'],['inn','wood'],['ancient-ruins','stone'],
  ]);
  assert.deepEqual(visualRegistry.props.map(({id}) => id),[
    'lantern','table-chair','wooden-door','barrel','book','key','signpost','foliage-rock','chest','window',
  ]);
  for (const prop of visualRegistry.props) {
    assert.ok(prop.bounds && Object.keys(prop.interactionAnchors ?? {}).length);
    assert.ok(prop.compatibleRigs?.includes(rig));
    assert.equal(new URL(prop.preview,'https://example.invalid').searchParams.get('prop'),prop.id);
  }
  assert.deepEqual(visualRegistry.motions.filter(({compatibleRigs}) => compatibleRigs?.includes(rig)).map(({id}) => id).sort(),[...spriteMotions].sort());
  assert.equal(timeline.totalFrames,378);
  assert.equal(resolveProjectAssets(brief,visualRegistry,audioRegistry).okForProduction,true);
  assert.ok(timeline.shots[0].contactEvents.some(({type}) => type === 'footstep-grass'));
  assert.ok(timeline.shots[2].contactEvents.some(({type}) => type === 'wooden-door'));
});

test('contacts use the same action beats and gait as the sprites', () => {
  const input = {motion:'walk',durationFrames:96,fps:30,seed:7};
  for (const surface of ['dirt','wood','grass','stone',undefined]) {
    const contacts = extractMotionContacts({...input,surface});
    assert.deepEqual(contacts.map(({localFrame}) => localFrame),[15,45,75]);
    assert.ok(contacts.every(({type}) => type === (surface ? `footstep-${surface}` : 'footstep')));
  }
  const run = extractMotionContacts({...input,motion:'run',surface:'stone'});
  assert.deepEqual(run.slice(0,3).map(({localFrame}) => localFrame),[6,18,30]);
  const {grip,release} = actionTiming(96);
  for (const [action,type,frame] of [
    ['open-door','wooden-door',grip],['pick-up','object-pick',grip],
    ['place-object','object-place',release],['reach','cloth',grip],
  ] as const) {
    assert.deepEqual(extractMotionContacts({...input,motion:'idle',interaction:{targetPropId:'prop',action}})
      .map(({type,localFrame}) => [type,localFrame]),[[type,frame]]);
  }
  for (const motion of spriteMotions) {
    for (let durationFrames=1; durationFrames<10; durationFrames++) {
      assert.ok(extractMotionContacts({...input,motion,durationFrames}).every(({localFrame}) =>
        localFrame >= 0 && localFrame < durationFrames));
    }
  }
  for (let localFrame=16; localFrame<44; localFrame++) {
    const actor = sampleStageFrame({...base,localFrame}).actors[0];
    const next = sampleStageFrame({...base,localFrame:localFrame+1}).actors[0];
    assert.ok(Math.abs(actor.at[0]-actor.step-(next.at[0]-next.step)) < 1e-10);
  }
  const walkingBack = {...base.shot,characters:[{...base.shot.characters![0],facing:'back' as const}]};
  const first = sampleStageFrame({...base,shot:walkingBack,localFrame:0}).actors[0].at;
  const later = sampleStageFrame({...base,shot:walkingBack,localFrame:60}).actors[0].at;
  assert.equal(first[0],later[0]);
  assert.ok(later[2]<first[2]);
});

test('interaction positions resolve by instance and follow the hinge or carried grip', () => {
  const door = timeline.shots[2];
  const doorTime = actionTiming(door.localDurationFrames);
  const doorAt = (localFrame: number) => sampleStageFrame({...base,shot:door,localFrame});
  const closed = doorAt(doorTime.grip);
  const open = doorAt(doorTime.release);
  assert.deepEqual(closed.actors[0].hand?.map((n) => Number(n.toFixed(5))),[1.13,1.31,.28]);
  assert.ok(open.actors[0].hand![2] < -.8);
  assert.ok(doorAt(95).actors[0].at[2] < open.actors[0].at[2]);

  const pick = timeline.shots[3];
  const pickTime = actionTiming(pick.localDurationFrames);
  const contact = sampleStageFrame({...base,shot:pick,localFrame:pickTime.grip});
  assert.deepEqual(contact.actors[0].hand?.map((n) => Number(n.toFixed(5))),[.61,.88,.12]);
  const later = sampleStageFrame({...base,shot:pick,localFrame:pickTime.release});
  assert.notDeepEqual(later.actors[0].hand,contact.actors[0].hand);
  assert.notDeepEqual(later.blocks,contact.blocks);
  const missing = sampleStageFrame({...base,shot:{...pick,interaction:{...pick.interaction!,anchor:'missing'}}});
  assert.equal(missing.actors[0].hand,undefined);

  const place = {...pick,motion:'place-object',characters:[{
    id:pick.character,motion:'place-object',expression:'neutral',variant:{prop:'book'},
  }],interaction:{actorId:pick.character,targetPropId:'chest',anchor:'surface',action:'place-object'}};
  const finish = sampleStageFrame({...base,shot:place,localFrame:pickTime.end});
  const released = sampleStageFrame({...base,shot:place,localFrame:pickTime.release});
  const bookParts = (frame: typeof finish) => frame.blocks.filter(({color}) => color === '#903F52');
  assert.equal(bookParts(finish).length,1);
  assert.deepEqual(bookParts(finish),bookParts(released));
  assert.notDeepEqual(released.actors[0].hand,finish.actors[0].hand);
});

test('frame seek order, renderer choice and quality are deterministic', () => {
  const first = sampleStageFrame(base);
  const later = sampleStageFrame({...base,localFrame:70});
  assert.notDeepEqual(later.actors,first.actors);
  assert.notDeepEqual(later.particles,first.particles);
  assert.deepEqual(sampleStageFrame(base),first);
  const fallback = StylePackSchema.parse({...stylePack,renderer:'hd2d-25d'});
  assert.deepEqual(sampleStageFrame({...base,stylePack:fallback}),first);
  assert.notDeepEqual(sampleStageFrame({...base,shot:{...base.shot,seed:987}}).particles,first.particles);
  assert.ok(sampleStageFrame({...base,qualityProfile:'final'}).particles.length > first.particles.length);
  assert.equal(first.camera.aspect,16/9);
  assert.equal(sampleStageFrame({...base,width:1080,height:1920}).camera.aspect,9/16);
});

test('lighting, atmosphere and camera grammar cover the frozen presets', () => {
  assert.deepEqual(Object.keys(lightingPresets).sort(),[...LightingPresetSchema.options].sort());
  const particles = particlesAt(VfxPresetSchema.options,45,30,42,24,[0,0,0]);
  assert.deepEqual([...new Set(particles.map(({kind}) => kind))],VfxPresetSchema.options);
  assert.deepEqual(particlesAt(VfxPresetSchema.options,45,30,42,24,[0,0,0]),particles);
  const cameras = CameraPresetSchema.options.map((preset) => cameraAt(preset,.4,[1,0,1],[2,.8,0],16/9,38,24));
  assert.equal(new Set(cameras.map((camera) => JSON.stringify(camera))).size,12);
  assert.equal(cameras[CameraPresetSchema.options.indexOf('static')].orthographic,true);
});
