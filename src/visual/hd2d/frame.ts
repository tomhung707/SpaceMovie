import type { ShotCharacterPlacement, ShotPropPlacement } from '../../../contracts/brief.schema.ts';
import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';
import { add, block, move, noise, rotate, type Block } from './blocks.ts';
import { actionTiming, gaitTiming, mix, range, resolveAction, smooth } from './motion.ts';
import { cameraAt, lightingPresets, particlesAt } from './presets.ts';
import { makeScenery, propBlocks } from './scenery.ts';
import type { Actor, Direction, Light, StageFrame, Vec3 } from './scene-types.ts';
import { cinematicPixelV1 } from '../styles/cinematic-pixel-v1/style.ts';

export const hd2dOptions = (stylePack: Hd2dStageProps['stylePack']) =>
  stylePack.hd2d ?? cinematicPixelV1.hd2d!;
const vec = ({x,y,z}: { x: number; y: number; z: number }): Vec3 => [x,y,z];
const blend = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0],b[0],t), mix(a[1],b[1],t), mix(a[2],b[2],t),
];
const subtract = (a: Vec3,b: Vec3): Vec3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const facing: Direction[] = ['front','right','back','left'];
const heading: Record<Direction,Vec3> = {front:[0,0,1],right:[1,0,0],back:[0,0,-1],left:[-1,0,0]};
type PropAsset = Hd2dStageProps['visualRegistry']['props'][number];
type Prop = { key: string; at: Vec3; asset: PropAsset; state?: string };

export function prepareScene({ shot, visualRegistry }: Pick<Hd2dStageProps,'shot'|'visualRegistry'>) {
  const background = visualRegistry.backgrounds.find(({id}) => id === shot.background);
  const fallbackActor = visualRegistry.characters.find(({spriteSpec}) => spriteSpec) ?? visualRegistry.characters[0];
  const sceneAt = (name: string, fallback: Vec3) => {
    const anchor = background?.anchors?.[name];
    return anchor ? vec(anchor) : fallback;
  };
  const actorAt = sceneAt('actor',[-.85,0,.65]);
  const propAt = sceneAt('prop',[1,0,.35]);
  const placements: ShotCharacterPlacement[] = [...(shot.characters ?? [])];
  if (!placements.some(({id}) => id === shot.character)) {
    placements.unshift({ id: shot.character, motion: shot.motion, expression: shot.expression });
  }
  const characters = placements.map((placement,i) => ({
    placement,
    asset: visualRegistry.characters.find(({id,spriteSpec}) => id === placement.id && spriteSpec) ?? fallbackActor,
    start: placement.position ? vec(placement.position) : add(actorAt,[i*1.52,0,-i*.82]),
  }));

  const props: Prop[] = (shot.props ?? []).flatMap((placement: ShotPropPlacement,i) => {
    const asset = visualRegistry.props.find(({id}) => id === placement.id);
    return asset ? [{ key: placement.instanceId ?? `${placement.id}-${i}`, asset, state: placement.state,
      at: placement.position ? vec(placement.position) : add(propAt,[i*1.45,0,-i*.24]) }] : [];
  });
  const action = shot.interaction;
  const target = action && (props.find(({key}) => key === action.targetPropId) ?? props.find(({asset}) => asset.id === action.targetPropId));
  const anchor = action && target?.asset.interactionAnchors?.[action.anchor];
  const kind = background?.supportedDimensions.includes('hd-2d') ? background.kind : 'ancient-village';
  const scenery = makeScenery(kind,shot.seed);
  const entry = kind === 'inn' && props.find(({asset}) => asset.kind === 'wooden-door');
  if (entry) {
    const partition = [
      block(-1.47,1.4,-.13,1.3,2.8,.21,'#644550','wood'),
      block(1.47,1.4,-.13,1.3,2.8,.21,'#644550','wood'),
      block(0,2.87,-.1,4.3,.24,.34,'#765042','wood'),
      block(0,.023,-.8,1.42,.028,1.8,'#895254','wood'),
      ...[-2.08,2.08].map((x) => block(x,1.42,-.035,.15,2.84,.31,'#3D3542','wood')),
    ];
    scenery.push(...move(partition,entry.at));
  }
  return { scenery, characters, props, target, anchor: anchor && vec(anchor),
    route: Math.max(1, Math.abs(sceneAt('exit',[4,0,.65])[0]-sceneAt('entry',[-4,0,.65])[0])) };
}

function doorPoint(anchor: Vec3, hinge: Vec3, angle: number) {
  return add(hinge,rotate(subtract(anchor,hinge),angle));
}

