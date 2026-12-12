import fs from 'node:fs/promises';

const index=JSON.parse(await fs.readFile(new URL('./asset-index.json',import.meta.url),'utf8'));
const terms=process.argv.slice(2).join(' ').toLowerCase().trim().split(/\s+/).filter(Boolean);
if(!terms.length)throw new Error('Supply an asset name, category or semantic tag');
const matches=index.entries.map(entry=>{
  const haystack=[entry.id,entry.category,...entry.tags].join(' ').toLowerCase();
  return {entry,score:terms.filter(term=>haystack.includes(term)).length};
}).filter(row=>row.score>0).sort((a,b)=>b.score-a.score||a.entry.id.localeCompare(b.entry.id));
process.stdout.write(JSON.stringify(matches.slice(0,8).map(row=>row.entry),null,2)+'\n');
