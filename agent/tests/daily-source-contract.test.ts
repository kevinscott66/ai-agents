import{expect,test}from'bun:test';
import{createSourceCapture,captureRecords,sourceCatalog,sourceFactRows,sourceObservations,SourceEvidenceError,type SourceCapture}from'../lib/daily-source-capture.ts';
import{sourceContractSchema,sourceContractData,ownerReferenceCatalog}from'../lib/daily-source-contract.ts';
import{repairEvidenceFrom,positiveAudit,type RepairEvidence}from'../lib/daily-repair-evidence.ts';
import{verdictFrom,blocking,type Checkable}from'../lib/fact-check.ts';
import{MINUTE_MS}from'../lib/time-constants.ts';
const items=[{url:'https://example.com/official',text:'Official'},{url:'https://example.net/report',text:'Independent'},{url:'https://example.org/context',text:'Other'}];
const text='Alpha released a public service for registered developers. The documentation explains the service features and access restrictions.';
const capture=()=>createSourceCapture(items,items.map(s=>({url:s.url,text})));
const date=new Date().toISOString().slice(0,10);
function common(c= capture()){
 const ids=sourceCatalog(c,items).map(s=>s.id);
 return{capture_key:c.key,problems:[],sources_opened:ids,media_review:[],primary_source_official:true,all_claims_cross_checked:true,event_supported:true,event_date:date,event_evidence_source_id:ids[0],event_novel:true,novelty_evidence_source_id:ids[0],
 source_assessments:ids.map((source_id,i)=>({source_id,role:['official','independent','other'][i],publisher:'Publisher'+i,owner:'owner'+i}))};
}
function collection(c=capture()){
 return{...common(c),repair_same_event:true,repair_coverage_complete:true,repair_event_supported:true,repair_event_date:date,repair_facts:['Alpha выпустила публичный сервис для разработчиков.','Доступ предоставляется зарегистрированным пользователям сервиса.','Документация описывает функции продукта и условия доступа.'].map((text,i)=>({text,event:i===0,required:i===0,passage_ids:items.slice(0,2).map(s=>c.passages.find(p=>p.url===s.url)!.id)}))};
}
function auditCommon(c:SourceCapture,e:RepairEvidence){
 const owners=ownerReferenceCatalog(c,items,e);
 return{...common(c),source_assessments:sourceCatalog(c,items).map((s,i)=>({source_id:s.id,role:['official','independent','other'][i],publisher:'Publisher'+i,owner_id:owners.find(o=>o.source_ids.includes(s.id))?.id??null,owner_verified:i<2,ownership_reason:'The captured publication and its authorship independently establish this owner.'}))};
}
function fixture(secondOwner='owner1'){
 const c=capture(),p=collection(c),subject:Checkable={title:'Alpha открыла сервис',date,items,requireEvent:true,requireIndependentSources:true,requestRepairEvidence:true,eventWindow:{from:date,to:date}};
 p.source_assessments[1].owner=secondOwner;
 const normalized=sourceContractData(p,c,items),old=sourceFactRows(normalized,c),owners=new Map((normalized.independent_sources as any[]).map(s=>[s.url,s.owner]));
 const e=repairEvidenceFrom(old,subject,owners,sourceObservations(c,items))!;
 const ids=new Map(sourceCatalog(c,items).map(s=>[s.url,s.id]));
 const audit={...auditCommon(c,e),fact_audit_key:e.repairKey,material_conditions_complete:true,fact_refinements:[],fact_audit:e.facts.map(f=>({fact_id:f.id,sources:f.supports.map(s=>({source_id:ids.get(s.url)!,status:'full',unsupported_fragments:[],reason:'The source confirms the entire fixture fact.'}))}))};
 return{c,p,subject,e,audit,owners};
}
const refused=(fn:()=>unknown)=>expect(fn).toThrow(SourceEvidenceError);

