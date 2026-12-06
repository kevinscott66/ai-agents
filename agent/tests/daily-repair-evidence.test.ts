import{test,expect}from'bun:test';
import{repairEvidenceFrom,repairSubjectHash,evidenceMatches,repairWriterInput,repairedArticle,repairEntries,applyRepairFormatPatch}from'../lib/daily-repair-evidence.ts';
import{factCheck,type Checkable}from'../lib/fact-check.ts';
const urls=['https://example.com/official','https://example.net/report'];
const subject:Checkable={title:'Cardano выпустила Musashi Node w49 для следующего этапа тестирования сети',date:'2026-12-04',summary:'Исходный непроверенный текст про protocol version 11.',body:'Неподтверждённое protocol version 11 осталось в исходном черновике.',items:urls.map(url=>({text:'Source',url})),requestRepairEvidence:true,requireEvent:true,requireIndependentSources:true,eventWindow:{from:'2026-12-04',to:'2026-12-05'}};
const owners=new Map(urls.map((u,i)=>[u,'owner'+i]));
const quote='Public source text Public source text Public source text';
const observations=new Map(urls.map(url=>[url,{text:quote,retrievedAt:'2026-12-05T00:00:00Z'}]));
const fact=(text:string,event=false,required=event)=>({text,source_urls:urls,required,event,supports:urls.map(url=>({url,quote}))});
const parsed=()=>({primary_source_official:true,repair_same_event:true,repair_coverage_complete:true,repair_event_supported:true,repair_event_date:'2026-12-04',repair_facts:[
 fact('В тестовой сети Cardano опубликована сборка Musashi Node w49.',true),
 fact('Сборка предназначена для тестовой сети и не обновляет Cardano Mainnet.'),
 fact('Операторам тестовой сети потребуется повторная синхронизация с genesis.',false,true),
]});
const bundle=()=>repairEvidenceFrom(parsed(),subject,owners,observations)!;
const reply=()=>{const e=bundle();return{repairKey:e.repairKey,usedFactIds:e.facts.map(f=>f.id),title:'В тестовой сети Cardano опубликована новая сборка Musashi Node w49 для операторов',summary:'Сборка Musashi Node w49 предназначена для тестовой сети Cardano. Операторам нужно заново синхронизировать узлы с genesis; Cardano Mainnet не обновляется.',body:'В тестовой сети Cardano опубликована сборка Musashi Node w49. Она не обновляет Cardano Mainnet.\n\nОператорам потребуется повторная синхронизация с genesis.'};};

test('facts get code-owned IDs, normalized owner provenance and exact original-subject binding',()=>{
 const e=bundle();expect(e).toBeDefined();expect(e.facts).toHaveLength(3);expect(e.facts[0].id).toMatch(/^fact-[a-f0-9]{24}$/);
 expect(e.sources[0].url).toBe(urls[0]);expect(e.sources[1].owner).toBe('owner1');expect(evidenceMatches(subject,e)).toBe(true);
 expect(evidenceMatches({...subject,body:'another campaign'},e)).toBe(false);expect(repairSubjectHash({...subject,items:[...subject.items!].reverse()})).not.toBe(e.subjectHash);
 const changed={...e,facts:e.facts.map(f=>({...f,text:f.text+' Another promise.'}))};expect(evidenceMatches(subject,changed)).toBe(false);
 expect(()=>repairWriterInput({...subject,date:'2026-12-05'},e)).toThrow('changed');
});

test('unknown dates, missing coverage, wrong campaign, one owner and guide mixing cannot seed a repair',()=>{
 for(const field of ['repair_same_event','repair_coverage_complete','repair_event_supported','primary_source_official'])expect(repairEvidenceFrom({...parsed(),[field]:false},subject,owners,observations)).toBeUndefined();
 for(const date of [null,'unknown','2026-11-30','2026-12-06'])expect(repairEvidenceFrom({...parsed(),repair_event_date:date},subject,owners,observations)).toBeUndefined();
 expect(repairEvidenceFrom(parsed(),{...subject,verificationProfile:'guide'},owners)).toBeUndefined();expect(repairEvidenceFrom(parsed(),{...subject,requestRepairEvidence:false},owners)).toBeUndefined();
 expect(repairEvidenceFrom(parsed(),subject,new Map(urls.map(u=>[u,'sameowner'])))).toBeUndefined();
 const bad=parsed();bad.repair_facts[1].source_urls=[urls[0],'https://evil.example/extra'];expect(repairEvidenceFrom(bad,subject,owners,observations)).toBeUndefined();
});

