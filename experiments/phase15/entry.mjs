import {extensions} from '../phase14d/extensions.mjs';
import {tracks} from '../phase14c/motion.mjs';
import {advancedCamera,semanticLayers} from './cinematography/camera.mjs';
import {mixTransition,stageComposition,transitionRecords} from './cinematography/staging.mjs';
import {register,draw} from './registry.mjs';
import {addedMotion} from './motion.mjs';
import {actor} from './acting.mjs';
export function install(){
  register();Object.assign(tracks,addedMotion);
  Object.assign(extensions,{asset:draw,camera:advancedCamera,actor,transition:mixTransition,transitionIds:transitionRecords.map(r=>r.id),
    prepare(data){return {...data,spec:{...data.spec,scenes:data.spec.scenes.map(s=>{
      const staged=stageComposition(s);
      return s.semanticLayers?semanticLayers(staged,s.semanticLayers):staged;
    })}}}});
}

