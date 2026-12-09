import { BriefSchema, type Brief, type BriefShot } from '../../../contracts/brief.schema.ts';
import type { AudioRegistry, VisualRegistry } from '../../../contracts/registry.schema.ts';
import { buildStoryboard } from '../../compiler/storyboard-builder.ts';
import { compileTimeline } from '../../compiler/timeline-compiler.ts';
import { extractMotionContacts } from '../motions/contacts.ts';
import { cinematicPixelV1 } from '../styles/cinematic-pixel-v1/style.ts';

import { tomhungId } from './tomhung.ts';

export const hd2dSampleShots = BriefSchema.shape.shots.parse([
  {
    id:'forest-fog-walk', silent:true, durationFrames:96, background:'forest', character:'traveler',
    motion:'walk', expression:'focused', camera:'tracking', lighting:'moonlight', vfx:['fog','fireflies','wind'],
    characters:[{id:'traveler',motion:'walk',expression:'focused',position:{x:-2.2,y:0,z:.8}}],
    props:[{id:'signpost',position:{x:2.8,y:0,z:-1.4}},{id:'foliage-rock',position:{x:-2.8,y:0,z:-.3}}],
  },
  {
    id:'night-village-lantern-walk', silent:true, durationFrames:96, background:'ancient-village',
    character:'traveler', motion:'walk', expression:'worried', camera:'medium', lighting:'lantern',
    vfx:['fireflies','smoke'], characters:[{id:'traveler',motion:'walk',expression:'worried',
      position:{x:-1.55,y:0,z:.72},variant:{prop:'lantern'}},{id:'villager',motion:'idle',expression:'neutral',
      position:{x:2.15,y:0,z:-1.9}}], props:[{id:'barrel',position:{x:-2.4,y:0,z:-1.2}}],
  },
  {
    id:'open-door-into-inn', silent:true, durationFrames:96, background:'inn', character:'gatekeeper',
    motion:'open-door', expression:'focused', camera:'medium', lighting:'candlelight', vfx:['dust'],
    characters:[{id:'gatekeeper',motion:'open-door',expression:'focused',position:{x:-1.85,y:0,z:.72}}],
    props:[{id:'wooden-door',instanceId:'inn-entry',position:{x:.64,y:0,z:.1}},
      {id:'lantern',position:{x:1.86,y:0,z:.22}}],
    interaction:{actorId:'gatekeeper',targetPropId:'inn-entry',anchor:'grip',action:'open-door'},
  },
  {
    id:'close-up-prop-interaction', silent:true, durationFrames:90, background:'ancient-ruins', character:'mysterious',
    motion:'pick-up', expression:'focused', camera:'insert', lighting:'sunset', vfx:['dust'],
    characters:[{id:'mysterious',motion:'pick-up',expression:'focused',position:{x:-1.2,y:0,z:.6}}],
    props:[{id:'chest',position:{x:.61,y:0,z:0}},
      {id:'key',instanceId:'ruin-key',position:{x:.61,y:.79,z:.12}}],
    interaction:{actorId:'mysterious',targetPropId:'ruin-key',anchor:'grip',action:'pick-up'},
  },
]);

export const tomhungPortrait = BriefSchema.shape.shots.element.parse({
  id:'tomhung-portrait', silent:true, durationFrames:90, background:'inn',
  character:tomhungId, motion:'idle', expression:'neutral', camera:'close-up', lighting:'candlelight',
  characters:[{id:tomhungId,motion:'idle',expression:'neutral',facing:'front',position:{x:-.75,y:0,z:.65}}],
});

export function hd2dSampleBrief(shots: BriefShot[] = hd2dSampleShots): Brief {
  return BriefSchema.parse({
    schemaVersion:'2.0',id:'hd2d-canary',title:'The Last Lantern',width:1920,height:1080,
    fps:30,seed:42,style:cinematicPixelV1.id,timingSource:'synthetic',captionMode:'cinematic',
    showProgressBar:false,showTitleBanner:false,qualityProfile:'preview',
    caption:{...cinematicPixelV1.captionDefaults,maxLines:2,safeZone:'landscape-16x9'},shots,
  });
}

export function compileVisualPreview(brief: Brief, visualRegistry: VisualRegistry, audioRegistry: AudioRegistry) {
  const storyboard = buildStoryboard(brief);
  const sfx = new Set(audioRegistry.sfx.map(({id}) => id));
  const markers = new Map<number, ReturnType<typeof extractMotionContacts>>();
  const timeline = compileTimeline(storyboard,{
    visualRegistry,audioRegistry,
    contactExtractor:(input) => {
      const contacts = extractMotionContacts(input);
      markers.set(input.seed,contacts.filter(({type}) => !sfx.has(type)));
      return contacts.filter(({type}) => sfx.has(type));
    },
  });
  for (const shot of timeline.shots) {
    const silentContacts = markers.get(shot.seed) ?? [];
    shot.contactEvents = [...shot.contactEvents,...silentContacts].sort((a,b) => a.localFrame-b.localFrame);
  }
  return timeline;
}
