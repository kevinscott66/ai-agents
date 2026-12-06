/** Requested URLs are untrusted hints, never an authorship or publication verdict. */
import{blockedFetchReason}from'./sdk-web-guard.ts';
import{readEditorialPages}from'./editorial-page-evidence.ts';
import{editorialSourceFetch}from'./editorial-fetch.ts';
export interface AuthorityRequest{sourceUrl:string;url:string;}
export interface AuthorityRecord extends AuthorityRequest{text:string;}
export function authorityRequests(value:unknown,items:readonly{url:string}[]):AuthorityRequest[]{
 if(value===undefined)return[];
 if(!Array.isArray(value)||value.length>4)throw Error('Invalid authorship requests');
 const allowed=new Set(items.map(x=>x.url)),seen=new Set<string>();
 return value.map(v=>{
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='sourceUrl,url'||typeof v.sourceUrl!=='string'||!allowed.has(v.sourceUrl)||typeof v.url!=='string'||v.url.length>2048||blockedFetchReason(v.url))throw Error('Invalid authorship request binding');
  const u=new URL(v.url);
  if(u.protocol!=='https:'||u.username||u.password||u.port)throw Error('Invalid authorship URL');
  const key=JSON.stringify([v.sourceUrl,u.href]);if(seen.has(key))throw Error('Duplicate authorship request');seen.add(key);
  return{sourceUrl:v.sourceUrl,url:u.href};
 });
}
/** At most four guarded public reads, no model call/retry or JavaScript execution. */
export async function readAuthorityRecords(value:unknown,items:readonly{url:string}[],fetchImpl:typeof fetch=editorialSourceFetch as typeof fetch):Promise<AuthorityRecord[]>{
 const requests=authorityRequests(value,items),storyUrls=new Set(items.map(x=>x.url));
 const urls=[...new Set(requests.map(x=>x.url))].filter(url=>!storyUrls.has(url));
 if(!urls.length)return[];
 const read=await readEditorialPages(urls.map(url=>({url})),fetchImpl,4,true);
 return requests.flatMap(r=>{const page=read.find(p=>p.url===r.url);return page?[{...r,text:page.text}]:[];});
}