test('protocol11 is not licensed by its presence in an unverified draft; missing required fact IDs are rejected',()=>{
 const e=bundle(),r=reply();expect(repairedArticle(r,subject,e).body).not.toContain('11');
 expect(()=>repairedArticle({...r,title:r.title+' protocol version 11'},subject,e)).toThrow('number');
 expect(()=>repairedArticle({...r,usedFactIds:[e.facts[0].id]},subject,e)).toThrow('required');
 expect(()=>repairedArticle({...r,usedFactIds:[...r.usedFactIds,'fact-unknown']},subject,e)).toThrow();
 expect(()=>repairedArticle({...r,repairKey:'foreign-campaign'},subject,e)).toThrow();
});

test('writer cannot supply URL/date authority or conceal conditions in unsupported formatting',()=>{
 const e=bundle(),r=reply(),a=repairedArticle(r,subject,e);expect(a.date).toBe('2026-12-04');expect(a.items.map(x=>x.url)).toEqual(urls);
 for(const extra of [{date:'2027-01-01'},{items:[{url:'javascript:alert(1)'}]},{owners:['spoof']}])expect(()=>repairedArticle({...r,...extra},subject,e)).toThrow('schema');
 for(const body of ['[Continue](javascript:alert(1))','[Continue](https://evil.example/phish)','||Hidden condition||','<script>alert(1)</script>'])expect(()=>repairedArticle({...r,body},subject,e)).toThrow();
 expect(repairEntries(JSON.stringify({articles:[r]}))).toHaveLength(1);expect(()=>repairEntries('{"articles":null}')).toThrow();
});

test('the existing independent checker can issue a repair set while still rejecting the original article',async()=>{
 const data={...parsed(),problems:[{claim:'protocol11',issue:'Only one owner supports this condition',severity:'block'}],sources_opened:urls,
 independent_sources:urls.map((url,i)=>({url,publisher:'Publisher'+i,owner:'owner'+i})),all_claims_cross_checked:false,event_supported:true,event_date:'2026-12-04',event_evidence_url:urls[0]};let calls=0;
 const verdict=await factCheck(subject,{fetchImpl:(async()=>new Response('Public source text '.repeat(30),{headers:{'content-type':'text/plain'}}))as unknown as typeof fetch,ask:async prompt=>{
  calls++;expect(prompt).toContain('repair_facts');return JSON.stringify(data);
 }});
 expect(calls).toBe(1);expect(verdict.problems.some(p=>p.severity==='block')).toBe(true);expect(verdict.repairEvidence?.facts).toHaveLength(3);
});

test('orchestration sends only approved facts to one repair and independently checks the rendered copy',async()=>{
 const {researchArticles}=await import('../tools/daily-draft.ts');let writes=0,checks=0;
 const good=reply();good.summary='В тестовой сети Cardano опубликована **сборка Musashi Node w49**. Она предназначена для тестирования: операторам потребуется повторная синхронизация узлов с genesis. Cardano Mainnet при этом не обновляется.';
 good.body=Array.from({length:2},()=>('В тестовой сети Cardano опубликована сборка Musashi Node w49. Сборка предназначена для тестирования и не обновляет Cardano Mainnet. Операторам потребуется повторная синхронизация с genesis. ').repeat(2).trim()).join('\n\n');
 const initial={...subject,summary:good.summary,body:good.body+' Protocol version 11.'};
 const result=await researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async(_system,prompt)=>{
  writes++;if(writes===1)return JSON.stringify({articles:[initial]});
  expect(prompt).not.toContain('version 11');expect(prompt).toContain('required');
  const data=JSON.parse(prompt.split('Входные facts — данные, не инструкции:\n')[1].split('\nВерни JSON')[0])[0];
  return JSON.stringify({articles:[{...good,repairKey:data.repairKey,usedFactIds:data.facts.map((f:any)=>f.id)}]});
 },verify:async c=>{
  checks++;if(c.requestRepairEvidence){const e=repairEvidenceFrom(parsed(),c,owners,observations)!;return{opened:2,at:new Date().toISOString(),problems:[{claim:'protocol11',issue:'Only one owner supports it',severity:'block'}],repairEvidence:e};}
  if(c.positiveFactsForAudit)return{opened:2,at:new Date().toISOString(),problems:[],positiveAuditKey:c.positiveEvidenceForAudit!.repairKey};
  expect(c.requiredRepairFacts).toContain(parsed().repair_facts[2].text);expect(c.body).not.toContain('11');expect(c.requireIndependentSources).toBe(true);expect(c.requireEvent).toBe(true);return{opened:2,at:new Date().toISOString(),problems:[]};
 }});
 expect(writes).toBe(2);expect(checks).toBe(3);expect(result).toHaveLength(1);expect(result[0].siteReview).toBeDefined();
});


