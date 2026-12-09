import type { ShotCharacterPlacement, ShotPropPlacement } from '../../../contracts/brief.schema.ts';
import type { Hd2dStageProps } from '../../../contracts/visual.types.ts';
import { add, block, move, noise, pitchPoint, rotate, shaped, type Block } from './blocks.ts';
import { cinematicContactOffset, clueStaging, flatCompassPitch, idleSpeaker, openChestKeyGrip, stageClueProps,
  type PropAsset, type StageProp } from './episode-clues.ts';
import { actionAnticipation, actionTiming, approachFeet, gaitTiming, mix, range, resolveAction, sampleGait, turnDirection } from './motion.ts';
import { cameraAt, lightingPresets, particlesAt } from './presets.ts';
import { innWindowWall, makeScenery, propBlocks, windowBlocks } from './scenery.ts';
import type { Actor, Direction, Light, StageFrame, Vec3 } from './scene-types.ts';
import { tomhungExpressions, tomhungId } from './tomhung.ts';
import { cinematicPixelV1 } from '../styles/cinematic-pixel-v1/style.ts';

export const hd2dOptions = (stylePack: Hd2dStageProps['stylePack']) =>
  stylePack.hd2d ?? cinematicPixelV1.hd2d!;
const vec = ({x,y,z}: { x: number; y: number; z: number }): Vec3 => [x,y,z];
const blend = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0],b[0],t), mix(a[1],b[1],t), mix(a[2],b[2],t),
];
const subtract = (a: Vec3,b: Vec3): Vec3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const heading: Record<Direction,Vec3> = {
  front:[0,0,1],
  right:[1,0,0],
  back:[0,0,-1],
  left:[-1,0,0],
  'three-quarter-left':[-0.707107,0,0.707107],
  'three-quarter-right':[0.707107,0,0.707107],
};
export function prepareScene({ shot, visualRegistry }: Pick<Hd2dStageProps,'shot'|'visualRegistry'>) {
  const cues = clueStaging(shot);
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
    start: add(placement.position ? vec(placement.position) : add(actorAt,[i*1.52,0,-i*.82]),
      (cues.hoodReveal || cues.revealConversation) && placement.id === tomhungId ? [1.40,0,.23] : [0,0,0]),
  }));

  const props: StageProp[] = (shot.props ?? []).flatMap((placement: ShotPropPlacement,i) => {
    const asset = visualRegistry.props.find(({id}) => id === placement.id);
    return asset ? [{ key: placement.instanceId ?? `${placement.id}-${i}`, asset, state: placement.state,
      at: placement.position ? vec(placement.position) : add(propAt,[i*1.45,0,-i*.24]) }] : [];
  });
  stageClueProps(props,cues,Boolean(shot.editing));
  const action = shot.interaction;
  const target = action && (props.find(({key}) => key === action.targetPropId) ?? props.find(({asset}) => asset.id === action.targetPropId));
  const contact = action && target?.asset.interactionAnchors?.[action.anchor];
  const anchor: Vec3 | undefined = contact ? (cues.compassOnLedger && target?.asset.kind === 'compass'
    ? pitchPoint(vec(contact),flatCompassPitch)
    : cues.chestSolve && target?.asset.kind === 'chest' ? openChestKeyGrip : vec(contact))
    : shot.editing && target && action ? cinematicContactOffset(target.asset.kind,action.anchor) : undefined;
  const kind = background?.supportedDimensions.includes('hd-2d') ? background.kind : 'ancient-village';
  const curfew = kind === 'ancient-village' && (shot.lighting === 'night' || shot.lighting === 'moonlight' || shot.lighting === 'storm');
  const payoff = shot.entryState?.includes('reawakening') || shot.entryState?.includes('warm_lantern') ||
    props.some(({asset,state}) => asset.kind === 'window' && state === 'lit');
  const windowState = curfew && !payoff ? 'dark' : kind === 'inn' ? 'misty' : 'lit';
  const {parts:scenery,lights:setLights} = makeScenery(kind,shot.seed,windowState);
  const porch = shot.sceneId === 'sc1a-hook-porch' || shot.sceneId === 'sc1b-locked-porch' || cues.porchExit
    || Boolean(shot.editing && (cues.anomaly || cues.knock || cues.threshold));
  const porchDoor = porch && kind === 'ancient-village' && props.find(({asset}) => asset.kind === 'wooden-door');
  if (porchDoor) {
    scenery.push(...move([
      ...[-1.75,1.75].flatMap((x) => [
        block(x,1.54,-.21,2.05,3.08,.27,'#594550','wood'),
        block(x,.22,-.02,2.05,.44,.32,'#616379','stone-brick'),
      ]),
      block(0,2.92,-.16,5.55,.42,.54,'#533848','timber'),
      block(0,3.22,-.42,5.8,.21,1.1,'#3D475A','roof-slate'),
      block(0,.036,.28,1.75,.066,.85,'#63566E','wood'),
    ],porchDoor.at));
    if (shot.editing) {
      scenery.push(...move([
        block(4.2,1.54,-.25,2.9,3.08,.27,'#594550','timber'),
        block(4.2,.22,-.055,2.9,.44,.34,'#616379','stone-brick'),
        block(4.2,2.92,-.19,2.9,.42,.54,'#533848','timber'),
        block(4.25,3.22,-.44,3.1,.21,1.1,'#3D475A','roof-slate'),
        ...[2.79,4.21,5.57].map((x) => block(x,1.54,-.085,.15,3.08,.19,'#493544','wood')),
        {...block(4.91,1.91,-.10,1.45,.14,.15,'#493544','wood'),roll:-.76},
        ...[[5.9,-1.85,3.9],[6.8,-1.24,4.65],[6.75,-.58,4.95],[7.10,-.22,4.35],[7.7,.26,3.6]].map(([x,z,h]) =>
          shaped('plane',x,h/2,z,h*.72,h,1,'#3D5264','fir')),
      ],porchDoor.at));
    }
  }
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
  const innWindow = shot.editing && kind === 'inn' ? props.find(({asset}) => asset.kind === 'window') : undefined;
  if (innWindow) scenery.push(...innWindowWall(innWindow.at));
  return { scenery, setLights, windowState, innWindow, characters, props, target, anchor, cues, kind,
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
  const { target, anchor, cues } = scene;
  const motif = shot.editing?.cameraMotif;
  const visualGrade = shot.editing?.visualGrade;
  const targetActor = scene.characters.find(({placement}) => placement.id === shot.interaction?.actorId);
  const active = targetActor && target && anchor;
  const interaction = active ? resolveAction(targetActor.placement.motion,shot.interaction?.action) : '';
  const doorInitial = target?.state === 'open' && !cues.threshold ? 1.37 : 0;
  const doorAngle = interaction === 'open-door'
    ? mix(doorInitial,1.37,range(localFrame,timings.grip,timings.release)) : doorInitial;
  const targetOffset = target && anchor && interaction === 'open-door' && target.asset.kind === 'wooden-door'
    ? doorPoint(anchor, vec(target.asset.interactionAnchors?.hinge ?? {x:-.65,y:0,z:0}), doorAngle)
    : anchor;
  const focus = target && targetOffset ? add(target.at,targetOffset) : undefined;
  const initialFocus = target && anchor ? add(target.at,anchor) : undefined;
  const authoredKnocks = cues.knock && shot.editing
    ? shot.audioCues?.cinematicSfx?.filter(({id}) => id === 'object-place').map(({frame}) => frame)
    : undefined;
  const knockAt = authoredKnocks?.[0] ?? (cues.knock
    ? shot.contactEvents.find(({type}) => type === 'object-place')?.localFrame : undefined);
  const wick = (cues.carryWick || cues.placeWick) && props.visualRegistry.props.find(({id}) => id === 'lamp-wick');
  const book = scene.props.find(({asset}) => asset.kind === 'book');
  const chest = scene.props.find(({asset}) => asset.kind === 'chest');
  const compass = scene.props.find(({asset}) => asset.kind === 'compass');
  const latchFrame = shot.audioCues?.cinematicSfx?.find(({id}) => id === 'gate-latch-metal')?.frame ?? timings.grip;
  const revealedAsset = cues.hoodDrop && t >= .56
    ? props.visualRegistry.characters.find(({id}) => id === 'villager') : undefined;
  const coveringHood = cues.hoodReveal && t < .28
    ? props.visualRegistry.characters.find(({id}) => id === 'mysterious') : undefined;
  const compassPitch = cues.compassOnLedger
    ? flatCompassPitch*range(localFrame,timings.approach,timings.grip) : cues.routeMap ? flatCompassPitch : 0;
  const blocks: Block[] = [];
  let compassAt: Vec3 | undefined;
  const lights: Light[] = scene.setLights.map((light,i) => ({
    ...light,power:light.power*(1+Math.sin(elapsed*9+noise(shot.seed,i)*6.28)*.035),
  }));
  const porchDoor = cues.anomaly && scene.props.find(({asset}) => asset.kind === 'wooden-door');
  if (porchDoor) {
    const crack = add(porchDoor.at,[-.647,.85,.113]);
    blocks.push({...block(...crack,.014,1.33,.005,'#CE8E4E'),unlit:true});
    lights.push({at:add(crack,[0,0,.055]),color:'#F8B572',power:1.3,radius:1.45});
  }

  function placeProp(asset: PropAsset, at: Vec3, angle = 0, salt = 0, state?: string, pitch = 0) {
    const effective = asset.kind === 'window'
      ? scene.windowState === 'dark' ? 'dark' : state ?? scene.windowState : state;
    const parts = effective === 'misty' && at === scene.innWindow?.at
      ? windowBlocks(effective,true) : propBlocks(asset.kind,angle,effective);
    if (asset.kind === 'compass' && cues.anomaly) {
      const swing = Math.sin(elapsed*17)*.075;
      const roll = Math.sin(elapsed*17)*.45;
      parts.push({...shaped('plane',swing*.24,.264,.044,.025,.044,1,'#F9D88D',undefined,roll),unlit:true});
      parts.push({...shaped('plane',swing*.43,.283,.045,.042,.014,1,'#9C4C35',undefined,roll),unlit:true});
    }
    blocks.push(...move(pitch ? parts.map((part) => ({...part,at:pitchPoint(part.at,pitch),pitch})) : parts,at));
    if (asset.kind === 'compass' && !compassAt) compassAt = at;
    if (asset.kind === 'window' && effective === 'lit') {
      lights.push({ at:add(at,[0,.82,.62]),color:'#FFD08C',power:5.2,radius:3.6 });
    }
    if (asset.emitsLight && effective !== 'dark' && effective !== 'unlit') {
      const flicker = 1 + Math.sin(elapsed*11+noise(shot.seed,salt)*6.28)*.08 + Math.sin(elapsed*23)*.035;
      lights.push({ at:add(at,vec(asset.interactionAnchors?.light ?? {x:0,y:.45,z:0})),
        color:'#FFBA6A',power:(cues.ledger ? 4.4 : 7.6)*flicker,radius:4.2 });
    }
  }

  const actors = scene.characters.map(({ placement, asset, start },i): Actor => {
    const engages = placement.id === shot.interaction?.actorId && !!focus && !!initialFocus;
    const action = engages ? interaction : placement.motion;
    const speaking = idleSpeaker(shot,action,placement.id) || Boolean(shot.editing && placement.motion === 'talk');
    const isTomhung = asset.id === tomhungId;
    const walking = action === 'walk' || action === 'run' || (action === 'carry' && !engages);
    const mapCarrier = cues.stashMap && placement.id === shot.character && book;
    const gait = gaitTiming(action,shot.localDurationFrames,fps);
    let direction = placement.facing ?? (walking ? 'right' : 'front');
    const strideCount = timings.end/gait.interval;
    const route = mapCarrier ? Math.min(scene.route,.62) : scene.route;
    const stride = walking ? Math.min(action === 'run' ? .88 : .65, route/Math.max(1,strideCount)) : 0;
    const cycle = (localFrame-gait.first)/gait.interval;
    const movement = heading[direction];
    const feetPose = sampleGait(cycle,stride,action === 'run' ? .26 : .17);
    const travel = localFrame/gait.interval*stride;
    let at = add(start,[heading[direction][0]*travel,0,heading[direction][2]*travel]);
    const anticipation = ['reach','pick-up','open-door','shock'].includes(action)
      ? actionAnticipation(localFrame,shot.localDurationFrames) : 0;
    let bend = action === 'sit' ? range(localFrame,0,timings.grip) : .31*anticipation;
    let gesture = 0;
    let hand: Vec3 | undefined;
    let plantedFeet: Actor['feet'] | undefined;

    const pulse = range(localFrame,timings.approach,timings.grip) * (1-range(localFrame,timings.release,timings.end));
    if (action === 'turn' && shot.editing && speaking && isTomhung) {
      if (t >= .22 && direction === 'right') direction = 'three-quarter-right';
      if (t >= .22 && direction === 'left') direction = 'three-quarter-left';
    } else if (action === 'turn' || action === 'look-around') {
      direction = turnDirection(direction,action,t,isTomhung);
    }
    if (action === 'shock') {
      at = add(at,[-.18*pulse,.16*pulse,0]);
      gesture = pulse;
    }
    if (['reach','pick-up','open-door','place-object','carry'].includes(action)) gesture = pulse;

    if (engages && focus && initialFocus) {
      const actorSide = start[0] <= initialFocus[0] ? -1 : 1;
      direction = actorSide < 0 ? 'right' : 'left';
      const sitting = action === 'sit';
      const stanceDepth = target?.asset.kind === 'book' ? .64 : target?.asset.kind === 'key' ? .45 : .29;
      const stance = cues.compassOnLedger && book && target?.asset.kind === 'compass'
        ? add(book.at,[-.31,0,.57]) : sitting ? initialFocus : add(initialFocus,[actorSide*.66,0,stanceDepth]);
      const stanceFloor: Vec3 = [stance[0],sitting ? 0 : start[1],stance[2]];
      const approach = range(localFrame,0,knockAt === undefined ? timings.approach : Math.max(1,knockAt-7));
      at = blend(start,stanceFloor,approach);
      plantedFeet = approachFeet(start,stanceFloor,approach);
      if (sitting) {
        at = add(at,[0,Math.max(0,stance[1]-.27)*bend,0]);
        direction = 'front';
      } else {
        bend += Math.max(0,1.15-focus[1])*.68*pulse;
        const shoulder = add(at,[-actorSide*.23,1.09-bend*.67,.13]);
        const resting = add(shoulder,[-actorSide*.14,-.41,.02]);
        const carried = add(at,[-actorSide*.51,target?.asset.kind === 'compass' ? 1.32 : 1.00,.21]);
        const reach = range(localFrame,timings.approach,timings.grip);
        if (knockAt !== undefined) {
          const span = Math.max(2,Math.round(fps*.27));
          const taps = authoredKnocks?.length ? authoredKnocks : [knockAt,knockAt+span,knockAt+2*span];
          const tap = Math.max(...taps.map((beat) => 1-range(Math.abs(localFrame-beat),0,Math.max(1,span/2))));
          const last = taps[taps.length-1];
          const raised = range(localFrame,knockAt-span,knockAt)*(1-range(localFrame,last,last+span));
          hand = blend(resting,focus,raised*(.78+.22*tap));
        } else if (cues.chestCompass && compass?.asset.interactionAnchors?.grip) {
          const compassGrip = add(compass.at,vec(compass.asset.interactionAnchors.grip));
          const press = range(localFrame,Math.max(0,latchFrame-Math.ceil(fps*.55)),latchFrame);
          hand = blend(blend(compassGrip,focus,press),carried,range(localFrame,latchFrame,timings.release));
        } else if (action === 'pick-up' || action === 'carry') {
          hand = localFrame < timings.grip ? blend(resting,focus,reach)
            : blend(focus,carried,range(localFrame,timings.grip,timings.release));
        } else if (action === 'place-object') {
          const retract = cues.compassOnLedger || cues.placeWick
            ? range(localFrame,timings.release,Math.min(timings.end,timings.release+Math.ceil(fps*.65))) : 1-pulse;
          hand = localFrame <= timings.release ? blend(carried,focus,reach)
            : blend(focus,resting,retract);
        } else {
          hand = blend(resting,focus,pulse);
        }
        if (action === 'open-door') {
          if (localFrame > timings.release) {
            const crossed = range(localFrame,timings.release,timings.end);
            const threshold = add(stanceFloor,[.48,0,-.83]);
            plantedFeet = approachFeet(stanceFloor,threshold,crossed);
            at = blend(stanceFloor,threshold,crossed);
            hand = blend(focus,add(at,[-actorSide*.37,.68,.15]),crossed);
          }
        }
      }
    }
    if (cues.threshold && engages && localFrame >= timings.grip) direction = placement.facing ?? direction;
    const blink = ((localFrame + Math.floor(noise(shot.seed,i)*95))%Math.round(fps*3.8))/fps;
    const breath = Math.sin(elapsed*Math.PI*1.27+noise(shot.seed,i,6)*6.28);
    const envelope = Math.sin(elapsed*2.2+noise(shot.seed,i,11)*6.28);
    const vocalFrame = shot.captions.length
      ? shot.captions.some(({startFrame,endFrame}) => localFrame >= startFrame && localFrame < endFrame)
      : shot.editing
        ? elapsed >= (shot.editing.leadInMs ?? 250)/1000 && localFrame < timings.end-fps*(shot.editing.tailOutMs ?? 300)/1000
        : elapsed >= .25 && localFrame < timings.end-fps*.3;
    const syllable = .63*Math.sin(elapsed*22)+.37*Math.sin(elapsed*39+envelope);
    const mouth = speaking && vocalFrame && syllable > -.17 ? syllable > .37 ? 2 : 1 : 0;
    const revealNod = cues.hoodReveal && placement.id === 'villager' ? 4*(1-range(Math.abs(t-.28),0,.15))
      : cues.hoodDrop && placement.id === shot.character ? 5*(1-range(Math.abs(t-.56),0,.19)) : 0;
    const lagFrame = Math.max(0,localFrame-2-(i%2));
    const lagged = walking ? Math.sin((lagFrame-gait.first)*Math.PI/gait.interval)
      : range(lagFrame,timings.approach,timings.grip)*(1-range(lagFrame,timings.release,timings.end));
    const cloth = .62*lagged+.18*Math.sin(lagFrame/fps*4.5+noise(shot.seed,i,4)*6.28);
    const feet = plantedFeet ?? [0,1].map((j) => {
      const offset = feetPose.step*(j ? 1 : -1);
      const side = (j ? 1 : -1)*(walking || engages ? .067 : .13);
      const across: Vec3 = Math.abs(movement[0]) > .98
        ? [side,0,side*.55] : [side*movement[2],0,-side*movement[0]];
      const raised = (j === feetPose.swinging && feetPose.raised > 1e-9) || (action === 'shock' && pulse > 0);
      return {at:add(at,[movement[0]*offset+across[0],raised && action !== 'shock' ? feetPose.raised : 0,movement[2]*offset+across[2]]),raised};
    });
    const expression = blink < .095 && !(isTomhung && tomhungExpressions.some((name) => name === placement.expression))
      ? 'blink' : placement.expression;
    const appearance = placement.id === 'villager' ? coveringHood ?? asset
      : placement.id === shot.character ? revealedAsset || asset : asset;
    const actor: Actor = { id:placement.id, asset:appearance, at, direction, action, step:feetPose.step, lift:feetPose.lift,
      bend,gesture,breath,cloth,feet,expression,
      variant:appearance === asset ? placement.variant : undefined,hand };
    if (speaking || revealNod) {
      actor.nod = Math.round((speaking && (!shot.editing || vocalFrame) ? envelope*1.7 : 0)+revealNod);
    }
    if (speaking) actor.mouth = mouth;
    if (isTomhung && cues.routeMap && book) actor.hand = add(book.at,[-.39,.014,-.02]);
    const variantProp = cues.carryWick && placement.id === 'mysterious' && wick ? wick
      : props.visualRegistry.props.find(({id,carryable}) => carryable && id === placement.variant?.prop);
    if (variantProp && !(engages && target?.asset.id === variantProp.id)
      && !(cues.chestCompass && variantProp === compass?.asset)) {
      const grip = variantProp.interactionAnchors?.grip;
      const side = direction === 'left' || (isTomhung && direction === 'three-quarter-left') ? -1 : 1;
      const defaultHand = add(at,[side*.51,1.00-bend*.22+(speaking ? breath*.023 : 0),.17]);
      if (isTomhung && cues.chestSolve && compass && grip && variantProp.id === compass.asset.id) {
        actor.otherHand = add(at,[.43,1.36,.20]);
      } else if (!(cues.routeMap && compass?.asset.id === variantProp.id)) {
        if (isTomhung && (cues.knock || cues.porchExit) && hand) {
          actor.otherHand = add(at,[-side*.35,.89+breath*.021,.16]);
        }
        const held = mapCarrier && variantProp === mapCarrier.asset && grip
          ? blend(defaultHand,add(mapCarrier.at,vec(grip)),range(localFrame,timings.grip,timings.release)
            *(1-range(localFrame,timings.release,timings.end)))
          : actor.otherHand ?? hand ?? defaultHand;
        if (!hand) actor.hand = held;
        const released = engages && action === 'place-object' && localFrame >= timings.release && focus;
        const objectAt = released ? focus : grip ? subtract(held,vec(grip)) : held;
        if (!mapCarrier || variantProp !== mapCarrier.asset || localFrame < timings.release) {
          placeProp(variantProp,objectAt,0,i,mapCarrier && variantProp === mapCarrier.asset ? mapCarrier.state : undefined);
        }
      }
    }
    return actor;
  });

  const actor = actors.find(({id}) => id === shot.interaction?.actorId) ?? actors[0];
  if (wick && cues.placeWick && focus && actor.hand) {
    placeProp(wick,localFrame <= timings.release ? actor.hand : focus);
  }
  if (cues.chestConfirm && chest && !scene.props.some(({asset}) => asset.kind === 'key')) {
    const key = props.visualRegistry.props.find(({id}) => id === 'key');
    if (key?.interactionAnchors?.grip) {
      placeProp(key,add(chest.at,subtract(openChestKeyGrip,vec(key.interactionAnchors.grip))),0,0,'at-lock');
    }
  }
  for (const prop of scene.props) {
    if (shot.editing && cues.knock && prop.asset.kind === 'lantern' && actor.otherHand) continue;
    if (cues.chestCompass && prop === book && localFrame < latchFrame) continue;
    if (cues.stashMap && prop === book && localFrame < timings.release) continue;
    let at = prop.at;
    if (cues.chestCompass && prop === compass && actor.hand && prop.asset.interactionAnchors?.grip) {
      at = subtract(actor.hand,vec(prop.asset.interactionAnchors.grip));
    }
    if (cues.chestSolve && actor.hand && prop.asset.kind === 'key' && localFrame >= timings.grip) {
      const grip = prop.asset.interactionAnchors?.grip;
      if (grip) at = subtract(actor.hand,vec(grip));
    }
    if (cues.chestSolve && prop === compass && actor.otherHand) {
      const grip = prop.asset.interactionAnchors?.grip;
      if (grip) at = subtract(actor.otherHand,vec(grip));
    }
    if (prop === target && anchor && actor.hand && actor.id === shot.interaction?.actorId && prop.asset.carryable) {
      const attached = (interaction === 'pick-up' || interaction === 'carry') && localFrame >= timings.grip
        || interaction === 'place-object' && localFrame <= timings.release
        || Boolean(shot.editing && interaction === 'reach' && prop.asset.id === 'compass');
      if (attached) {
        const grip = cues.compassOnLedger && prop.asset.kind === 'compass' ? prop.asset.interactionAnchors?.grip : undefined;
        at = subtract(actor.hand,grip ? pitchPoint(vec(grip),compassPitch) : anchor);
      }
    }
    const angle = prop === target && active ? doorAngle : prop.state === 'open' ? 1.37 : 0;
    const state = cues.chestSolve && prop.asset.kind === 'key' ? 'at-lock'
      : cues.chestCompass && prop === chest && localFrame < latchFrame ? 'closed' : prop.state;
    placeProp(prop.asset,at,angle,0,state,prop.asset.kind === 'compass' ? compassPitch : 0);
    if (prop.asset.kind === 'compass' && (prop === target || !target && prop === scene.props[0])) compassAt = at;
  }

  if (vfx.includes('fire') && scene.setLights.length === 0) {
    lights.push({at:[-2,.54,-.9],color:'#FF8B46',power:5+Math.sin(elapsed*14)*.6,radius:3.3});
  }
  const swaying = scene.kind !== 'inn' && vfx.includes('wind') ? [
    ...[-3.2,-2.65,2.9,3.4,-4.3,4.2].map((x,i) => ({
      ...block(x+Math.sin(elapsed*3+i)*.13,.33,1.65-i*.24,.16,.49,.15,'#718963'),
      yaw:Math.sin(elapsed*2.7+i)*.42,
    })),
  ] : [];

  const initialCenter = scene.characters[actors.indexOf(actor)]?.start ?? actor.at;
  const cameraActor = shot.camera === 'wide' || shot.camera === 'static'
    ? initialCenter : actor.at;
  const insertProp = target?.asset.kind === 'key'
    ? scene.props.find(({asset}) => asset.kind === 'chest') ?? target
    : target ?? scene.props.find(({asset}) => ['signpost','book','chest','key','lantern','wooden-door','lamp-wick'].includes(asset.kind));
  const insertHeights: Record<string,number> = {signpost:1.43,book:.12,chest:.52,key:.09,lantern:.47,'wooden-door':1.36,'lamp-wick':.03};
  const insertFocus = insertProp && add(insertProp.at,[0,insertHeights[insertProp.asset.kind] ?? .86,.08]);
  const compassDetail = target ? target.asset.kind === 'compass' : scene.props[0]?.asset.kind === 'compass' || !insertProp;
  const compassFocus = compassAt && compassDetail ? add(compassAt,[0,.16,.06]) : undefined;
  const deskFocus = shot.camera === 'insert' && (cues.ledger || cues.routeMap) && book
    ? add(book.at,[cues.compassOnLedger || shot.editing && cues.ledger && !target ? .29 : .07,.115,.02]) : undefined;
  const puzzleFocus = shot.camera === 'insert' && (cues.chestSolve || cues.chestConfirm) && chest
    ? add(chest.at,[-.17,.58,.13]) : undefined;
  const cameraFocus = shot.camera === 'insert' ? deskFocus || puzzleFocus || compassFocus || insertFocus || focus : compassFocus ?? focus;
  const extraPitch = deskFocus ? 19 : puzzleFocus ? 7 : 0;
  let camera: StageFrame['camera'];
  if (motif && motif !== 'establish') {
    const main = actors.find(({id}) => id === shot.character) ?? actor;
    const counterpart = actors.find((other) => other !== main);
    const fromListener = motif === 'reaction' && main.mouth !== undefined;
    const fromShoulder = motif === 'ots' && interaction !== 'open-door' && actor === main;
    const subject = (fromListener || fromShoulder) && counterpart ? counterpart : main;
    const other = subject === main ? counterpart : main;
    const subjectPlacement = scene.characters[actors.indexOf(subject)];
    const subjectAt = motif === 'ots' && subject.action === 'run' ? subjectPlacement.start : subject.at;
    const chestDetail = cues.chestCompass && chest ? add(chest.at,[-.06,.57,.15]) : undefined;
    const detail = deskFocus ?? chestDetail ?? puzzleFocus ?? compassFocus ?? insertFocus ?? focus;
    const detailPitch = deskFocus ? 18 : chestDetail ? 7 : cues.knock ? -14 : 0;
    const facing = subjectPlacement.placement.facing ?? subject.direction;
    camera = cameraAt(shot.camera,t,cameraActor,cameraFocus,width/height,config.cameraFovDeg,
      config.cameraPitchDeg+(motif === 'clue-insert' ? detailPitch : 0),{
        motif, subject:subjectAt, partner:other?.at, facingX:heading[facing][0], detail,
      });
    if (motif === 'clue-insert' && compassFocus && !deskFocus && !chestDetail) {
      camera.eye = blend(camera.target,camera.eye,.72);
    }
  } else {
    camera = cameraAt(shot.camera,t,cameraActor,cameraFocus,width/height,config.cameraFovDeg,config.cameraPitchDeg+extraPitch);
    if (cues.routeMap && deskFocus) camera.eye = blend(camera.target,camera.eye,.79);
    if (compassFocus && shot.camera === 'insert' && !deskFocus && !puzzleFocus) camera.eye = blend(camera.target,camera.eye,.54);
    if (compassFocus && shot.camera === 'close-up') {
      const offset: Vec3 = [0,(compassFocus[1]-camera.target[1])*.45,0];
      camera.target = add(camera.target,offset);
      camera.eye = blend(camera.target,add(camera.eye,offset),.76);
    }
  }
  const fog = config.fogDensity*(vfx.includes('fog') ? .102 : vfx.includes('rain') ? .075 : .059);
  return {
    scenery:scene.scenery, blocks:[...blocks,...swaying], actors, lights, lighting, camera, fog,
    particles:particlesAt(vfx,localFrame,fps,shot.seed,profile.fogParticles,lights[0]?.at ?? [-2,.35,-.9]),
    ...(visualGrade ? {visualGrade} : {}),
  };
}
