import {certifyBatch} from './gallery.mjs';
import {assemblies,draw} from './registry.mjs';
for(const asset of assemblies.filter(a=>a.evidence)){
  await certifyBatch('factory-'+asset.id,[asset],draw);
}