test('collection schema is strict, capture-bound and enumerates actual sources/passages only',()=>{
 const c=capture(),s=sourceContractSchema(c,items),ids=sourceCatalog(c,items).map(s=>s.id);
 expect(s.additionalProperties).toBe(false);expect(s.required).toEqual(Object.keys(s.properties));expect(s.properties.capture_key.enum).toEqual([c.key]);
 expect(s.properties.source_assessments.items.properties.source_id.enum).toEqual(ids);expect(s.properties.source_assessments.minItems).toBe(3);expect(s.properties.source_assessments.maxItems).toBe(3);
 expect(s.properties.repair_facts.minItems).toBe(0);expect(s.properties.repair_facts.maxItems).toBe(12);
 expect(s.properties.repair_facts.items.properties.passage_ids.items.enum).toEqual(c.passages.map(p=>p.id));
 for(const field of ['independent_sources','event_evidence_url','novelty_evidence_url','fact_audit'])expect(s.properties).not.toHaveProperty(field);
 refused(()=>sourceContractSchema(createSourceCapture(items,[]),items));
});
test('normalizer creates legacy metadata without treating source roles as proof of owner independence',()=>{
 const {c,p,subject}=fixture(),v=sourceContractData(p,c,items)as any;
 expect(v.independent_sources.map((s:any)=>s.url)).toEqual(items.slice(0,2).map(s=>s.url));expect(v.sources_opened).toEqual(items.map(s=>s.url));expect(v.event_evidence_url).toBe(items[0].url);expect(v.novelty_evidence_url).toBe(items[0].url);
 expect(v).not.toHaveProperty('source_assessments');expect(v.repair_facts).toEqual(p.repair_facts);
 const same=structuredClone(p);same.source_assessments.forEach(s=>s.owner='sameowner');const old=sourceContractData(same,c,items);
 expect(blocking(verdictFrom(old,[],subject).problems).length).toBeGreaterThan(0);
});
test('missing, foreign, repeated, blank and mixed legacy assessments fail closed',()=>{
 const {c,p}=fixture();
 for(const mutate of [(v:any)=>v.source_assessments.pop(),(v:any)=>v.source_assessments[1]=v.source_assessments[0],(v:any)=>v.source_assessments[0].source_id='foreign',(v:any)=>v.source_assessments[0].owner=' ',(v:any)=>v.independent_sources=[],(v:any)=>v.source_assessments[0].url=items[0].url,(v:any)=>v.event_evidence_url=items[0].url,(v:any)=>v.capture_key='foreign',(v:any)=>v.sources_opened=[items[0].url]]){
  const changed=structuredClone(p);mutate(changed);refused(()=>sourceContractData(changed,c,items));
 }
 refused(()=>sourceContractData({...p,...JSON.parse('{"__proto__":{"unexpected":true}}')},c,items));
});
test('positive sets need the actual first official assessment; refusals retain false flags and null IDs',()=>{
 const {c,p}=fixture(),other=structuredClone(p);other.source_assessments[0].role='other';refused(()=>sourceContractData(other,c,items));
 const refusal={...other,primary_source_official:false,all_claims_cross_checked:false,event_supported:false,event_evidence_source_id:null,event_novel:false,novelty_evidence_source_id:null,repair_coverage_complete:false,repair_event_supported:false,repair_facts:[]};
 const v=sourceContractData(refusal,c,items);expect(v.primary_source_official).toBe(false);expect(v.event_evidence_url).toBeNull();expect(v.repair_facts).toEqual([]);
 refused(()=>sourceContractData({...p,event_evidence_source_id:null},c,items));refused(()=>sourceContractData({...p,novelty_evidence_source_id:null},c,items));
 refused(()=>sourceContractData({...p,event_supported:false,event_evidence_source_id:null},c,items));
 const absent=createSourceCapture(items,items.slice(1).map(s=>({url:s.url,text})));
 refused(()=>sourceContractData({...p,...common(absent),repair_facts:[]},absent,items));
});
test('foreign passage IDs, duplicate source passages and copied or expired captures cannot become facts',()=>{
 const {c,p}=fixture();for(const refs of [['foreign','unknown'],[p.repair_facts[0].passage_ids[0],p.repair_facts[0].passage_ids[0]]]){
  const bad=structuredClone(p);bad.repair_facts[0].passage_ids=refs;refused(()=>sourceContractData(bad,c,items));
 }
 refused(()=>sourceContractData(p,JSON.parse(JSON.stringify(c)),items));refused(()=>sourceContractSchema(createSourceCapture(items,items.map(s=>({url:s.url,text})),Date.now()-21*MINUTE_MS),items));
});
test('audit maps each source ID only to its corresponding bound fact support and preserves parent quality',()=>{
 const {c,e,audit,owners}=fixture(),schema=sourceContractSchema(c,items,e);
 expect(schema.properties.fact_audit_key.enum).toEqual([e.repairKey]);expect(schema.properties.fact_audit.items.anyOf[0].properties.fact_id.enum).toEqual([e.facts[0].id]);
 const value=sourceContractData({...audit,editorial_sufficiency:{useful:true}},c,items,e)as any;expect(value.editorial_sufficiency).toEqual({useful:true});
 expect(value.fact_audit[0].sources[0].url).toBe(e.facts[0].supports[0].url);expect(value.fact_audit[0].sources[0].snapshot_hash).toBe(e.facts[0].supports[0].snapshotHash);
 expect(positiveAudit(value,e,owners,sourceObservations(c,items)).errors).toEqual([]);
 for(const mutate of [(v:any)=>v.fact_audit[0].sources[0].snapshot_hash='modelhash',(v:any)=>v.fact_audit[0].sources[0].url=items[0].url,(v:any)=>v.fact_audit[0].sources[0].source_id=sourceCatalog(c,items)[2].id,(v:any)=>v.fact_audit[0].sources[1]=v.fact_audit[0].sources[0],(v:any)=>v.fact_audit[1]=v.fact_audit[0],(v:any)=>v.fact_audit_key='foreign',(v:any)=>v.fact_refinements=[{fact_id:'unknown',text:'An invented revised fact about the event.'}]]){
  const changed=structuredClone(audit);mutate(changed);refused(()=>sourceContractData(changed,c,items,e));
 }
 const partial=structuredClone(audit);partial.fact_audit.pop();const normalized=sourceContractData(partial,c,items,e);expect(positiveAudit(normalized,e,owners,sourceObservations(c,items)).errors.length).toBeGreaterThan(0);
});
test('media review URLs are actual captured enums; unavailable is retained for the existing gate',()=>{
 const mediaUrl='https://pbs.twimg.com/actual.png',c=createSourceCapture(items,items.map((s,i)=>({url:s.url,text,...(!i?{media:[{url:mediaUrl,type:'image' as const}]}:{})}))),p=collection(c);
 const review={url:mediaUrl,status:'unavailable',reason:'The attached image could not be inspected.'};p.media_review=[review]as never[];
 expect(sourceContractData(p,c,items).media_review).toEqual(p.media_review);refused(()=>sourceContractData({...p,media_review:[{...review,url:'https://example.com/invented.png'}]},c,items));
 expect(blocking(verdictFrom(sourceContractData(p,c,items),[],{title:'Alpha opened a service',items},captureRecords(c,items)).problems).length).toBeGreaterThan(0);
});

