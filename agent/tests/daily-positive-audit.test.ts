import{test,expect}from'bun:test';
import{positiveAudit,repairEvidenceFrom,evidenceMatches,type RepairEvidence}from'../lib/daily-repair-evidence.ts';
import{factCheck,type Checkable}from'../lib/fact-check.ts';
const urls=['https://huggingface.co/Qwen/Qwen4-35B-A3B','https://neuralbrew.ai/en/articles/2026/12/alibaba-qwen4-35b-a3b-open-weights-apache-local/'];
// Actual cycle-1 excerpts: the second does not entail configuration/post-training.
const quotes=[
 'This repository contains model weights and configuration files for the post-trained model in the Hugging Face Transformers format.',
 "Qwen's official X account announced on December 4, 2026 at 3:06 a.m. Paris time the release of Qwen4-35B-A3B as open weights under the Apache 2.0 license. The Hugging Face repository Qwen/Qwen4-35B-A3B is public, not gated, and includes the Apache 2.0 license text; an FP8 version (Qwen/Qwen4-35B-A3B-FP8) was released alongside it.",
];
const subject:Checkable={title:'Qwen опубликовала новую модель',date:'2026-12-04',items:urls.map(url=>({url,text:'Source'})),requestRepairEvidence:true,requireEvent:true,requireIndependentSources:true,eventWindow:{from:'2026-12-04',to:'2026-12-05'}};
const owners=new Map(urls.map((u,i)=>[u,'owner'+i])),observations=new Map(urls.map((u,i)=>[u,{text:quotes[i],retrievedAt:'2026-12-05T18:13:17.346Z'}]));
function evidence(){return repairEvidenceFrom({primary_source_official:true,repair_same_event:true,repair_coverage_complete:true,repair_event_supported:true,repair_event_date:subject.date,repair_facts:[
 ['Qwen опубликовала веса и конфигурацию постобученной модели Qwen4-35B-A3B в Hugging Face.',true,true],
 ['Доступ к модели регулируется условиями лицензии Apache.',false,false],
 ['При работе необходимо соблюдать применимые условия лицензии.',false,true],
 ].map(([text,event,required])=>({text,event,required,source_urls:urls,supports:urls.map((url,i)=>({url,quote:quotes[i]}))}))},subject,owners,observations)!;}
function matrix(e:RepairEvidence){return{fact_audit_key:e.repairKey,material_conditions_complete:true,primary_source_official:true,event_supported:true,event_date:e.eventDate,
 fact_audit:e.facts.map(f=>({fact_id:f.id,sources:f.supports.map(s=>({url:s.url,snapshot_hash:s.snapshotHash,status:'full',unsupported_fragments:[] as {text:string;role:string}[],reason:'This source entails the entire claim.'}))}))};}
function partial(e:RepairEvidence){const m=matrix(e);m.fact_audit[0].sources[1]={...m.fact_audit[0].sources[1],status:'partial',unsupported_fragments:[{text:'и конфигурацию',role:'optional_detail'},{text:'постобученной',role:'optional_detail'}],reason:'The report establishes open weights but not configuration or post-training.'};return{...m,fact_refinements:[{fact_id:e.facts[0].id,text:'Qwen опубликовала веса модели Qwen4-35B-A3B в Hugging Face.'}]};}

