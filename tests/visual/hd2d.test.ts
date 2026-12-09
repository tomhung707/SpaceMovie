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
import { prepareScene, sampleStageFrame } from '../../src/visual/hd2d/frame.ts';
import { actionAnticipation, actionTiming, spriteMotions } from '../../src/visual/hd2d/motion.ts';
import { cameraAt, lightingPresets, particlesAt } from '../../src/visual/hd2d/presets.ts';
import { billboardYaw, project, spriteLayout, spriteMapping } from '../../src/visual/hd2d/projection.ts';
import { propBlocks } from '../../src/visual/hd2d/scenery.ts';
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
  const characters = visualRegistry.characters.filter(({rigId,version}) => rigId === rig && version === '2.0.0');
  assert.deepEqual(characters.map(({id}) => id),['traveler','villager','gatekeeper','mysterious']);
  for (const {spriteSpec,version,source} of characters) {
    assert.equal(version,'2.0.0');
    assert.equal(source,'original-phase5');
    assert.equal(spriteSpec?.frameWidth,64);
    assert.equal(spriteSpec?.frameHeight,96);
    assert.deepEqual(spriteSpec,characters[0].spriteSpec);
    assert.deepEqual(spriteSpec?.animations,spriteMotions);
    assert.deepEqual(spriteSpec?.pivot,{x:.5,y:1});
    assert.deepEqual(spriteSpec?.directions,['left','right','front','back']);
  }
  assert.deepEqual(visualRegistry.backgrounds.filter(({surfaceType}) => surfaceType).map(({id,surfaceType}) => [id,surfaceType]),[
    ['ancient-village','dirt'],['forest','grass'],['inn','wood'],['ancient-ruins','stone'],
  ]);
  const cinematicProps = visualRegistry.props.filter(({ compatibleRigs }) => compatibleRigs?.includes(rig));
  assert.deepEqual(cinematicProps.map(({ id }) => id),[
    'lantern','compass','table-chair','wooden-door','barrel','lamp-wick','book','key','signpost','foliage-rock','chest','window',
  ]);
  for (const prop of cinematicProps) {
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

test('village curfew is shared by scenery and placed windows, including both payoff states', () => {
  const window = {id:'window',position:{x:0,y:1,z:-1}};
  const evaluate = (changes: Partial<typeof base.shot>) => sampleStageFrame({...base,shot:{
    ...base.shot,background:'ancient-village',lighting:'night',props:[window],...changes,
  }});
  for (const lighting of ['night','moonlight'] as const) {
    const dark = evaluate({lighting});
    const panes = [...dark.scenery,...dark.blocks].filter(({color}) => color === '#465478');
    assert.equal(panes.length,6);
    assert.ok(panes.every(({glow}) => glow === false));
    assert.ok(dark.blocks.some(({color}) => color === '#393C58'));
    assert.equal(dark.lights.length,0);
    for (const changes of [{entryState:'village_reawakening'},{entryState:'warm_lantern_village'},
      {props:[{...window,state:'lit'}]}]) {
      const lit = evaluate({lighting,...changes});
      const amber = [...lit.scenery,...lit.blocks].filter(({color}) => color === '#F8B365');
      assert.equal(amber.length,6);
      assert.ok(amber.every(({glow}) => glow === true));
      assert.equal(lit.lights.length,4);
    }
  }
});

test('planted soles keep their world contact across every gait, facing, and door crossing', () => {
  const assertPlanted = (shot: typeof base.shot) => {
    const prepared = prepareScene({...base,shot});
    let previous: ReturnType<typeof sampleStageFrame>['actors'][number]['feet'] | undefined;
    let checked = 0;
    for (let localFrame=0;localFrame<shot.localDurationFrames;localFrame++) {
      const {feet} = sampleStageFrame({...base,shot,localFrame},prepared).actors[0];
      for (const [i,foot] of feet.entries()) {
        const prior = previous?.[i];
        if (!prior || foot.raised || prior.raised) continue;
        assert.ok(Math.hypot(...foot.at.map((n,a) => n-prior.at[a])) < 1e-10);
        checked++;
      }
      previous = feet;
    }
    assert.ok(checked > 30);
  };
  for (const motion of ['walk','run','carry']) for (const facing of ['left','right','front','back'] as const) {
    assertPlanted({...base.shot,motion,characters:[{...base.shot.characters![0],motion,facing}]});
  }
  const {approach,grip} = actionTiming(timeline.shots[2].localDurationFrames);
  assertPlanted(timeline.shots[2]);
  assert.equal(actionAnticipation(approach,96),1);
  assert.equal(actionAnticipation(grip,96),0);
});

test('insert surfaces, world-projected hand anchors, and ground mist preserve readability', () => {
  assert.ok(propBlocks('signpost',0,'curfew-warning').some(({shape,grain}) => shape === 'plane' && grain === 'warning'));
  assert.ok(propBlocks('book',0,'open').some(({shape,grain}) => shape === 'tile' && grain === 'parchment'));
  assert.ok(propBlocks('chest',0,'open').some(({grain}) => grain === 'rug'));
  assert.ok(propBlocks('key').some(({grain}) => grain === 'key-face'));
  for (const id of ['signpost','lantern','wooden-door','table-chair','book','key']) {
    const state = sampleStageFrame({...base,localFrame:actionTiming(base.shot.localDurationFrames).grip,shot:{
      ...base.shot,camera:'insert',props:[{id,instanceId:'hero-prop',position:{x:.42,y:0,z:.15}}],
      interaction:{actorId:base.shot.character,targetPropId:'hero-prop',action:'reach',anchor:'grip'},
    }});
    const actor = state.actors[0], target = actor.hand!;
    const anchor = visualRegistry.props.find((asset) => asset.id === id)!.interactionAnchors!.grip;
    const anchorWorld = [.42+anchor.x,anchor.y,.15+anchor.z];
    assert.ok(Math.hypot(...target.map((n,i) => n-anchorWorld[i])) < 1e-10);
    const yaw = billboardYaw(state.camera), layout = spriteLayout(actor);
    const [x,y] = spriteMapping(actor,state.camera,yaw).point(target);
    const side = (x/64-.5)*layout.width;
    const onPlane: [number,number,number] = [
      layout.at[0]+Math.cos(yaw)*side,layout.at[1]+(1-y/96)*layout.height,layout.at[2]-Math.sin(yaw)*side,
    ];
    const projectPoint = project(state.camera,base.width,base.height);
    const expected = projectPoint(target), actual = projectPoint(onPlane);
    assert.ok(Math.hypot(actual[0]-expected[0],actual[1]-expected[1]) < 1e-8);
  }
  for (const particle of particlesAt(['fog'],44,30,42,100,[0,0,0])) {
    assert.ok(particle.at[1] < .45);
    assert.ok(particle.opacity >= .06 && particle.opacity <= .10);
    assert.equal(particle.color,'#263852');
  }
  for (const [preset,expected] of [['wide',21],['medium',13],['close-up',10],['insert',28],['ots',11]] as const) {
    const {eye,target} = cameraAt(preset,.4,[1,0,1],[2,.8,0],16/9,38,24);
    assert.ok(Math.abs(Math.atan2(eye[1]-target[1],Math.hypot(eye[0]-target[0],eye[2]-target[2]))*180/Math.PI-expected) < 1e-8);
  }
});
