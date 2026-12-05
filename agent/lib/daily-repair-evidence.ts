/** Positive, article-bound repair facts. Model output is data, never authority over URLs or IDs. */
import{createHash}from'node:crypto';
import{extractModelObject}from'./model-json.ts';
import{articlesFromResearch}from'./daily-research-content.ts';
import{plainInline}from'./delabs-text.ts';
import type{Checkable}from'./fact-check.ts';
import type{DraftArticle}from'./daily-draft-format.ts';

export interface RepairFact{id:string;text:string;sourceUrls:string[];required:boolean;event:boolean;}
export interface RepairEvidence{subjectHash:string;repairKey:string;eventDate:string;facts:RepairFact[];sources:{text:string;url:string;owner:string}[];}
const normalizeOwner=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const sha=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const keys=(v:unknown,expected:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(Object.keys(v).sort())===JSON.stringify([...expected].sort());
export const repairSubjectHash=(c:Checkable)=>sha({title:c.title,date:c.date,summary:c.summary,body:c.body,items:c.items,eventWindow:c.eventWindow,verificationProfile:c.verificationProfile??'news',requireEvent:c.requireEvent,requireIndependentSources:c.requireIndependentSources,priorPublications:c.priorPublications,requiredRepairFacts:c.requiredRepairFacts});
const day=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const factId=(f:Omit<RepairFact,'id'>)=>'fact-'+sha(f).slice(0,24);
const seal=(e:Omit<RepairEvidence,'repairKey'>)=>sha(e);

/** Owners come from the independent checker's opened, item-bound source table, never the writer. */
export function repairEvidenceFrom(parsed:Record<string,unknown>,c:Checkable,owners:ReadonlyMap<string,string>):RepairEvidence|undefined{
 if(!c.requestRepairEvidence||c.verificationProfile==='guide'||!c.requireEvent||!c.requireIndependentSources||!c.eventWindow||
  parsed.primary_source_official!==true||parsed.repair_same_event!==true||parsed.repair_coverage_complete!==true||parsed.repair_event_supported!==true)return;
 const date=parsed.repair_event_date;
 if(!day(date)||!day(c.eventWindow.from)||!day(c.eventWindow.to)||date<c.eventWindow.from||date>c.eventWindow.to)return;
 const rows=parsed.repair_facts;
 if(!Array.isArray(rows)||rows.length<3||rows.length>12||!owners.has(c.items?.[0]?.url??''))return;
 const facts:RepairFact[]=[],seen=new Set<string>(),articleUrls=new Set((c.items??[]).map(s=>s.url));
 for(const row of rows){
  if(!keys(row,['text','source_urls','required','event'])||typeof row.text!=='string'||row.text.trim().length<20||row.text.length>600||/[\p{Cc}\p{Cf}<>`*\[\]{}]/u.test(row.text)||typeof row.required!=='boolean'||typeof row.event!=='boolean'||!Array.isArray(row.source_urls)||row.source_urls.length<2||row.source_urls.length>4)return;
  const urls=row.source_urls as unknown[];
  if(urls.some(u=>typeof u!=='string'||!articleUrls.has(u)||!owners.has(u))||new Set(urls).size!==urls.length||urls.some(u=>!normalizeOwner(owners.get(u as string)??''))||new Set(urls.map(u=>normalizeOwner(owners.get(u as string)??''))).size<2)return;
  if(row.event&&(!row.required||!urls.includes(c.items?.[0]?.url??'')))return;
  const f={text:row.text.trim(),sourceUrls:urls as string[],required:row.required,event:row.event};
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