test('aggregate success or incomplete, foreign, duplicate, inconsistent source matrices cannot approve facts',()=>{
 const e=evidence(),valid=matrix(e);expect(positiveAudit(valid,e,owners,observations).errors).toEqual([]);
 for(const mutate of [
  (m:any)=>delete m.fact_audit,(m:any)=>m.fact_audit.pop(),(m:any)=>m.fact_audit[0].sources.pop(),
  (m:any)=>m.fact_audit_key='foreign',(m:any)=>m.fact_audit[0].fact_id='foreign',
  (m:any)=>m.fact_audit[1]=m.fact_audit[0],(m:any)=>m.fact_audit[0].sources[1]=m.fact_audit[0].sources[0],
  (m:any)=>m.fact_audit[0].sources[0].url='https://evil.example/',(m:any)=>m.fact_audit[0].sources[0].snapshot_hash='foreign',
  (m:any)=>m.fact_audit[0].sources[0].status='maybe',(m:any)=>m.fact_audit[0].sources[0].unsupported_fragments=[{text:'конфигурацию',role:'optional_detail'}],
  (m:any)=>m.material_conditions_complete=false,(m:any)=>m.event_date='2026-12-05',
 ]){const m:any=structuredClone(valid);mutate(m);expect(positiveAudit(m,e,owners,observations,true).errors.length).toBeGreaterThan(0);}
 expect(positiveAudit(valid,e,new Map(urls.map(u=>[u,'sameowner'])),observations).errors.length).toBeGreaterThan(0);
 expect(positiveAudit(valid,e,owners,new Map()).errors.length).toBeGreaterThan(0);
 const changed=new Map(observations);changed.set(urls[0],{...observations.get(urls[0])!,text:quotes[0]+' Correction: the release has been withdrawn.'});expect(positiveAudit(valid,e,owners,changed,true).refined).toBeUndefined();expect(positiveAudit(valid,e,owners,changed).errors.length).toBeGreaterThan(0);
 for(const status of ['partial','unsupported','contradicted','unknown']){const m=matrix(e);m.fact_audit[0].sources[1].status=status;const a=positiveAudit(m,e,owners,observations);expect(a.errors.length).toBeGreaterThan(0);expect(a.refined).toBeUndefined();}
});
test('actual compound Qwen claim narrows only exact optional fragments with new sealed IDs before fresh audit',()=>{
 const e=evidence(),m=partial(e),a=positiveAudit(m,e,owners,observations,true);expect(a.errors.length).toBeGreaterThan(0);expect(a.refined).toBeDefined();
 const r=a.refined!;expect(r.facts[0].text).toBe(m.fact_refinements[0].text);expect(r.facts[0].id).not.toBe(e.facts[0].id);expect(r.repairKey).not.toBe(e.repairKey);expect(r.parentKey).toBe(e.repairKey);expect(evidenceMatches(subject,r)).toBe(true);
 expect(r.facts[2]).toEqual(e.facts[2]);expect(positiveAudit(matrix(r),r,owners,observations).errors).toEqual([]);
 expect(positiveAudit(m,e,owners,observations,false).refined).toBeUndefined();
 for(const mutate of [(x:any)=>x.fact_refinements[0].text+=' безопасно',(x:any)=>x.fact_audit[0].sources[1].unsupported_fragments[0].role='event_core',(x:any)=>x.material_conditions_complete=false]){const x=structuredClone(m);mutate(x);expect(positiveAudit(x,e,owners,observations,true).refined).toBeUndefined();}
});
test('optional deletion cannot change a numeric range, decimal, negation or punctuation',()=>{
 const e=evidence(),m=partial(e);
 for(const text of ['Qwen опубликовала веса модели Qwen4,35B-A3B в Hugging Face.','Qwen опубликовала веса модели Qwen4-35B-A3B в Hugging Face!','Qwen не опубликовала веса модели Qwen4-35B-A3B в Hugging Face.']){m.fact_refinements[0].text=text;expect(positiveAudit(m,e,owners,observations,true).refined).toBeUndefined();}
});
test('material loss/eligibility conditions cannot be deleted as optional required non-event conditions',()=>{
 const e=evidence(),m=matrix(e);m.fact_audit[2].sources[1].status='partial';m.fact_audit[2].sources[1].unsupported_fragments=[{text:'применимые условия',role:'optional_detail'}];
 const r=positiveAudit({...m,fact_refinements:[{fact_id:e.facts[2].id,text:'При работе необходимо соблюдать лицензии.'}]},e,owners,observations,true);expect(r.refined).toBeUndefined();
 const p=partial(e);p.fact_audit[0].sources[1].unsupported_fragments[0].role='material_condition';expect(positiveAudit(p,e,owners,observations,true).refined).toBeUndefined();
});
test('real checker aggregate true without a bound matrix fails closed, not a writer approval',async()=>{
 const e=evidence(),v=await factCheck({...subject,requestRepairEvidence:false,positiveFactsForAudit:e.facts,positiveEvidenceForAudit:e},{
  fetchImpl:(async()=>new Response('Public text source with enough content '.repeat(30),{headers:{'content-type':'text/plain'}}))as unknown as typeof fetch,
  ask:async()=>JSON.stringify({problems:[],sources_opened:urls,independent_sources:urls.map((url,i)=>({url,publisher:'Publisher'+i,owner:'owner'+i})),primary_source_official:true,all_claims_cross_checked:true,event_supported:true,event_date:subject.date,event_evidence_url:urls[0]}),
 });expect(v.positiveAuditKey).toBeUndefined();expect(v.problems.some(p=>p.severity==='block'&&p.issue.includes('Пофактная'))).toBe(true);
});

