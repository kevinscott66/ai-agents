/** Positive, article-bound repair facts. Model output is data, never authority over URLs or IDs. */
import{createHash}from'node:crypto';
import{extractModelObject}from'./model-json.ts';
import{articlesFromResearch}from'./daily-research-content.ts';
import{plainInline}from'./delabs-text.ts';
import type{Checkable}from'./fact-check.ts';
import type{DraftArticle}from'./daily-draft-format.ts';

export interface RepairFact{id:string;text:string;sourceUrls:string[];required:boolean;event:boolean;supports:{url:string;quote:string;snapshotHash:string;retrievedAt:string}[];}
export interface RepairEvidence{subjectHash:string;repairKey:string;eventDate:string;facts:RepairFact[];sources:{text:string;url:string;owner:string}[];parentKey?:string;}
const normalizeQuote=(s:string)=>s.normalize('NFKC').replace(/\s+/gu,' ').trim();
const normalizeOwner=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const sha=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const keys=(v:unknown,expected:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(Object.keys(v).sort())===JSON.stringify([...expected].sort());
export const repairSubjectHash=(c:Checkable)=>sha({title:c.title,date:c.date,summary:c.summary,body:c.body,items:c.items,authorshipSources:c.authorshipSources,eventWindow:c.eventWindow,verificationProfile:c.verificationProfile??'news',requireEvent:c.requireEvent,requireIndependentSources:c.requireIndependentSources,priorPublications:c.priorPublications,requiredRepairFacts:c.requiredRepairFacts,positiveFactsForAudit:c.positiveFactsForAudit,collectFactsFirst:c.collectFactsFirst});
const day=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const factId=(f:Omit<RepairFact,'id'>)=>'fact-'+sha(f).slice(0,24);
const seal=(e:Omit<RepairEvidence,'repairKey'>)=>sha(e);
/** Punctuation or splitting a wholly unsupported event cannot open research. */
function wholeEventUnsupported(text:string,fragments:{text:string}[]):boolean{
 const covered=new Uint8Array(text.length);
 for(const fragment of fragments){
  for(let at=text.indexOf(fragment.text);at>=0;at=text.indexOf(fragment.text,at+1))covered.fill(1,at,at+fragment.text.length);
 }
 const words=[...text.matchAll(/[\p{L}\p{N}]/gu)];
 return words.length>0&&words.every(m=>covered[m.index!]===1);
}

/** A global verdict cannot stand in for one row per exact fact and source snapshot. */
export function positiveAudit(parsed:Record<string,unknown>,e:RepairEvidence,owners:ReadonlyMap<string,string>,observations:ReadonlyMap<string,{text:string;retrievedAt:string}>,allowRefinement=false):{errors:string[];refined?:RepairEvidence;recollectionEligible?:true}{
 const errors:string[]=[],rows=parsed.fact_audit;
 if(parsed.fact_audit_key!==e.repairKey||typeof parsed.material_conditions_complete!=='boolean'||parsed.primary_source_official!==true||parsed.event_supported!==true||parsed.event_date!==e.eventDate||!Array.isArray(rows)||rows.length!==e.facts.length)return{errors:['Missing bound fact/source coverage, event or material conditions']};
 const {repairKey,...value}=e;
 if(seal(value)!==repairKey||!e.facts.every(({id,...f})=>id===factId(f)))return{errors:['Invalid evidence seal']};
 const recoveryAvailable=allowRefinement;
 if(!parsed.material_conditions_complete){errors.push('Missing bound fact/source coverage, event or material conditions');allowRefinement=false;}
 let eventCount=0,eventCoreSupported=true,eventPrimaryFull=false,nonEventFull=true,eventFragmentsValid=true;
 const eventFullOwners=new Set<string>(),eventPartialOwners=new Set<string>();
 const seen=new Set<string>(),removable=new Map<string,Set<string>>();let partial=false;
 for(const raw of rows){
  if(!keys(raw,['fact_id','sources'])||typeof raw.fact_id!=='string'||seen.has(raw.fact_id))return{errors:['Unknown or repeated audit fact']};
  const f=e.facts.find(f=>f.id===raw.fact_id);if(!f||!Array.isArray(raw.sources)||raw.sources.length!==f.supports.length)return{errors:['Incomplete audit source coverage']};
  seen.add(f.id);const urls=new Set<string>(),fragments=new Set<string>();
  if(f.event){eventCount++;if(!f.required)eventCoreSupported=false;}
  for(const s of raw.sources){
   if(!keys(s,['url','snapshot_hash','status','unsupported_fragments','reason'])||typeof s.url!=='string'||urls.has(s.url)||typeof s.reason!=='string'||s.reason.length<5||s.reason.length>1200||!Array.isArray(s.unsupported_fragments)||s.unsupported_fragments.length>8)return{errors:['Malformed source entailment row']};
   const bound=f.supports.find(b=>b.url===s.url),observed=observations.get(s.url),owner=e.sources.find(x=>x.url===s.url)?.owner;
   if(!bound||s.snapshot_hash!==bound.snapshotHash||!observed||sha(normalizeQuote(observed.text))!==bound.snapshotHash||!normalizeQuote(observed.text).includes(bound.quote)||normalizeOwner(owners.get(s.url)??'')!==owner)return{errors:['Source observation, snapshot or owner binding changed']};
   urls.add(s.url);
   if(!['full','partial','unsupported','contradicted','unknown'].includes(s.status)||s.status==='full'&&s.unsupported_fragments.length)return{errors:['Inconsistent source entailment status']};
   if(f.event){
    if(!['full','partial'].includes(s.status))eventCoreSupported=false;
    if(s.status==='partial'){
     if(!s.unsupported_fragments.length)eventFragmentsValid=false;
     eventPartialOwners.add(normalizeOwner(owner??''));
    }
    if(s.status==='full'){
     const normalizedOwner=normalizeOwner(owner??'');if(!normalizedOwner)eventCoreSupported=false;else eventFullOwners.add(normalizedOwner);
     if(s.url===e.sources[0]?.url)eventPrimaryFull=true;
    }
   }
   if(s.status!=='full'){
    if(!f.event)nonEventFull=false;
    partial=true;errors.push(f.id+': '+s.url+' '+s.status+' '+s.reason);
    if(s.status!=='partial'||!s.unsupported_fragments.length)allowRefinement=false;
   }
   for(const fragment of s.unsupported_fragments){
    if(!keys(fragment,['text','role'])||typeof fragment.text!=='string'||!fragment.text.trim()||fragment.text.length>300||!f.text.includes(fragment.text)||!['optional_detail','event_core','material_condition'].includes(fragment.role))return{errors:['Invalid unsupported fragment']};
    if(fragment.role!=='optional_detail')allowRefinement=false;
    if(f.event&&(fragment.role==='material_condition'||normalizeQuote(fragment.text)===normalizeQuote(f.text)))eventFragmentsValid=false;
    fragments.add(fragment.text);
   }
   if(f.event&&s.status==='partial'&&wholeEventUnsupported(f.text,s.unsupported_fragments))eventFragmentsValid=false;
  }
  if(fragments.size)removable.set(f.id,fragments);
 }
 // A partial event never passes. It may spend the existing one-shot research slot
 // only when the official event is full and every non-event claim is already full.
 // The new bundle still needs two FULL owners and an independent same-event audit.
 const partialEventResearch=parsed.material_conditions_complete===true&&nonEventFull&&eventFragmentsValid&&[...eventPartialOwners].some(owner=>owner&&!eventFullOwners.has(owner));
 const negative=()=>({errors,...(recoveryAvailable&&e.parentKey===undefined&&errors.length>0&&day(e.eventDate)&&eventCount===1&&eventCoreSupported&&eventPrimaryFull&&(eventFullOwners.size>=2||partialEventResearch)?{recollectionEligible:true as const}:{})});
 if(!partial&&!errors.length)return{errors};
 // Malformed refinement feedback cannot open a producer-recollection path either.
 const changes=parsed.fact_refinements;
 if(changes!==undefined&&(!Array.isArray(changes)||changes.length>e.facts.length||new Set(changes.map(r=>r?.fact_id)).size!==changes.length||changes.some(r=>!keys(r,['fact_id','text'])||typeof r.fact_id!=='string'||!e.facts.some(f=>f.id===r.fact_id)||typeof r.text!=='string'||r.text.length<20||r.text.length>600||/[\p{Cc}\p{Cf}<>`*\[\]{}]/u.test(r.text))))return{errors};
 if(!partial||!allowRefinement||!changes?.length)return negative();
 // Narrow only the exact identified optional fragments. Required non-event conditions stay verbatim.
 if(!allowRefinement||!Array.isArray(changes)||changes.length!==removable.size||!changes.length)return{errors};
 const updated=new Map<string,string>();
 for(const change of changes){
  if(!keys(change,['fact_id','text'])||typeof change.fact_id!=='string'||typeof change.text!=='string'||updated.has(change.fact_id))return{errors};
  const f=e.facts.find(f=>f.id===change.fact_id),fragments=removable.get(change.fact_id);
  if(!f||!fragments||f.required&&!f.event||change.text.length<20||change.text.length>600||/[\p{Cc}\p{Cf}<>`*\[\]{}]/u.test(change.text))return{errors};
  let reduced=f.text;for(const fragment of [...fragments].sort((a,b)=>b.length-a.length))reduced=reduced.replace(fragment,'');
  if(normalizeQuote(change.text)!==normalizeQuote(reduced)||normalizeQuote(change.text)===normalizeQuote(f.text))return{errors};
  updated.set(f.id,change.text.trim());
 }
 const facts=e.facts.map(({id,...f})=>{const next={...f,text:updated.get(id)??f.text};return{id:factId(next),...next};});
 const next={subjectHash:e.subjectHash,eventDate:e.eventDate,sources:e.sources,facts,parentKey:e.repairKey};
 return{errors,refined:{...next,repairKey:seal(next)}};
}

/** Owners come from the independent checker's opened, item-bound source table, never the writer. */
export function repairEvidenceFrom(parsed:Record<string,unknown>,c:Checkable,owners:ReadonlyMap<string,string>,observations:ReadonlyMap<string,{text:string;retrievedAt:string}>=new Map()):RepairEvidence|undefined{
 if(!c.requestRepairEvidence||c.verificationProfile==='guide'||!c.requireEvent||!c.requireIndependentSources||!c.eventWindow||
  parsed.primary_source_official!==true||parsed.repair_same_event!==true||parsed.repair_coverage_complete!==true||parsed.repair_event_supported!==true)return;
 const date=parsed.repair_event_date;
 if(!day(date)||!day(c.eventWindow.from)||!day(c.eventWindow.to)||date<c.eventWindow.from||date>c.eventWindow.to)return;
 const rows=parsed.repair_facts;
 if(!Array.isArray(rows)||rows.length<3||rows.length>12||!owners.has(c.items?.[0]?.url??''))return;
 const facts:RepairFact[]=[],seen=new Set<string>(),articleUrls=new Set((c.items??[]).map(s=>s.url));
 for(const row of rows){
  if(!keys(row,['text','source_urls','required','event','supports'])||typeof row.text!=='string'||row.text.trim().length<20||row.text.length>600||/[\p{Cc}\p{Cf}<>`*\[\]{}]/u.test(row.text)||typeof row.required!=='boolean'||typeof row.event!=='boolean'||!Array.isArray(row.source_urls)||row.source_urls.length<2||row.source_urls.length>4)return;
  const urls=row.source_urls as unknown[];
  if(urls.some(u=>typeof u!=='string'||!articleUrls.has(u)||!owners.has(u))||new Set(urls).size!==urls.length||urls.some(u=>!normalizeOwner(owners.get(u as string)??''))||new Set(urls.map(u=>normalizeOwner(owners.get(u as string)??''))).size<2)return;
  if(row.event&&(!row.required||!urls.includes(c.items?.[0]?.url??'')))return;
  if(!Array.isArray(row.supports)||row.supports.length!==urls.length)return;
  const supports:{url:string;quote:string;snapshotHash:string;retrievedAt:string}[]=[],supported=new Set<string>();
  for(const record of row.supports){
   if(!keys(record,['url','quote'])||typeof record.url!=='string'||!urls.includes(record.url)||supported.has(record.url)||typeof record.quote!=='string')return;
   const observation=observations.get(record.url),quote=normalizeQuote(record.quote);
   if(!observation||quote.length<30||quote.length>600||!Number.isFinite(Date.parse(observation.retrievedAt))||!normalizeQuote(observation.text).includes(quote))return;
   supported.add(record.url);supports.push({url:record.url,quote,snapshotHash:sha(normalizeQuote(observation.text)),retrievedAt:observation.retrievedAt});
  }
  const f={text:row.text.trim(),sourceUrls:urls as string[],required:row.required,event:row.event,supports};
  if(seen.has(f.text.normalize('NFKC').toLowerCase()))return;seen.add(f.text.normalize('NFKC').toLowerCase());facts.push({id:factId(f),...f});
 }
 if(facts.filter(f=>f.event).length!==1)return;
 const used=new Set(facts.flatMap(f=>f.sourceUrls));
 const sources=(c.items??[]).filter(s=>used.has(s.url)).map(s=>({...s,owner:normalizeOwner(owners.get(s.url)!)}));
 if(sources.length<2||sources.length>4||sources[0]?.url!==c.items?.[0]?.url)return;
 const value={subjectHash:repairSubjectHash(c),eventDate:date,facts,sources};return{...value,repairKey:seal(value)};
}

export function evidenceMatches(c:Checkable,e:RepairEvidence):boolean{
 const {repairKey,...value}=e;return repairSubjectHash(c)===e.subjectHash&&seal(value)===repairKey&&e.facts.every(({id,...f})=>id===factId(f));
}
export function repairWriterInput(c:Checkable,e:RepairEvidence){
 if(!evidenceMatches(c,e))throw Error('Repair evidence subject or contents changed');
 return{repairKey:e.repairKey,date:e.eventDate,sources:e.sources,facts:e.facts.map(({id,text,required,event})=>({id,text,required,event}))};
}
const numericTokens=(s:string)=>new Set((s.normalize('NFKC').match(/\d+(?:[ \u00a0\u202f]\d{3})*(?:[.,]\d+)?/gu)??[]).map(t=>t.replace(/[ \u00a0\u202f]/g,'').replace(',','.').replace(/^0+(?=\d)/,'')));

/** This structural guard does not prove a paraphrase: the complete final factual check is mandatory. */
export function repairedArticle(entry:unknown,c:Checkable,e:RepairEvidence):DraftArticle{
 if(!evidenceMatches(c,e)||!keys(entry,['repairKey','usedFactIds','title','summary','body']))throw Error('Invalid bound repair schema');
 const r=entry as Record<string,any>;
 if(r.repairKey!==e.repairKey||!Array.isArray(r.usedFactIds)||r.usedFactIds.length<1||r.usedFactIds.length>e.facts.length||new Set(r.usedFactIds).size!==r.usedFactIds.length)throw Error('Unknown or repeated repair facts');
 const used=e.facts.filter(f=>r.usedFactIds.includes(f.id));
 if(used.length!==r.usedFactIds.length||e.facts.some(f=>f.required&&!r.usedFactIds.includes(f.id)))throw Error('Missing required or unknown repair fact');
 if(['title','summary','body'].some(k=>typeof r[k]!=='string'||r[k].length>5000))throw Error('Repair copy must be bounded strings');
 const copy=[r.title,r.summary,r.body].join('\n');
 if(/[<>`]|\|\||__|~~/u.test(copy))throw Error('Repair copy contains unsupported formatting');
 const urls=new Set(e.sources.map(s=>s.url));
 for(const m of copy.matchAll(/\[[^\]]+\]\(([^)]+)\)/g))if(!urls.has(m[1]))throw Error('Repair invented a source link');
 for(const m of copy.matchAll(/https?:\/\/[^\s)<>]+/g))if(!urls.has(m[0]))throw Error('Repair invented a source URL');
 const text=plainInline(copy.replace(/\[[^\]]+\]\([^)]+\)/g,m=>m.slice(1,m.indexOf(']'))));
 const allowed=numericTokens(used.map(f=>f.text).join('\n')+'\n'+e.eventDate+'\n'+e.eventDate.split('-').map(x=>String(Number(x))).join(' '));
 const missing=[...numericTokens(text)].filter(n=>!allowed.has(n));if(missing.length)throw Error('Repair invented an unapproved number: '+missing.join(','));
 return articlesFromResearch({articles:[{title:r.title,summary:r.summary,body:r.body,date:e.eventDate,items:e.sources} ]})[0];
}
export function repairEntries(raw:string):unknown[]{
 if(raw.length>48000)throw Error('Repair response too large');const v=extractModelObject(raw);
 if(!keys(v,['articles'])||!Array.isArray(v.articles)||v.articles.length>4)throw Error('Invalid repair response');return v.articles;
}


/** A format response cannot replace already valid fields, source/date or fact selection. */
export function applyRepairFormatPatch(base:unknown,patch:unknown,fields:readonly string[]):unknown{
 if(!keys(base,['repairKey','usedFactIds','title','summary','body'])||!keys(patch,['repairKey','fields']))throw Error('Invalid format patch schema');
 const b=base as Record<string,unknown>,p=patch as Record<string,unknown>;
 const names=[...new Set(fields)];
 if(!names.length||names.some(k=>!['title','summary','body'].includes(k))||p.repairKey!==b.repairKey||!keys(p.fields,names))throw Error('Format patch changed its authority');
 const values=p.fields as Record<string,unknown>;
 if(names.some(k=>typeof values[k]!=='string'||(values[k]as string).length>5000))throw Error('Format patch must contain bounded strings');
 return{...b,...values};
}
