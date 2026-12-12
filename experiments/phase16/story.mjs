import assert from 'node:assert/strict';

const patterns = [
  ['what-if-simulation','A conditional change with a known baseline.','state → single change → first consequence → long tail','Say the counterfactual directly.','Match the same object across two conditions.','Isolate a variable and mark the scenario as hypothetical.','Return to the first consequence at human scale.','Stop Earth rotation.','When the premise cannot be defined narrowly.'],
  ['mystery-discovery','An observation hides a causal mechanism.','odd detail → look closer → compare → discover','Show the anomaly first.','Move into a physical clue by its anchor.','Each new clue reduces possible answers.','The opening image reads differently now.','Inspect the red dust on Mars.','When the reveal depends on withholding an essential qualification.'],
  ['common-misconception','One specific mistaken assumption has a demonstrable counterexample.','familiar belief → prediction → test → correction','Ask for the likely prediction.','Carry the same setup between prediction and observation.','Use one falsifying comparison.','State the more precise replacement rule.','Compare lunar phases with Earth shadow.','When there is no credible evidence the audience shares the belief.'],
  ['cause-effect','A short sequence of physically connected mechanisms.','source → transport → interaction → observable effect','Start from one visible consequence.','Follow the carrier through world anchors.','Show what changes at each link and preserve direction.','Close on the mechanism that matters to the viewer.','Trace radiation to atmospheric chemistry.','When the chain is long or unsettled and would imply certainty.'],
  ['scale-journey','A change in scale is essential to the explanation.','familiar reference → larger or smaller anchor → structural detail','Give the viewer one reference object.','Use matched axes and reveal a genuinely new layer.','Relate properties that only become visible at the new scale.','Bring the new structure back to the opening scale.','From a red planet to a mineral grain.','When a single shot with a comparison communicates the same fact.'],
  ['first-person-experience','What an observer could perceive differs by location or time.','enter → perception → physical constraint → exit','Place camera at a defensible observer position.','Transfer spatial anchors as the observer moves.','Separate direct perception from instrument readings.','Leave the observer with one concrete condition.','A camera at the surface of Venus.','When the implied observer experience is impossible without explicit equipment.'],
  ['scientific-experiment','A mechanism can be shown with a control and an intervention.','question → apparatus → control → test → interpretation','Show the instrument and pose the question.','Maintain framing so comparisons are perceptible.','Change one variable and show a measurable result.','Repeat the experiment result next to the everyday implication.','A bell with air versus with less air.','When the apparatus cannot isolate the proposed variable.'],
  ['visual-comparison','Two mechanisms or outcomes can share a useful reference.','common reference → A and B → meaning of difference','Show the matched pair together where possible.','Open a split frame or perform a matched cut.','Explain axes, correspondence and relevant assumptions.','Leave the most informative contrast visible.','Two trajectories under different gravity.','When relative scale would imply a false quantitative ratio.'],
  ['reverse-explanation','The strongest evidence is the physical trace left at the end.','trace → immediate cause → earlier condition → forward replay','Show the trace and ask how it formed.','Follow evidence back through a matched shape.','Distinguish established links from proposed history.','Replay forward once using the verified links.','Tidal tails point back to an interaction.','When the same trace has several plausible causes and no way to compare them.'],
  ['timeline-evolution','Relative order or time-scale is central.','baseline → first change → later change → persistent feature','Specify the event and time zero.','Use temporal cards or stable world reference.','Separate near-term effects from slower changes.','Return to what a viewer notices on that particular day.','A day on Earth without the Moon.','When no source supports the ordered transitions.'],
  ['puzzle-reveal','A viewer can compare two plausible answers from usable clues.','question → two tests → decisive clue → solution','Give enough evidence to make an inference.','Progressively reveal physical clues without a spoiler.','Use the decisive result to explain why the alternatives differ.','Solve the puzzle in the original image.','Why two tail directions differ.','When the multiple-choice question has no valid resolution.'],
  ['guided-exploration','A guide adds observations or actions that establish spatial relationships.','orient → visit evidence points → synthesize','Use the guide to point at the first navigable feature.','Follow attention and physical continuity.','Let the guide manipulate an instrument or show an observation.','End with a concise map of the places visited.','Travel around a ring plane.','When the host would cover the only evidence.'],
];
export const library = Object.fromEntries(patterns.map(([id,applies,beats,opening,transition,method,ending,example,avoid])=>
  [id,{id,applies,beats,opening,transition,method,ending,example,avoid}]));

