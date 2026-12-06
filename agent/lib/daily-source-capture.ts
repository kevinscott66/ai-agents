/** Controller-owned, short-lived observations. Raw source text remains untrusted evidence. */
import {createHash,randomUUID} from 'node:crypto';
import {MINUTE_MS} from './time-constants.ts';
import type {ReadSource} from './fact-check.ts';
import{authorityRequests,type AuthorityRecord}from'./editorial-authority.ts';

export type SourceCapture={readonly key:string;readonly observedAt:string;readonly records:ReadSource[];readonly authorityRecords:AuthorityRecord[];readonly passages:{id:string;url:string;text:string}[]};
export class SourceEvidenceError extends Error {
 constructor(readonly code:string){super('Source evidence rejected ['+code+']');this.name='SourceEvidenceError';}
}
const trusted=new WeakSet<object>();
const CAPTURE_TTL_MS=20*MINUTE_MS;
const bindings=new WeakMap<object,{urls:readonly string[];at:number}>();
const sha=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const normalized=(s:string)=>s.normalize('NFKC').replace(/\s+/gu,' ').trim();
const stripped=(s:string)=>s.replace(/^Fetched URL:[^\n]*\n/,'').split('\nPage anchor hrefs')[0].replace(/^Запись @[^\n]*\n/,'');
const reject=(code:string):never=>{throw new SourceEvidenceError(code);};
const exactKeys=(v:unknown,names:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(Object.keys(v).sort())===JSON.stringify([...names].sort());
function itemUrls(items:{url:string}[]):string[]{
 if(!Array.isArray(items)||!items.length||items.some(x=>!x||typeof x.url!=='string'||!x.url.trim()))return reject('changed_binding');
 const urls=items.map(x=>x.url);if(new Set(urls).size!==urls.length)return reject('changed_binding');return urls;
}
function copyRecord(r:ReadSource):ReadSource {
 if(!r||typeof r.url!=='string'||typeof r.text!=='string'||!r.text.isWellFormed()||r.media!==undefined&&(!Array.isArray(r.media)||r.media.some(m=>!m||typeof m.url!=='string'||!['image','video'].includes(m.type)||m.alt!==undefined&&typeof m.alt!=='string')))return reject('invalid_capture');
 return{url:r.url,text:r.text,...(r.media?{media:r.media.map(m=>({...m}))}:{})};
}
function check(capture:SourceCapture,items:{url:string}[],now:number){
 if(!capture||typeof capture!=='object'||!trusted.has(capture))return reject('forged_capture');
 const binding=bindings.get(capture)!;
 if(!Number.isFinite(now))return reject('invalid_capture');
 if(now<binding.at)return reject('future_capture');
 if(now-binding.at>CAPTURE_TTL_MS)return reject('expired_capture');
 const urls=itemUrls(items);
 if(urls[0]!==binding.urls[0]||urls.some(url=>!binding.urls.includes(url)))return reject('changed_binding');
 return binding;
}
/** Code-unit bounds preserve surrogate pairs; overlap retains boundary context. */
function chunks(text:string):string[]{
 const out:string[]=[];let start=0;
 while(start<text.length){
  let end=Math.min(text.length,start+600);
  if(end<text.length){
   if(/[\uD800-\uDBFF]/u.test(text[end-1])&&/[\uDC00-\uDFFF]/u.test(text[end]))end--;
   const prefix=text.slice(start,end),sentences=[...prefix.matchAll(/[.!?…](?=\s)/gu)];
   const sentence=sentences.at(-1);const space=text.lastIndexOf(' ',end);
   if(sentence&&sentence.index!>=300)end=start+sentence.index!+1;
   else if(space>=start+300)end=space;
  }
  const piece=text.slice(start,end).trim();if(piece.length>=30)out.push(piece);
  if(end===text.length)break;
  let next=Math.max(start+1,end-120);
  if(/[\uDC00-\uDFFF]/u.test(text[next])&&/[\uD800-\uDBFF]/u.test(text[next-1]))next--;
  const space=text.lastIndexOf(' ',next);if(space>start)next=space+1;
  start=next;
 }
 return out;
}

/** Internal factory only: its existence does not establish source authorship or entailment. */
export function createSourceCapture(items:{url:string}[],read:ReadSource[],now=Date.now(),authority:AuthorityRecord[]=[]):SourceCapture {
 const urls=itemUrls(items);if(!Number.isFinite(now)||!Array.isArray(read))return reject('invalid_capture');
 let observedAt:string;try{observedAt=new Date(now).toISOString();}catch{return reject('invalid_capture');}
 const records:ReadSource[]=[],seen=new Map<string,string>();
 for(const raw of read){
  const record=copyRecord(raw);if(!urls.includes(record.url))return reject('changed_binding');
  const value=JSON.stringify(record),old=seen.get(record.url);
  if(old!==undefined){if(old!==value)return reject('changed_binding');continue;}
  seen.set(record.url,value);records.push(record);
 }
 if(!Array.isArray(authority)||authority.length>4)return reject('invalid_authority_capture');
 const requests=authorityRequests(authority.map(r=>({sourceUrl:r.sourceUrl,url:r.url})),items);
 const authorityRecords=authority.map((r,i)=>{
  if(!exactKeys(r,['sourceUrl','url','text'])||r.url!==requests[i].url||typeof r.text!=='string'||!r.text.isWellFormed()||r.text.length>85000||urls.includes(r.url))return reject('invalid_authority_capture');
  return{sourceUrl:r.sourceUrl,url:r.url,text:r.text};
 });
 const key=sha({nonce:randomUUID(),urls,observedAt,records,authorityRecords});
 const passages=records.flatMap(r=>chunks(normalized(stripped(r.text))).map((text,index)=>({id:'passage-'+sha([key,r.url,index,text]).slice(0,24),url:r.url,text})));
 for(const r of records){if(r.media){r.media.forEach(Object.freeze);Object.freeze(r.media);}Object.freeze(r);}
 passages.forEach(Object.freeze);Object.freeze(records);Object.freeze(passages);
 authorityRecords.forEach(Object.freeze);Object.freeze(authorityRecords);
 const capture=Object.freeze({key,observedAt,records,passages,authorityRecords});
 trusted.add(capture);bindings.set(capture,{urls:Object.freeze([...urls]),at:now});return capture;
}
/** Return isolated full records only for the current subset, preserving the original primary URL. */
export function captureRecords(capture:SourceCapture,items:{url:string}[],now=Date.now()):ReadSource[]{
 check(capture,items,now);const urls=new Set(items.map(x=>x.url));return capture.records.filter(r=>urls.has(r.url)).map(copyRecord);
}
/** Authorship pages never become story records, passages or event/source IDs. */
export function captureAuthorityRecords(capture:SourceCapture,items:{url:string}[],now=Date.now()):AuthorityRecord[]{
 check(capture,items,now);const urls=new Set(items.map(x=>x.url));
 return capture.authorityRecords.filter(r=>urls.has(r.sourceUrl)).map(r=>({...r}));
}
/** Remaining lifetime of the original observation; never renews its timestamp or trust. */
export function captureRemainingMs(capture:SourceCapture,items:{url:string}[],now=Date.now()):number{
 return CAPTURE_TTL_MS-(now-check(capture,items,now).at);
}
export function sourceObservations(capture:SourceCapture,items:{url:string}[]):Map<string,{text:string;retrievedAt:string}>{
 return new Map(captureRecords(capture,items).map(r=>[r.url,{text:normalized(stripped(r.text)),retrievedAt:capture.observedAt}]));
}
/** Identity references exist only for actually captured records in the bound current subset. */
export function sourceCatalog(capture:SourceCapture,items:{url:string}[]):{id:string;url:string}[]{
 return captureRecords(capture,items).map(r=>({id:'source-'+sha([capture.key,r.url]).slice(0,24),url:r.url}));
}
/** Resolve controller identities, never transport-canonical aliases or model-provided authorship. */
export function sourceBindingRows(parsed:Record<string,unknown>,capture:SourceCapture,items:{url:string}[]):Record<string,unknown>{
 const catalog=sourceCatalog(capture,items),byId=new Map(catalog.map(s=>[s.id,s.url])),urls=new Set(catalog.map(s=>s.url));
 if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)||!Array.isArray(parsed.independent_sources))return reject('invalid_source_rows');
 if(Object.hasOwn(parsed,'capture_key')&&parsed.capture_key!==capture.key)return reject('foreign_source');
 const resolve=(id:unknown,url:unknown,hasId:boolean,hasUrl:boolean):string=>{
  if(hasId){
   if(typeof id!=='string'||!byId.has(id))return reject('foreign_source');
   const exact=byId.get(id)!;
   if(hasUrl&&url!==exact)return reject('conflicting_source');return exact;
  }
  if(typeof url!=='string')return reject('invalid_source_rows');
  if(!urls.has(url))return reject('foreign_source');return url;
 };
 const independent_sources=parsed.independent_sources.map(raw=>{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return reject('invalid_source_rows');
  const {source_id,...row}=raw;
  return{...row,url:resolve(source_id,raw.url,Object.hasOwn(raw,'source_id'),Object.hasOwn(raw,'url'))};
 });
 const value:Record<string,unknown>={...parsed,independent_sources};
 for(const [idField,urlField]of [['event_evidence_source_id','event_evidence_url'],['novelty_evidence_source_id','novelty_evidence_url']]as const){
  const hasId=Object.hasOwn(parsed,idField),hasUrl=Object.hasOwn(parsed,urlField);
  if(hasId||typeof parsed[urlField]==='string')value[urlField]=resolve(parsed[idField],parsed[urlField],hasId,hasUrl);
  delete value[idField];
 }
 return value;
}
/** Model references choose literal controller passages; they cannot supply a quote or snapshot hash. */
export function sourceFactRows(parsed:Record<string,unknown>,capture:SourceCapture):Record<string,unknown>{
 if(!capture||typeof capture!=='object'||!trusted.has(capture))return reject('forged_capture');
 check(capture,bindings.get(capture)!.urls.map(url=>({url})),Date.now());
 if(!parsed||parsed.capture_key!==capture.key||!Array.isArray(parsed.repair_facts)||parsed.repair_facts.length<3||parsed.repair_facts.length>12)return reject('invalid_fact_rows');
 const passages=new Map(capture.passages.map(p=>[p.id,p]));
 const repair_facts=parsed.repair_facts.map(row=>{
  if(!exactKeys(row,['text','required','event','passage_ids'])||typeof row.text!=='string'||row.text.trim().length<20||row.text.length>600||typeof row.required!=='boolean'||typeof row.event!=='boolean'||!Array.isArray(row.passage_ids)||row.passage_ids.length<2||row.passage_ids.length>4)return reject('invalid_fact_rows');
  const ids=row.passage_ids as unknown[];if(ids.some(id=>typeof id!=='string'))return reject('foreign_passage');
  if(new Set(ids).size!==ids.length)return reject('duplicate_passage');
  const selected=ids.map(id=>passages.get(id as string)??reject('foreign_passage'));
  if(new Set(selected.map(p=>p.url)).size!==selected.length)return reject('duplicate_passage');
  return{text:row.text,required:row.required,event:row.event,source_urls:selected.map(p=>p.url),supports:selected.map(p=>({url:p.url,quote:p.text}))};
 });
 return{...parsed,repair_facts};
}
