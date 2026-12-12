import fs from 'node:fs/promises';
import {choose,related} from './story.mjs';
const [source,destination,channel]=process.argv.slice(2);
const card=JSON.parse(await fs.readFile(source,'utf8'));
const entries=channel?await fs.readFile(channel,'utf8').then(s=>JSON.parse(s).entries,e=>{if(e.code==='ENOENT')return [];throw e;}):[];
const matches=related(entries,card.topic,card.tags);
const decision={...choose(card,matches),retrievedIds:matches.map(s=>s.id)};
await fs.writeFile(destination,JSON.stringify(decision,null,2)+'\n');
console.log(decision.selected);

