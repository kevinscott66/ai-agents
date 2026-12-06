/** Strict model DTOs. IDs bind observations; roles and schemas never prove entailment. */
import{createHash}from'node:crypto';
import{captureRecords,sourceCatalog,SourceEvidenceError,type SourceCapture}from'./daily-source-capture.ts';
import type{RepairEvidence}from'./daily-repair-evidence.ts';
type Schema=Record<string,any>;
const fail=(code='invalid_source_contract'):never=>{throw new SourceEvidenceError(code);};
const object=(properties:Record<string,Schema>):Schema=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const string=(minLength=0,maxLength=600):Schema=>({type:'string',minLength,maxLength});
const enumeration=(values:readonly string[]):Schema=>values.length?{type:'string',enum:[...values]}:{type:'null'};
const nullable=(schema:Schema):Schema=>({anyOf:[schema,{type:'null'}]});
const array=(items:Schema,minItems:number,maxItems:number):Schema=>({type:'array',items,minItems,maxItems});
const boolean:Schema={type:'boolean'};
const statuses=['full','partial','unsupported','contradicted','unknown'];
const roles=['optional_detail','event_core','material_condition'];
const normalizedOwner=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
function context(capture:SourceCapture,items:{url:string}[]){
 const records=captureRecords(capture,items),sources=sourceCatalog(capture,items);
 if(!sources.length)fail();
 const sourceById=new Map(sources.map(s=>[s.id,s.url]));
 const sourceByUrl=new Map(sources.map(s=>[s.url,s.id]));
 const media=[...new Set(records.flatMap(r=>(r.media??[]).map(m=>m.url)))];
 return{sources,sourceById,sourceByUrl,media,passages:capture.passages.filter(p=>sourceByUrl.has(p.url))};
}
/** These are previously claimed identities to independently verify, never ownership proof. */
export function ownerReferenceCatalog(capture:SourceCapture,items:{url:string}[],evidence:RepairEvidence):{id:string;claimedOwner:string;source_ids:string[]}[]{
 const ctx=context(capture,items),groups=new Map<string,{id:string;claimedOwner:string;source_ids:string[]}>(),seen=new Set<string>();
 if(!Array.isArray(evidence.sources)||evidence.sources[0]?.url!==items[0]?.url)fail('invalid_owner_binding');
 for(const source of evidence.sources){
  const sourceId=ctx.sourceByUrl.get(source.url)??fail('invalid_owner_binding'),owner=typeof source.owner==='string'?normalizedOwner(source.owner):'';
  if(!owner||seen.has(source.url))fail('invalid_owner_binding');seen.add(source.url);
  let group=groups.get(owner);
  if(!group){group={id:'owner-'+createHash('sha256').update(JSON.stringify({capture_key:capture.key,owner})).digest('hex').slice(0,24),claimedOwner:owner,source_ids:[]};groups.set(owner,group);}
  group.source_ids.push(sourceId);
 }
 if(!groups.size)fail('invalid_owner_binding');return[...groups.values()];
}
/** No legacy source URLs/hashes are requested from the model. Media URLs are captured enums. */
export function sourceContractSchema(capture:SourceCapture,items:{url:string}[],evidence?:RepairEvidence):Schema{
 const ctx=context(capture,items),ids=ctx.sources.map(s=>s.id),id=enumeration(ids);
 const properties:Record<string,Schema>={
  capture_key:enumeration([capture.key]),
  problems:array(object({claim:string(0,600),issue:string(1,3500),severity:enumeration(['block','warn']),where:nullable(string(0,40))}),0,40),
  source_assessments:array(object({source_id:id,role:enumeration(['official','independent','other']),publisher:string(1,200),owner:string(1,200)}),ids.length,ids.length),
  sources_opened:array(id,0,ids.length),
  media_review:array(ctx.media.length?object({url:enumeration(ctx.media),status:enumeration(['inspected','text_sufficient','unavailable']),reason:string(10,1200)}):{type:'null'},0,ctx.media.length),
  primary_source_official:boolean,all_claims_cross_checked:boolean,event_supported:boolean,event_date:nullable({type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}),
  event_evidence_source_id:nullable(id),event_novel:boolean,novelty_evidence_source_id:nullable(id),
 };
 if(!evidence){
  Object.assign(properties,{repair_same_event:boolean,repair_coverage_complete:boolean,repair_event_supported:boolean,repair_event_date:nullable({type:'string',pattern:'^\\d{4}-\\d{2}-\\d{2}$'}),
   repair_facts:array(object({text:string(20,600),required:boolean,event:boolean,passage_ids:array(enumeration(ctx.passages.map(p=>p.id)),2,4)}),0,12)});
 }else{
  const ownerIds=ownerReferenceCatalog(capture,items,evidence).map(o=>o.id);
  properties.source_assessments=array(object({source_id:id,role:enumeration(['official','independent','other']),publisher:string(1,200),owner_id:nullable(enumeration(ownerIds)),owner_verified:boolean,ownership_reason:string(15,600)}),ids.length,ids.length);
  if(!Array.isArray(evidence.facts)||evidence.facts.length<3||evidence.facts.length>12)fail('invalid_audit_binding');
  const branches=evidence.facts.map(f=>{
   if(typeof f.id!=='string'||!Array.isArray(f.supports)||f.supports.length<2||f.supports.length>4)fail('invalid_audit_binding');
   const supportIds=f.supports.map(s=>ctx.sourceByUrl.get(s.url)??fail('invalid_audit_binding'));
   if(new Set(supportIds).size!==supportIds.length)fail('invalid_audit_binding');
   return object({fact_id:enumeration([f.id]),sources:array(object({source_id:enumeration(supportIds),status:enumeration(statuses),unsupported_fragments:array(object({text:string(1,300),role:enumeration(roles)}),0,8),reason:string(5,1200)}),0,supportIds.length)});
  });
  Object.assign(properties,{fact_audit_key:enumeration([evidence.repairKey]),material_conditions_complete:boolean,fact_audit:array({anyOf:branches},0,evidence.facts.length),fact_refinements:array(object({fact_id:enumeration(evidence.facts.map(f=>f.id)),text:string(20,600)}),0,evidence.facts.length)});
 }
 return object(properties);
}

