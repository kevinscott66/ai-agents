import{authorityRequests}from'./editorial-authority.ts';
/** Derived, unpublished news only. Caller owns the existing draft/research lock.
 * Every loaded candidate must receive a fresh independent check before selection. */
import{lstatSync,readFileSync,mkdirSync,writeFileSync,renameSync,unlinkSync,existsSync,openSync,closeSync,fsyncSync}from'node:fs';
import{dirname}from'node:path';
import{randomUUID}from'node:crypto';
import{DAY_MS}from'./time-constants.ts';
import{articleEvidenceHash}from'./channel-articles.mjs';
import{dailyAdmissionErrors}from'./daily-admission.ts';
import{blockedFetchReason}from'./sdk-web-guard.ts';
import type{DraftArticle}from'./daily-draft-format.ts';
export const CANDIDATE_POLICY='daily-news-atomic-v1';
export const CANDIDATE_LIMIT=12;
const MAX_BYTES=512*1024,MAX_AGE=2*DAY_MS;
export class CandidateCacheError extends Error{}
const day=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export function cacheableCandidate(value:unknown,now:number):value is DraftArticle{
 try{
  const a=value as DraftArticle;authorityRequests(a?.authorshipSources,a?.items??[]);const r=a?.siteReview,at=Date.parse(r?.checkedAt??'');
  return !!a&&!a.siteId&&day(a.date)&&a.date>=new Date(now-DAY_MS).toISOString().slice(0,10)&&a.date<=new Date(now).toISOString().slice(0,10)&&
   (a.emoji===undefined||(typeof a.emoji==='string'&&a.emoji.length<=16))&&typeof a.title==='string'&&typeof a.summary==='string'&&typeof a.body==='string'&&Array.isArray(a.items)&&a.items.length>=2&&a.items.length<=4&&
   a.items.every(s=>typeof s?.text==='string'&&s.text.length<=1000&&typeof s.url==='string'&&s.url.length<=2048&&!blockedFetchReason(s.url))&&
   dailyAdmissionErrors(a).length===0&&r?.version===1&&r.hash===articleEvidenceHash(a)&&r.independent===true&&r.freshEvent===true&&
   Number.isInteger(r.opened)&&r.opened>=2&&Number.isFinite(at)&&at<=now&&now-at<=MAX_AGE;
 }catch{return false;}
}
const sourceKey=(a:DraftArticle)=>{const u=new URL(a.items[0].url);u.hash='';return u.href;};
function copy(a:DraftArticle):DraftArticle{
 return{title:a.title,date:a.date,summary:a.summary,body:a.body,items:a.items.map(s=>({text:s.text,url:s.url})),sourceCount:a.items.length,
  ...(a.authorshipSources?.length?{authorshipSources:authorityRequests(a.authorshipSources,a.items)}:{}),...(a.emoji?{emoji:a.emoji}:{}),siteReview:{version:1,hash:a.siteReview!.hash,checkedAt:a.siteReview!.checkedAt,opened:a.siteReview!.opened,independent:true,freshEvent:true}};
}
/** Malformed derived state is preserved privately once, then starts empty; never a publication receipt. */
export function loadCandidates(path:string,now=Date.now()):DraftArticle[]{
 try{
  const st=lstatSync(path);if(st.isSymbolicLink()||!st.isFile()||st.size>MAX_BYTES)throw Error('Invalid candidate cache file');
  const v=JSON.parse(readFileSync(path,'utf8'));
  if(v?.version!==1||!Array.isArray(v.candidates)||v.candidates.length>CANDIDATE_LIMIT)throw Error('Invalid candidate cache schema');
  if(v.policy!==CANDIDATE_POLICY)return[];
  const seen=new Set<string>();return v.candidates.filter((a:unknown)=>cacheableCandidate(a,now)).sort((a:DraftArticle,b:DraftArticle)=>Date.parse(b.siteReview!.checkedAt)-Date.parse(a.siteReview!.checkedAt)).filter((a:DraftArticle)=>{
   if(!cacheableCandidate(a,now))return false;const h=sourceKey(a);if(seen.has(h))return false;seen.add(h);return true;
  }).map(copy);
 }catch(error){
  if((error as NodeJS.ErrnoException).code==='ENOENT')return[];
  // Rename only the cache path itself, never follow a link to another file.
  try{renameSync(path,path+'.invalid-'+randomUUID());}catch{throw new CandidateCacheError('Cannot preserve malformed candidate cache');}
  return[];
 }
}
export function saveCandidates(path:string,articles:DraftArticle[],now=Date.now()):void{
 const byHash=new Map<string,DraftArticle>();
 for(const a of articles)if(cacheableCandidate(a,now)){const key=sourceKey(a),old=byHash.get(key);if(!old||Date.parse(a.siteReview!.checkedAt)>Date.parse(old.siteReview!.checkedAt))byHash.set(key,copy(a));}
 const candidates=[...byHash.values()].sort((a,b)=>Date.parse(b.siteReview!.checkedAt)-Date.parse(a.siteReview!.checkedAt)).slice(0,CANDIDATE_LIMIT);
 const data=JSON.stringify({version:1,policy:CANDIDATE_POLICY,candidates})+'\n';
 if(Buffer.byteLength(data)>MAX_BYTES)throw new CandidateCacheError('Candidate cache oversized');
 mkdirSync(dirname(path),{recursive:true,mode:0o700});
 const temp=path+'.'+randomUUID()+'.tmp';let fd:number|undefined;
 try{fd=openSync(temp,'wx',0o600);writeFileSync(fd,data);fsyncSync(fd);closeSync(fd);fd=undefined;renameSync(temp,path);}
 catch{throw new CandidateCacheError('Candidate cache write failed');}
 finally{if(fd!==undefined)closeSync(fd);if(existsSync(temp))unlinkSync(temp);}
}