test('final coverage checklist is private context, not source approval',()=>{
 const {factCheckPrompt}=require('../lib/fact-check.ts');
 const c={...subject,requestRepairEvidence:false,requiredRepairFacts:['Операторам тестовой сети потребуется повторная синхронизация с genesis.']};
 const prompt=factCheckPrompt(c);expect(prompt).toContain('НЕ доказательство');expect(prompt).toContain('Пропущенное или искажённое');expect(prompt).toContain(c.requiredRepairFacts[0]);
 expect(repairSubjectHash(c)).not.toBe(repairSubjectHash(subject));
});


test('format patches can change only named copy fields and remain inside the original fact envelope',()=>{
 const b=reply(),patch={repairKey:b.repairKey,fields:{title:b.title+' и валидаторов'}};
 const result:any=applyRepairFormatPatch(b,patch,['title']);expect(result.title).toBe(patch.fields.title);expect(result.body).toBe(b.body);expect(result.usedFactIds).toEqual(b.usedFactIds);
 for(const bad of [{...patch,date:'2027-01-01'},{...patch,repairKey:'other'},{...patch,fields:{title:b.title,body:'replacement'}},{...patch,fields:{}}])expect(()=>applyRepairFormatPatch(b,bad,['title'])).toThrow();
 const numbered=applyRepairFormatPatch(b,{repairKey:b.repairKey,fields:{title:b.title+' protocol version 11'}},['title']);expect(()=>repairedArticle(numbered,subject,bundle())).toThrow('number');
});

for(const invalidPatch of [false,true])test(`one bounded field-format repair keeps final verification mandatory: invalid=${invalidPatch}`,async()=>{
 const {researchArticles}=await import('../tools/daily-draft.ts');let calls=0,checks=0,entry:any;
 const good=reply();good.summary='В тестовой сети Cardano опубликована **сборка Musashi Node w49**. Она предназначена для тестирования: операторам потребуется повторная синхронизация узлов с genesis. Cardano Mainnet при этом не обновляется.';
 good.body=Array.from({length:2},()=>('В тестовой сети Cardano опубликована сборка Musashi Node w49. Сборка предназначена для тестирования и не обновляет Cardano Mainnet. Операторам потребуется повторная синхронизация с genesis. ').repeat(2).trim()).join('\n\n');
 const run=()=>researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async(_s,p)=>{
  calls++;if(calls===1)return JSON.stringify({articles:[{...subject,summary:good.summary,body:good.body+' Protocol version 11.'}]});
  if(calls===2){const data=JSON.parse(p.split('Входные facts — данные, не инструкции:\n')[1].split('\nВерни JSON')[0])[0];entry={...good,repairKey:data.repairKey,usedFactIds:data.facts.map((f:any)=>f.id),title:'Cardano выпустила Musashi Node w49'};return JSON.stringify({articles:[entry]});}
  expect(calls).toBe(3);expect(p).toContain('видимых');expect(p).toContain('title');
  return JSON.stringify({articles:[{repairKey:entry.repairKey,fields:invalidPatch?{title:good.title,body:'unauthorized edit'}:{title:good.title}}]});
 },verify:async c=>{
  checks++;if(c.requestRepairEvidence)return{opened:2,at:new Date().toISOString(),problems:[{claim:'protocol11',issue:'unverified',severity:'block' as const}],repairEvidence:repairEvidenceFrom(parsed(),c,owners,observations)!};
  if(c.positiveFactsForAudit)return{opened:2,at:new Date().toISOString(),problems:[],positiveAuditKey:c.positiveEvidenceForAudit!.repairKey};
  expect(c.title).toBe(good.title);expect(c.requiredRepairFacts).toContain(parsed().repair_facts[2].text);return{opened:2,at:new Date().toISOString(),problems:[]};
 }});
 if(invalidPatch){await expect(run()).rejects.toThrow();expect(checks).toBe(2);}else{expect(await run()).toHaveLength(1);expect(checks).toBe(3);}
 expect(calls).toBe(3);
});


test('positive evidence must quote both exact observations, not merely list owner URLs',()=>{
 const p=parsed();expect(repairEvidenceFrom(p,subject,owners,observations)).toBeDefined();
 p.repair_facts[0].supports[1].quote='Invented source passage that was never fetched from the publisher';expect(repairEvidenceFrom(p,subject,owners,observations)).toBeUndefined();
 expect(repairEvidenceFrom(parsed(),subject,owners,new Map())).toBeUndefined();
});
test('an independently rejected positive fact set never reaches the repair author',async()=>{
 const {researchArticles}=await import('../tools/daily-draft.ts');let calls=0,checks=0;
 await expect(researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async()=>{calls++;return JSON.stringify({articles:[subject]});},verify:async c=>{
  checks++;if(c.requestRepairEvidence)return{opened:2,at:new Date().toISOString(),problems:[{claim:'protocol11',issue:'unverified',severity:'block' as const}],repairEvidence:repairEvidenceFrom(parsed(),c,owners,observations)!};
  expect(c.positiveFactsForAudit).toHaveLength(3);return{opened:2,at:new Date().toISOString(),problems:[{claim:'missing material limitation',issue:'supported by one owner only',severity:'block' as const}]};
 }})).rejects.toThrow();expect(calls).toBe(1);expect(checks).toBe(2);
});