export function sampleStageFrame(props: Hd2dStageProps, scene = prepareScene(props)): StageFrame {
  const { shot, localFrame, fps, stylePack, width, height, qualityProfile } = props;
  const config = hd2dOptions(stylePack);
  const profile = qualityProfile === 'final' ? config.finalProfile : config.previewProfile;
  const elapsed = localFrame/fps;
  const timings = actionTiming(shot.localDurationFrames);
  const t = localFrame/Math.max(1,timings.end);
  const baseLighting = lightingPresets[shot.lighting ?? 'daylight'];
  const stormTime = elapsed / 4.7;
  const flashStart = .22+noise(shot.seed,Math.floor(stormTime),9)*.62;
  const flashTime = stormTime-Math.floor(stormTime)-flashStart;
  const flash = shot.lighting === 'storm' && flashTime >= 0
    ? Math.max(0,1-flashTime*56)+Math.max(0,1-Math.abs(flashTime-.032)*92)*.35 : 0;
  const lighting = flash ? {...baseLighting,fill:baseLighting.fill+flash*.9,strength:baseLighting.strength+flash*3.1}
    : baseLighting;
  const vfx = shot.vfx ?? [];
  const [target, anchor] = [scene.target, scene.anchor];
  const targetActor = scene.characters.find(({placement}) => placement.id === shot.interaction?.actorId);
  const active = targetActor && target && anchor;
  const interaction = active ? resolveAction(targetActor.placement.motion,shot.interaction?.action) : '';
  const doorInitial = target?.state === 'open' ? 1.37 : 0;
  const doorAngle = interaction === 'open-door'
    ? mix(doorInitial,1.37,range(localFrame,timings.grip,timings.release)) : doorInitial;
  const targetOffset = target && anchor && interaction === 'open-door' && target.asset.kind === 'wooden-door'
    ? doorPoint(anchor, vec(target.asset.interactionAnchors?.hinge ?? {x:-.65,y:0,z:0}), doorAngle)
    : anchor;
  const focus = target && targetOffset ? add(target.at,targetOffset) : undefined;
  const initialFocus = target && anchor ? add(target.at,anchor) : undefined;
  const blocks: Block[] = [];
  const lights: Light[] = [];

  function placeProp(asset: PropAsset, at: Vec3, angle = 0, salt = 0) {
    blocks.push(...move(propBlocks(asset.kind,angle),at));
    if (asset.emitsLight) {
      const flicker = 1 + Math.sin(elapsed*11+noise(shot.seed,salt)*6.28)*.08 + Math.sin(elapsed*23)*.035;
      lights.push({ at:add(at,vec(asset.interactionAnchors?.light ?? {x:0,y:.45,z:0})),
        color:'#FFBA6A',power:9.5*flicker,radius:4.2 });
    }
  }

  const actors = scene.characters.map(({ placement, asset, start },i): Actor => {
    const engages = placement.id === shot.interaction?.actorId && !!focus && !!initialFocus;
    const action = engages ? interaction : placement.motion;
    const walking = action === 'walk' || action === 'run' || (action === 'carry' && !engages);
    const gait = gaitTiming(action,shot.localDurationFrames,fps);
    let direction = placement.facing ?? (walking ? 'right' : 'front');
    const strideCount = timings.end/gait.interval;
    const stride = walking ? Math.min(action === 'run' ? .88 : .65, scene.route/Math.max(1,strideCount)) : 0;
    const cycle = (localFrame-gait.first)/gait.interval;
    const progress = cycle-Math.floor(cycle);
    const foot = Math.floor(cycle)%2 === 0 ? 1 : -1;
    const step = (progress-.5)*stride*foot;
    const lift = walking ? Math.sin(progress*Math.PI)*Math.sign(foot) : 0;
    const travel = localFrame/gait.interval*stride;
    let at = add(start,[heading[direction][0]*travel,0,heading[direction][2]*travel]);
    let bend = action === 'sit' ? range(localFrame,0,timings.grip) : 0;
    let gesture = 0;
    let shoulder: Vec3 | undefined;
    let hand: Vec3 | undefined;

    const pulse = range(localFrame,timings.approach,timings.grip) * (1-range(localFrame,timings.release,timings.end));
    if (action === 'turn') direction = facing[(facing.indexOf(direction)+Math.floor(t*2.99))%4];
    if (action === 'look-around') direction = facing[(facing.indexOf(direction)+(t<.25 ? 0 : t<.56 ? 1 : t<.82 ? 3 : 0))%4];
    if (action === 'shock') {
      at = add(at,[-.18*pulse,.16*pulse,0]);
      gesture = pulse;
    }
    if (['reach','pick-up','open-door','place-object','carry'].includes(action)) gesture = pulse;

    if (engages && focus && initialFocus) {
      const actorSide = start[0] <= initialFocus[0] ? -1 : 1;
      direction = actorSide < 0 ? 'right' : 'left';
      const sitting = action === 'sit';
      const stance = sitting ? initialFocus : add(initialFocus,[actorSide*.66,0,.29]);
      const stanceFloor: Vec3 = [stance[0],sitting ? 0 : start[1],stance[2]];
      const approach = range(localFrame,0,timings.approach);
      at = blend(start,stanceFloor,approach);
      if (sitting) {
        at = add(at,[0,Math.max(0,stance[1]-.27)*bend,0]);
        direction = 'front';
      } else {
        bend = Math.max(0,1.04-focus[1])*.61*pulse;
        shoulder = add(at,[-actorSide*.23,1.09-bend*.67,.13]);
        const resting = add(shoulder,[-actorSide*.14,-.41,.02]);
        const carried = add(at,[-actorSide*.51,.83,.21]);
        const reach = range(localFrame,timings.approach,timings.grip);
        if (action === 'pick-up' || action === 'carry') {
          hand = localFrame < timings.grip ? blend(resting,focus,reach)
            : blend(focus,carried,range(localFrame,timings.grip,timings.release));
        } else if (action === 'place-object') {
          hand = localFrame <= timings.release ? blend(carried,focus,reach) : blend(focus,resting,1-pulse);
        } else {
          hand = blend(resting,focus,pulse);
        }
        if (action === 'open-door') {
          at = add(at,[.48*range(localFrame,timings.release,timings.end),0,-.83*range(localFrame,timings.release,timings.end)]);
          shoulder = add(at,[-actorSide*.23,1.09-bend*.67,.13]);
        }
      }
    }
    const blink = ((localFrame + Math.floor(noise(shot.seed,i)*95))%Math.round(fps*3.8))/fps;
    const actor: Actor = { id:placement.id, asset, at, direction, action, step, lift, bend, gesture,
      expression:blink < .095 ? 'blink' : placement.expression, variant:placement.variant, hand, shoulder };
    const variantProp = props.visualRegistry.props.find(({id,carryable}) => carryable && id === placement.variant?.prop);
    if (variantProp && !(engages && target?.asset.id === variantProp.id)) {
      const grip = variantProp.interactionAnchors?.grip;
      const defaultHand = add(at,[direction === 'left' ? -.51 : .51,.82,.16]);
      const released = engages && action === 'place-object' && localFrame >= timings.release && focus;
      const held = hand ?? defaultHand;
      const objectAt = released ? focus : grip ? subtract(held,vec(grip)) : held;
      placeProp(variantProp,objectAt,0,i);
    }
    return actor;
  });

  const actor = actors.find(({id}) => id === shot.interaction?.actorId) ?? actors[0];
  for (const prop of scene.props) {
    let at = prop.at;
    if (prop === target && anchor && actor.hand && actor.id === shot.interaction?.actorId && prop.asset.carryable) {
      const attached = (interaction === 'pick-up' || interaction === 'carry') && localFrame >= timings.grip
        || interaction === 'place-object' && localFrame <= timings.release;
      if (attached) at = subtract(actor.hand,anchor);
    }
    const angle = prop === target && active ? doorAngle : prop.state === 'open' ? 1.37 : 0;
    placeProp(prop.asset,at,angle);
  }

  if (lighting.practical && lights.length === 0) {
    lights.push({ at:add(actor.at,[1.25,1.3,.8]),color:lighting.practical,
      power:(shot.lighting === 'candlelight' ? 8.5 : 5.2)*(1+Math.sin(elapsed*9+noise(shot.seed,0)*5)*.065),radius:5 });
  }
  if (vfx.includes('fire')) {
    lights.push({at:[-2,.54,-.9],color:'#FF8B46',power:5+Math.sin(elapsed*14)*.6,radius:3.3});
  }
  const swaying = vfx.includes('wind') ? [
    ...[-3.2,-2.65,2.9,3.4,-4.3,4.2].map((x,i) => ({
      ...block(x+Math.sin(elapsed*3+i)*.13,.33,1.65-i*.24,.16,.49,.15,'#718963'),
      yaw:Math.sin(elapsed*2.7+i)*.42,
    })),
  ] : [];

  const initialCenter = scene.characters[actors.indexOf(actor)]?.start ?? actor.at;
  const cameraActor = shot.camera === 'wide' || shot.camera === 'static'
    ? initialCenter : actor.at;
  const camera = cameraAt(shot.camera,t,cameraActor,focus,width/height,config.cameraFovDeg,config.cameraPitchDeg);
  const fog = config.fogDensity*(vfx.includes('fog') ? .135 : vfx.includes('rain') ? .09 : .057);
  return {
    scenery:scene.scenery, blocks:[...blocks,...swaying], actors, lights, lighting, camera, fog,
    particles:particlesAt(vfx,localFrame,fps,shot.seed,profile.fogParticles,lights[0]?.at ?? [-2,.35,-.9]),
  };
}
