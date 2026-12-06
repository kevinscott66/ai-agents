import{expect,test}from'bun:test';
import{createSourceCapture,captureRecords,sourceCatalog,sourceFactRows,sourceObservations,SourceEvidenceError}from'../lib/daily-source-capture.ts';
import{sourceContractSchema,sourceContractData}from'../lib/daily-source-contract.ts';
import{repairEvidenceFrom,positiveAudit}from'../lib/daily-repair-evidence.ts';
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
function fixture(){
 const c=capture(),p=collection(c),subject:Checkable={title:'Alpha открыла сервис',date,items,requireEvent:true,requireIndependentSources:true,requestRepairEvidence:true,eventWindow:{from:date,to:date}};
 const normalized=sourceContractData(p,c,items),old=sourceFactRows(normalized,c),owners=new Map((normalized.independent_sources as any[]).map(s=>[s.url,s.owner]));
 const e=repairEvidenceFrom(old,subject,owners,sourceObservations(c,items))!;
 const ids=new Map(sourceCatalog(c,items).map(s=>[s.url,s.id]));
 const audit={...common(c),fact_audit_key:e.repairKey,material_conditions_complete:true,fact_refinements:[],fact_audit:e.facts.map(f=>({fact_id:f.id,sources:f.supports.map(s=>({source_id:ids.get(s.url)!,status:'full',unsupported_fragments:[],reason:'The source confirms the entire fixture fact.'}))}))};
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