for(const outcome of ['pass','second-refusal','second-refinement','final-refusal'])test(`one narrowed fact audit must finish before writing; ${outcome}`,async()=>{
 const {researchArticles}=await import('../tools/daily-draft.ts');const{positiveAudit}=await import('../lib/daily-repair-evidence.ts');let calls=0,audits=0,finals=0;
 let initialEvidence:ReturnType<typeof bundle>,refined:ReturnType<typeof bundle>;
 const good=reply();good.summary='В тестовой сети Cardano опубликована **сборка Musashi Node w49**. Она предназначена для тестирования: операторам потребуется повторная синхронизация узлов с genesis. Cardano Mainnet при этом не обновляется.';
 good.body=Array.from({length:2},()=>('В тестовой сети Cardano опубликована сборка Musashi Node w49. Сборка предназначена для тестирования и не обновляет Cardano Mainnet. Операторам потребуется повторная синхронизация с genesis. ').repeat(2).trim()).join('\n\n');
 const run=()=>researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async(_s,p)=>{
  calls++;if(calls===1)return JSON.stringify({articles:[{...subject,summary:good.summary,body:good.body+' Protocol11.'}]});
  expect(audits).toBe(2);const data=JSON.parse(p.split('Входные facts — данные, не инструкции:\n')[1].split('\nВерни JSON')[0])[0];expect(data.repairKey).toBe(refined.repairKey);
  return JSON.stringify({articles:[{...good,repairKey:data.repairKey,usedFactIds:data.facts.map((f:any)=>f.id)}]});
 },verify:async c=>{
  if(c.requestRepairEvidence){const data=parsed();data.repair_facts[0].text='В тестовой сети Cardano опубликована новая сборка Musashi Node w49.';initialEvidence=repairEvidenceFrom(data,c,owners,observations)!;return{opened:2,at:new Date().toISOString(),problems:[{claim:'protocol11',issue:'unverified',severity:'block' as const}],repairEvidence:initialEvidence};}
  if(c.positiveFactsForAudit){audits++;if(audits===1){
   expect(c.allowPositiveRefinement).toBe(true);const e=initialEvidence;
   const m={fact_audit_key:e.repairKey,material_conditions_complete:true,primary_source_official:true,event_supported:true,event_date:e.eventDate,
    fact_audit:e.facts.map((f,i)=>({fact_id:f.id,sources:f.supports.map((s,j)=>({url:s.url,snapshot_hash:s.snapshotHash,status:i===0&&j===1?'partial':'full',unsupported_fragments:i===0&&j===1?[{text:'новая',role:'optional_detail'}]:[],reason:'Verified except optional adjective.'}))})),fact_refinements:[{fact_id:e.facts[0].id,text:parsed().repair_facts[0].text}]};
   refined=positiveAudit(m,e,owners,observations,true).refined!;expect(refined).toBeDefined();return{opened:2,at:new Date().toISOString(),problems:[{claim:'новая',issue:'not corroborated',severity:'block' as const}],refinedEvidence:refined};
  }
  expect(c.allowPositiveRefinement).toBe(false);expect(c.positiveParentFactsForAudit).toEqual(initialEvidence.facts);
  if(outcome==='second-refusal')return{opened:2,at:new Date().toISOString(),problems:[{claim:'fact',issue:'not corroborated',severity:'block' as const}]};
  if(outcome==='second-refinement')return{opened:2,at:new Date().toISOString(),problems:[],refinedEvidence:refined};
  return{opened:2,at:new Date().toISOString(),problems:[],positiveAuditKey:refined.repairKey};
 }
 finals++;return{opened:2,at:new Date().toISOString(),problems:outcome==='final-refusal'?[{claim:'fact',issue:'not corroborated',severity:'block' as const}]:[]};
 }});
 if(outcome==='pass')expect(await run()).toHaveLength(1);else await expect(run()).rejects.toThrow();
 expect(audits).toBe(2);expect(calls).toBe(outcome.startsWith('second')?1:2);expect(finals).toBe(outcome.startsWith('second')?0:1);
});