export const criteria={curiosity:1,clarity:2,accuracy:3,visual:2,difference:1,reuse:1};
const normalize=s=>String(s??'').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const shingles=(value,n=3)=>{
  const a=normalize(value).split(' ').filter(Boolean);
  return new Set(a.length>=n?a.slice(0,a.length-n+1).map((_,i)=>a.slice(i,i+n).join(' ')):a);
};
export function jaccard(a,b){
  const intersection=[...a].filter(x=>b.has(x)).length;
  return a.size+b.size-intersection?intersection/(a.size+b.size-intersection):0;
}
export function choose(card,related=[],mode='quality'){
  for(const field of ['topic','question','audience','misconception','takeaway'])assert.ok(card[field]?.trim(),field);
  assert.ok(card.sources?.length&&card.sources.every(s=>/^https:\/\//.test(s.url)&&s.claim),'Primary evidence required');
  assert.ok(card.alternatives?.length>=(mode==='quality'?3:1),'Quality requires three routes');
  const ids=new Set();
  const choices=card.alternatives.map(a=>{
    assert.ok(a.id&&!ids.has(a.id)&&library[a.structure]);ids.add(a.id);
    for(const field of ['angle','demonstration','discovery','emotion','ending','rationale'])assert.ok(a[field]?.trim(),field);
    const weights=Object.entries(criteria);
    for(const [k] of weights)assert.ok(Number.isInteger(a.scores?.[k])&&a.scores[k]>=0&&a.scores[k]<=5,k);
    const overlap=Math.max(0,...related.map(e=>jaccard(shingles(a.demonstration),shingles(e.demonstration))));
    return {...a,score:weights.reduce((sum,[k,w])=>sum+a.scores[k]*w,0)-Math.round(overlap*6),
      eligible:a.scores.accuracy>=4&&a.scores.clarity>=3&&a.scores.visual>=3,recentDemoOverlap:overlap};
  });
  choices.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.score-a.score||b.scores.accuracy-a.scores.accuracy||a.id.localeCompare(b.id));
  assert.ok(choices[0].eligible,'No accurate, legible route with a feasible demonstration');
  return {...card, alternatives:choices, selected:choices[0].id};
}

export function sceneSignature(scene){
  return [scene.layout??'hero',scene.camera?.recipe??scene.camera?.mode,scene.host?.action??scene.host?.motion??'-',
    (scene.entities??[]).map(e=>e.asset).filter(Boolean).sort().join('+')].join('|');
}
function sequence(a=[],b=[]){
  if(!a.length||!b.length)return 0;
  const dp=Array(b.length+1).fill(0);
  for(const s of a){let prev=0;for(let i=1;i<=b.length;i++){const old=dp[i];dp[i]=s===b[i-1]?prev+1:Math.max(dp[i-1],dp[i]);prev=old;}}
  return dp.at(-1)/Math.max(a.length,b.length);
}
export function similarity(a,b){
  const phrasesA=shingles(a.script),phrasesB=shingles(b.script);
  const script=jaccard(phrasesA,phrasesB);
  const common=[...phrasesA].filter(s=>phrasesB.has(s)).length;
  const containment=common/Math.max(1,Math.min(phrasesA.size,phrasesB.size));
  const scene=sequence(a.scenes,b.scenes);
  const visuals=sequence(a.compositions,b.compositions);
  const camera=sequence(a.cameras,b.cameras);
  const acting=sequence(a.hostActions,b.hostActions);
  const sound=sequence(a.sfxRoles,b.sfxRoles);
  const topic=normalize(a.topic)===normalize(b.topic);
  const ending=Boolean(a.ending&&a.ending===b.ending);
  const sameRevision=Boolean(a.lineage&&a.lineage===b.lineage);
  const flags=[];
  if(topic&&!sameRevision)flags.push('RELATED_TOPIC');
  if(common>=6&&(script>=.82||script>=.65&&containment>=.93)&&!sameRevision)flags.push('SCRIPT_COPY_REVIEW');
  if(visuals>=.83&&camera>=.83&&Math.max(acting,sound)>=.8&&a.scenes.length>=4&&b.scenes.length>=4)flags.push('TEMPLATE_REPEATED_REVIEW');
  if(scene>=.83)flags.push('SCENE_SEQUENCE_REVIEW');
  if(sameRevision)flags.push('KNOWN_REVISION');
  return {a:a.id,b:b.id,script,containment,scene,visuals,camera,acting,sound,topic,ending,sameRevision,flags,
    education:a.takeaway===b.takeaway?'same-stated-takeaway':'different-stated-takeaways'};
}
export function related(memory,topic,tags=[],limit=5){
  const normalized=normalize(topic),words=shingles(topic,1);
  return memory.map(r=>({r,score:(normalize(r.topic)===normalized?4:0)+jaccard(words,shingles(r.topic,1))+jaccard(new Set(tags),new Set(r.tags??[]))}))
    .filter(x=>x.score>0).sort((a,b)=>b.score-a.score||a.r.id.localeCompare(b.r.id)).slice(0,limit).map(x=>x.r);
}
export function summarize(spec,{id,status='draft',lineage,script='',hook,claims=[],structure,demonstration,takeaway,ending,sfx=[],music,renderHash,tags=[]}){
  assert.ok(['draft','rendered','approved','published'].includes(status));
  if(status!=='draft')assert.match(renderHash??'',/^[a-f0-9]{64}$/);
  const scenes=spec.scenes.map(sceneSignature);
  return {id,status,lineage,topic:spec.title,hook,claims,structure,demonstration,takeaway,ending,music,renderHash,tags,script,
    summary:spec.scenes.map(s=>s.objective),scenes,compositions:spec.scenes.map(s=>s.layout),cameras:spec.scenes.map(s=>s.camera.recipe??s.camera.mode),
    hostActions:spec.scenes.flatMap(s=>s.host?[s.host.action??s.host.motion]:[]),
    combinations:spec.scenes.map(s=>s.entities.map(e=>e.asset).filter(Boolean)),
    sfxRoles:sfx.length?sfx:spec.scenes.flatMap(s=>(s.sfx??[]).map(e=>e.role))};
}