/** Synthetic analogue of the actual three-source event + non-event material overclaim. */
function recollectionFixture(sameFullOwner=false){
 const three=[...urls,'https://example.org/report'],ownerMap=new Map(three.map((url,i)=>[url,sameFullOwner&&i===1?'owner0':'owner'+i]));
 const observed=new Map(three.map((url,i)=>[url,{text:quotes[i%2],retrievedAt:'2026-12-05T18:13:17.346Z'}]));
 const e=repairEvidenceFrom({primary_source_official:true,repair_same_event:true,repair_coverage_complete:true,repair_event_supported:true,repair_event_date:subject.date,repair_facts:[
  {text:'Qwen опубликовала модель с открытыми весами для разработчиков.',event:true,required:true},
  {text:'Стандарты не содержат обнаруженных слабостей и усилили защищённость модели.',event:false,required:true},
  {text:'При использовании модели необходимо соблюдать применимые условия лицензии.',event:false,required:true},
 ].map(f=>({...f,source_urls:three,supports:three.map(url=>({url,quote:observed.get(url)!.text}))}))},{...subject,items:three.map(url=>({url,text:'Source'}))},ownerMap,observed)!;
 const m=matrix(e);m.material_conditions_complete=false;
 m.fact_audit[0].sources[2].status='partial';m.fact_audit[0].sources[2].unsupported_fragments=[{text:'для разработчиков',role:'optional_detail'}];
 m.fact_audit[1].sources[1].status='partial';m.fact_audit[1].sources[1].unsupported_fragments=[{text:'не содержат обнаруженных слабостей',role:'material_condition'},{text:'усилили',role:'material_condition'}];
 return{e,m,ownerMap,observed};
}
test('a complete negative matrix may authorize research only with two full event owners including the official first',()=>{
 const{e,m,ownerMap,observed}=recollectionFixture(),before=JSON.stringify({e,m});
 const result=positiveAudit(m,e,ownerMap,observed,true);
 expect(result.errors.length).toBeGreaterThan(1);expect(result.recollectionEligible).toBe(true);expect(result.refined).toBeUndefined();
 expect(m.material_conditions_complete).toBe(false);expect(JSON.stringify({e,m})).toBe(before);
 expect(positiveAudit(m,e,ownerMap,observed,false).recollectionEligible).toBeUndefined();
 const full=matrix(e);expect(positiveAudit(full,e,ownerMap,observed,true)).toEqual({errors:[]});
 const materialOnly={...full,material_conditions_complete:false};const r=positiveAudit(materialOnly,e,ownerMap,observed,true);
 expect(r.errors.length).toBeGreaterThan(0);expect(r.recollectionEligible).toBe(true);expect(r.refined).toBeUndefined();
});
test('protocol, fragment, date, snapshot, owner and insufficient event evidence never authorize recollection',()=>{
 const{e,m,ownerMap,observed}=recollectionFixture();
 for(const mutate of [
  (x:any)=>x.fact_audit.pop(),(x:any)=>x.fact_audit[1].sources.pop(),(x:any)=>x.fact_audit[1]=x.fact_audit[0],
  (x:any)=>x.fact_audit[1].sources[0].url='https://foreign.example/report',(x:any)=>x.fact_audit[1].sources[0].snapshot_hash='foreign',
  (x:any)=>x.fact_audit[1].sources[0].status='bad',(x:any)=>x.fact_audit[1].sources[0].unsupported_fragments=[{text:'Стандарты',role:'optional_detail'}],
  (x:any)=>x.fact_audit[1].sources[1].unsupported_fragments[0].text='invented fragment',(x:any)=>x.fact_audit[1].sources[1].unsupported_fragments[0].role='bad',
  (x:any)=>x.primary_source_official=false,(x:any)=>x.event_supported=false,(x:any)=>x.event_date='2026-12-05',
  (x:any)=>x.fact_audit[0].sources[1].status='partial',
  (x:any)=>{x.fact_audit[0].sources[0].status='partial';x.fact_audit[0].sources[2].status='full';x.fact_audit[0].sources[2].unsupported_fragments=[];},
  (x:any)=>x.fact_refinements=[{fact_id:'unknown',text:'An unbound revised fact about the event.'}],
 ]){const x=structuredClone(m);mutate(x);const result=positiveAudit(x,e,ownerMap,observed,true);expect(result.errors.length).toBeGreaterThan(0);expect(result.recollectionEligible).toBeUndefined();}
 for(const status of ['unsupported','contradicted','unknown']){const x=structuredClone(m);x.fact_audit[0].sources[2].status=status;expect(positiveAudit(x,e,ownerMap,observed,true).recollectionEligible).toBeUndefined();}
 for(const material of [undefined,null,'false',0])expect(positiveAudit({...m,material_conditions_complete:material},e,ownerMap,observed,true).recollectionEligible).toBeUndefined();
 const changed=new Map(observed);changed.set(urls[0],{...changed.get(urls[0])!,text:quotes[0]+' Correction retained outside the quoted passage.'});expect(positiveAudit(m,e,ownerMap,changed,true).recollectionEligible).toBeUndefined();
 const changedOwner=new Map(ownerMap);changedOwner.set(urls[1],'unbound-owner');expect(positiveAudit(m,e,changedOwner,observed,true).recollectionEligible).toBeUndefined();
 expect(positiveAudit(m,{...e,repairKey:'forged'},ownerMap,observed,true).recollectionEligible).toBeUndefined();
 const same=recollectionFixture(true);expect(positiveAudit(same.m,same.e,same.ownerMap,same.observed,true).recollectionEligible).toBeUndefined();
});
test('literal refinement keeps precedence and can never be combined with a recollection authorization',()=>{
 const e=evidence(),m=partial(e),r=positiveAudit(m,e,owners,observations,true);
 expect(r.refined).toBeDefined();expect(r.recollectionEligible).toBeUndefined();expect(r.errors.length).toBeGreaterThan(0);
 expect(positiveAudit({...m,material_conditions_complete:false},e,owners,observations,true).refined).toBeUndefined();
 const child=r.refined!;expect(positiveAudit({...matrix(child),material_conditions_complete:false},child,owners,observations,true).recollectionEligible).toBeUndefined();
});