/** Validate the generated schema subset locally too: CLI constraints are not a trust boundary. */
function matches(s:Schema,v:any):boolean{
 if(s.anyOf&&!s.anyOf.some((x:Schema)=>matches(x,v)))return false;
 if(Object.hasOwn(s,'const')&&v!==s.const||s.enum&&!s.enum.includes(v))return false;
 if(s.type==='null')return v===null;
 if(s.type==='boolean')return typeof v==='boolean';
 if(s.type==='string')return typeof v==='string'&&(s.minLength===undefined||v.length>=s.minLength)&&(s.maxLength===undefined||v.length<=s.maxLength)&&(!s.pattern||new RegExp(s.pattern,'u').test(v));
 if(s.type==='array')return Array.isArray(v)&&v.length>=s.minItems&&v.length<=s.maxItems&&(!s.uniqueItems||new Set(v).size===v.length)&&v.every(x=>matches(s.items,x));
 if(s.type==='object')return !!v&&typeof v==='object'&&!Array.isArray(v)&&(s.required??[]).every((k:string)=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>Object.hasOwn(s.properties??{},k)?matches(s.properties[k],v[k]):s.additionalProperties!==false);
 return true;
}
/** Translate only validated controller IDs; existing validators own all factual postconditions. */
export function sourceContractData(parsed:Record<string,unknown>,capture:SourceCapture,items:{url:string}[],evidence?:RepairEvidence):Record<string,unknown>{
 const schema=sourceContractSchema(capture,items,evidence),ctx=context(capture,items);
 const ownerById=new Map(evidence?ownerReferenceCatalog(capture,items,evidence).map(o=>[o.id,o.claimedOwner]):[]);
 // Parent extends the audit schema with a quality contract; it validates its semantics separately.
 const local=evidence?{...schema,properties:{...schema.properties,editorial_sufficiency:{},parent_condition_audit:{}}}:schema;
 if(!matches(local,parsed))fail();
 const p=parsed as Record<string,any>,assessed=new Map<string,any>();
 if(new Set(p.sources_opened).size!==p.sources_opened.length)fail();
 for(const row of p.source_assessments){
  if(assessed.has(row.source_id)||!row.publisher.trim()||(!evidence&&!row.owner.trim()))fail('source_assessment_coverage');
  if(evidence&&(row.ownership_reason.trim().length<15||row.owner_verified&&row.owner_id===null))fail('invalid_owner_binding');
  assessed.set(row.source_id,row);
 }
 if(assessed.size!==ctx.sources.length||ctx.sources.some(s=>!assessed.has(s.id)))fail('source_assessment_coverage');
 const positive=p.primary_source_official===true&&(evidence?p.material_conditions_complete===true:p.repair_coverage_complete===true);
 const primary=ctx.sources.find(s=>s.url===items[0]?.url);
 if(positive&&(!primary||assessed.get(primary.id)?.role!=='official'||evidence&&(!assessed.get(primary.id)?.owner_verified||!ownerById.has(assessed.get(primary.id)?.owner_id))))fail('first_official_assessment');
 if((p.event_supported||p.repair_event_supported)&&p.event_evidence_source_id===null||p.event_novel&&p.novelty_evidence_source_id===null)fail('invalid_event_binding');
 const result:Record<string,unknown>={...p,independent_sources:p.source_assessments.filter((s:any)=>s.role!=='other'&&(!evidence||s.owner_verified&&ownerById.has(s.owner_id))).map((s:any)=>({url:ctx.sourceById.get(s.source_id)!,publisher:s.publisher,owner:evidence?ownerById.get(s.owner_id)!:s.owner})),
  sources_opened:p.sources_opened.map((id:string)=>ctx.sourceById.get(id)!),event_evidence_url:p.event_evidence_source_id===null?null:ctx.sourceById.get(p.event_evidence_source_id)!,novelty_evidence_url:p.novelty_evidence_source_id===null?null:ctx.sourceById.get(p.novelty_evidence_source_id)!};
 delete result.source_assessments;delete result.event_evidence_source_id;delete result.novelty_evidence_source_id;
 if(!evidence){
  const passages=new Map(ctx.passages.map(p=>[p.id,p]));
  for(const f of p.repair_facts)if(new Set(f.passage_ids.map((id:string)=>passages.get(id)!.url)).size!==f.passage_ids.length)fail('invalid_fact_binding');
 }else{
  const seen=new Set<string>();
  result.fact_audit=p.fact_audit.map((row:any)=>{
   if(seen.has(row.fact_id))fail('invalid_audit_binding');seen.add(row.fact_id);
   const f=evidence.facts.find(f=>f.id===row.fact_id)!,seenSources=new Set<string>();
   return{fact_id:row.fact_id,sources:row.sources.map((s:any)=>{
    if(seenSources.has(s.source_id))fail('invalid_audit_binding');seenSources.add(s.source_id);
    const url=ctx.sourceById.get(s.source_id)!,support=f.supports.find(x=>x.url===url)??fail('invalid_audit_binding');
    return{url,snapshot_hash:support.snapshotHash,status:s.status,unsupported_fragments:s.unsupported_fragments.map((x:any)=>({...x})),reason:s.reason};
   })};
  });
  if(new Set(p.fact_refinements.map((f:any)=>f.fact_id)).size!==p.fact_refinements.length)fail('invalid_audit_binding');
 }
 return result;
}