test('strict CLI schemas omit unsupported uniqueItems while local source/ref/matrix uniqueness stays mandatory',()=>{
 const {c,p,e,audit}=fixture();
 for(const [value,evidence]of [[p,undefined],[audit,e]]as const){
  expect(JSON.stringify(sourceContractSchema(c,items,evidence))).not.toContain('"uniqueItems"');
  refused(()=>sourceContractData({...value,sources_opened:[value.sources_opened[0],value.sources_opened[0]]},c,items,evidence));
 }
 const duplicateRefs=structuredClone(p);duplicateRefs.repair_facts[0].passage_ids=[p.repair_facts[0].passage_ids[0],p.repair_facts[0].passage_ids[0]];
 refused(()=>sourceContractData(duplicateRefs,c,items));
 const duplicateAssessments=structuredClone(p);duplicateAssessments.source_assessments[1]=duplicateAssessments.source_assessments[0];refused(()=>sourceContractData(duplicateAssessments,c,items));
 const duplicateMatrix=structuredClone(audit);duplicateMatrix.fact_audit[0].sources[1]=duplicateMatrix.fact_audit[0].sources[0];refused(()=>sourceContractData(duplicateMatrix,c,items,e));
});

test('audit owner references preserve bound identity despite independent publisher display variations',()=>{
 const{c,e,audit}=fixture('Associated Press'),catalog=ownerReferenceCatalog(c,items,e),schema=sourceContractSchema(c,items,e);
 const assessment=schema.properties.source_assessments.items;
 expect(assessment.properties).not.toHaveProperty('owner');expect(assessment.properties.owner_id.anyOf[0].enum).toEqual(catalog.map(o=>o.id));
 expect(assessment.required).toEqual(['source_id','role','publisher','owner_id','owner_verified','ownership_reason']);expect(assessment.additionalProperties).toBe(false);
 const ap=catalog.find(o=>o.claimedOwner==='associatedpress')!;expect(ap.source_ids).toEqual([audit.source_assessments[1].source_id]);
 for(const publisher of ['Associated Press','The Associated Press','AP']){
  const value=structuredClone(audit);value.source_assessments[1].publisher=publisher;
  const bound=sourceContractData(value,c,items,e),rows=bound.independent_sources as {url:string;owner:string;publisher:string}[];
  expect(rows[1]).toEqual({url:items[1].url,owner:'associatedpress',publisher});
  expect(positiveAudit(bound,e,new Map(rows.map(s=>[s.url,s.owner])),sourceObservations(c,items)).errors).toEqual([]);
 }
 expect(sourceContractSchema(c,items).properties.source_assessments.items.properties).toHaveProperty('owner');
 expect(JSON.stringify(schema)).not.toContain('"uniqueItems"');
});

