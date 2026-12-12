import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {authorCard} from './episodes/new/director-card.mjs';
import {choose,library,related,similarity,summarize} from './story.mjs';
import {sceneGates,commercialReadiness} from './gates.mjs';
import {visualGrammar} from './direction.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const out=path.resolve(here,'../../../../out/phase16-review');
const read=async file=>JSON.parse((await fs.readFile(file,'utf8')).replace(/^\uFEFF/,''));
const write=(file,item)=>fs.writeFile(file,JSON.stringify(item,null,2)+'\n');
const routes={galaxies:'01-galaxies',mars:'02-mars',supernova:'03-supernova',venus:'04-venus',vacuum:'05-vacuum',moonless:'06-moonless'};
const history=await read(path.join(out,'channel-baseline.json'));
const rights=await read(path.join(out,'music/VOICE_LICENSE.json'));
const check=[];
for(const [route,name] of Object.entries(routes)){
  const folder=path.join(out,name);
  const revision=name<'04';
  const spec=await read(path.join(folder,'resolved-spec.json'));
  const proof=await read(path.join(folder,'preview-evidence.json'));
  const card=revision?await read(path.join(here,'episodes/revisions',route+'-b-direction.json')):await authorCard(route);
  const similar=related(history,spec.title);
  const decision=choose(card,similar.filter(x=>x.lineage!==route));
  const selected=decision.alternatives.find(x=>x.id===decision.selected);
  const narration=await fs.readFile(path.join(folder,'script.md'),'utf8');
  const hook=await read(path.join(folder,'hook-plan.json'));
  const claims=await read(path.join(folder,'claim-ledger.json'));
  const sources=await read(path.join(folder,'source-ledger.json'));
  const music=await read(path.join(folder,'music-qa.json'));
  const voice=rights.episodes[Object.keys(rights.episodes).find(x=>x.endsWith('-'+route))];
  const readiness=commercialReadiness({voice:{commercial:voice.status==='VERIFIED_COMMERCIAL_PRESET'?'VERIFIED_COMMERCIAL':'UNVERIFIED',
    evidence:[rights.providerPresetRightsSource],sha256:voice.manifestSha256},
    music:{commercial:music.score.commercialRights,evidence:[music.score.licenseEvidence],sha256:music.score.sha256}});
  const flags=sceneGates(spec,{hook:hook.centralQuestion,script:[hook.spokenText]});
  assert.ok(!flags.some(f=>f.severity==='fail'),JSON.stringify(flags));
  const ledger=revision?await read(path.join(here,'episodes/revisions',route+'-b-science.json')):
    await read(path.resolve(here,'../../../../.cache/phase16-new',route+'-science-verification.json'));
  const known=new Set(sources.sources.map(s=>s.id)),shots=new Set(spec.scenes.map(s=>s.id));
  for(const c of claims.claims){
    assert.ok(c.shotIds.every(i=>shots.has(i)),c.id);
    assert.ok(c.sourceIds.every(i=>known.has(i)),c.id);
  }
  assert.ok(spec.scenes.every(s=>claims.claims.some(c=>c.shotIds.includes(s.id))));
  await write(path.join(folder,'originality.json'),{...decision,productionChoice:selected.id,nearbyChannelEntries:similar.map(s=>s.id),
    preview:proof.sha256,voiceAndRights:readiness});
  await write(path.join(folder,'science-verification.json'),{...ledger,renderedSpecSha256:(await read(path.join(folder,'checkpoint.json'))).specSha256,
    renderSha256:proof.sha256,conditionNotes:'Check model proportions and time scale independently before publication.',sourceReferenced:true,flags});
  const row=summarize(spec,{id:route+(revision?'-b':''),status:'rendered',lineage:route,script:narration,hook:hook.spokenText,
    claims:claims.claims.map(c=>c.statement),structure:selected.structure,demonstration:selected.demonstration,ending:selected.ending,
    takeaway:card.takeaway,sfx:spec.scenes.flatMap(s=>(s.sfx??[]).map(x=>x.role)),music:music.score.id,renderHash:proof.sha256});
  history.push(row);
  check.push({route,title:spec.title,selected:selected.id,structure:selected.structure,shots:spec.scenes.length,hostActions:row.hostActions,
    ending:selected.ending,stageSummary:row.summary,scienceClaims:claims.claims.length,storyScores:decision.alternatives.map(a=>({id:a.id,score:a.score})),flags});
}
const matrix=history.flatMap((a,i)=>history.slice(i+1).map(b=>similarity(a,b)));
await write(path.join(out,'CHANNEL_MEMORY.json'),{version:'phase16.1',statuses:['draft','rendered','approved','published'],entries:history});
await write(path.join(out,'SIMILARITY_MATRIX.json'),{diagnosticOnly:true,thresholds:{
  script:'At least six shared Vietnamese phrase trigrams. Trigger at Jaccard >=0.82, or Jaccard >=0.65 with >=0.93 containment of the shorter script. Known A/B lineage remains informational.',
  template:'At least four shots; scene layouts and camera order each share >=0.83 normalized longest common subsequence and either acting or SFX role order >=0.8. Shared brand cues alone do not trigger.',
  scene:'Ordered exact scene signatures share >=0.83 of length. Inspect warnings by hand.'},
  controlEvidence:'phase16.test.mjs and experiment-tests.log',matrix});
await write(path.join(out,'ORIGINALITY_REPORT.json'),{shows:check,selectionMethod:'Accuracy gets 3×, clarity and visual evidence 2×. Explicit minimums for accuracy, clarity and feasible visual evidence. Related demonstrations are checked before script work.',
    storytelling:library,visualGrammar});
console.log(check.map(r=>[r.route,r.selected,r.shots,r.flags]));