test('partial event core with a full official anchor can spend research only, keeping every non-event claim full',()=>{
 const{e,ownerMap,observed}=recollectionFixture();const m={...matrix(e),all_claims_cross_checked:false};
 for(const cell of m.fact_audit[0].sources.slice(1)){cell.status='partial';cell.unsupported_fragments=[{text:'Qwen',role:'event_core'}];}
 const result=positiveAudit(m,e,ownerMap,observed,true);expect(result.errors.length).toBe(2);expect(result.recollectionEligible).toBe(true);expect(result.refined).toBeUndefined();expect(m.all_claims_cross_checked).toBe(false);
 expect(positiveAudit(m,e,ownerMap,observed,false).recollectionEligible).toBeUndefined();
 for(const mutate of [(x:any)=>x.material_conditions_complete=false,(x:any)=>x.fact_audit[1].sources[1].status='partial',(x:any)=>x.fact_audit[0].sources[0].status='partial',(x:any)=>x.fact_audit[0].sources[1].unsupported_fragments=[],(x:any)=>x.fact_audit[0].sources[1].unsupported_fragments[0].text=e.facts[0].text,(x:any)=>x.fact_audit[0].sources[1].unsupported_fragments[0].role='material_condition',(x:any)=>x.fact_audit[0].sources[1].status='unsupported',(x:any)=>x.fact_audit[0].sources[1].status='contradicted',(x:any)=>x.fact_audit[0].sources[1].status='unknown']){const x=structuredClone(m);mutate(x);const denied=positiveAudit(x,e,ownerMap,observed,true);expect(denied.errors.length).toBeGreaterThan(0);expect(denied.recollectionEligible).toBeUndefined();expect(denied.refined).toBeUndefined();}
});

test('partial event research rejects a whole unsupported event split into fragments or leaving punctuation only',()=>{
 const{e,ownerMap,observed}=recollectionFixture();const text=e.facts[0].text,cut=text.indexOf(' ');
 for(const fragments of [[text.slice(0,-1)],[text.slice(0,cut),text.slice(cut+1)],[text.slice(0,cut+1),text.slice(cut-1)]]){
  const m=matrix(e);for(const cell of m.fact_audit[0].sources.slice(1)){cell.status='partial';cell.unsupported_fragments=fragments.map(text=>({text,role:'event_core'}));}
  const result=positiveAudit(m,e,ownerMap,observed,true);expect(result.errors.length).toBeGreaterThan(0);expect(result.recollectionEligible).toBeUndefined();expect(result.refined).toBeUndefined();
 }
});