test('owner catalog groups normalized claimed owners, binds IDs to the capture and never invents missing sources',()=>{
 const{c,e}=fixture(),third=sourceCatalog(c,items)[2];
 // Catalog grouping is correlation only; this deliberately modified DTO is not sealed approval evidence.
 const related={...e,sources:[{...e.sources[0],owner:'Owner 0'},{...e.sources[1],owner:'Owner-1'},{...items[2],owner:'OWNER 1'}]};
 const catalog=ownerReferenceCatalog(c,items,related);expect(catalog).toHaveLength(2);expect(catalog[1].source_ids).toEqual([sourceCatalog(c,items)[1].id,third.id]);
 expect(ownerReferenceCatalog(c,items,related)).toEqual(catalog);
 expect(ownerReferenceCatalog(capture(),items,related).map(o=>o.id)).not.toEqual(catalog.map(o=>o.id));
 refused(()=>ownerReferenceCatalog(JSON.parse(JSON.stringify(c)),items,e));
 refused(()=>ownerReferenceCatalog(createSourceCapture(items,items.map(s=>({url:s.url,text})),Date.now()-21*MINUTE_MS),items,e));
 refused(()=>ownerReferenceCatalog(c,[items[1],items[0]],e));
 for(const sources of [[...e.sources,{url:'https://foreign.example/source',text:'Foreign',owner:'foreign'}],[...e.sources,e.sources[0]],[{...e.sources[0],owner:' '},e.sources[1]]])refused(()=>ownerReferenceCatalog(c,items,{...e,sources}));
 const noPrimary=createSourceCapture(items,items.slice(1).map(s=>({url:s.url,text})));refused(()=>ownerReferenceCatalog(noPrimary,items,e));
});

test('foreign, missing, mixed, false and unknown owner verification cannot gain positive audit authority',()=>{
 const{c,e,audit}=fixture(),foreign=ownerReferenceCatalog(capture(),items,e)[0].id;
 for(const mutate of [(v:any)=>v.source_assessments[1].owner_id='foreign',(v:any)=>v.source_assessments[1].owner_id=foreign,(v:any)=>delete v.source_assessments[1].owner_id,(v:any)=>delete v.source_assessments[1].owner_verified,(v:any)=>v.source_assessments[1].owner='AP',(v:any)=>v.source_assessments[1].owner_verified='true',(v:any)=>v.source_assessments[1].ownership_reason='               ',(v:any)=>v.source_assessments[1].owner_id=null]){
  const value=structuredClone(audit);mutate(value);refused(()=>sourceContractData(value,c,items,e));
 }
 for(const owner_id of [audit.source_assessments[1].owner_id,null]){
  const value=structuredClone(audit);value.source_assessments[1].owner_verified=false;value.source_assessments[1].owner_id=owner_id;
  const bound=sourceContractData(value,c,items,e),rows=bound.independent_sources as {url:string;owner:string}[];
  expect(rows.map(s=>s.url)).toEqual([items[0].url]);
  expect(positiveAudit(bound,e,new Map(rows.map(s=>[s.url,s.owner])),sourceObservations(c,items),true).errors.length).toBeGreaterThan(0);
 }
 const first=structuredClone(audit);first.source_assessments[0].owner_verified=false;refused(()=>sourceContractData(first,c,items,e));
 const negative={...first,material_conditions_complete:false,primary_source_official:false,all_claims_cross_checked:false};negative.source_assessments[0].role='other';negative.source_assessments[0].owner_id=null;
 const bound=sourceContractData(negative,c,items,e),rows=bound.independent_sources as {url:string;owner:string}[];
 expect(bound.primary_source_official).toBe(false);expect(bound.material_conditions_complete).toBe(false);expect(rows.map(s=>s.url)).toEqual([items[1].url]);
 const result=positiveAudit(bound,e,new Map(rows.map(s=>[s.url,s.owner])),sourceObservations(c,items),true);expect(result.errors.length).toBeGreaterThan(0);expect(result.recollectionEligible).toBeUndefined();
});

test('a different known owner may be reported for a source but cannot bypass original owner binding or independence',()=>{
 const{c,e,audit}=fixture(),value=structuredClone(audit);
 value.source_assessments[1].owner_id=value.source_assessments[0].owner_id;
 const bound=sourceContractData(value,c,items,e),rows=bound.independent_sources as {url:string;owner:string}[];
 expect(rows).toHaveLength(2);expect(new Set(rows.map(s=>s.owner)).size).toBe(1);
 expect(blocking(verdictFrom(bound,[],{title:'Alpha opened a service',items,requireIndependentSources:true},captureRecords(c,items)).problems).length).toBeGreaterThan(0);
 const result=positiveAudit(bound,e,new Map(rows.map(s=>[s.url,s.owner])),sourceObservations(c,items),true);expect(result.errors.length).toBeGreaterThan(0);expect(result.recollectionEligible).toBeUndefined();expect(result.refined).toBeUndefined();
});
