import{test,expect}from'bun:test';
import{mkdtempSync,readFileSync,writeFileSync,existsSync,symlinkSync,rmSync,readdirSync}from'node:fs';
import{join}from'node:path';import{tmpdir}from'node:os';
import{cacheableCandidate,loadCandidates,saveCandidates,CANDIDATE_POLICY}from'../lib/daily-candidate-cache.ts';
import{checkedSiteArticle}from'../lib/channel-site-publication.ts';
import{researchDailyEdition as actualEdition,researchArticles}from'../tools/daily-draft.ts';
// Cache tests inject the already-covered article researcher; source-first admission has its own integration tests.
const researchDailyEdition:typeof actualEdition=deps=>actualEdition({...deps,batch:(excluded,hooks)=>researchArticles(excluded,{now:hooks.now,ask:deps?.ask,verify:deps?.verify,candidateCount:2,onVerified:hooks.onVerified})});
import{EditorialCodexError}from'../lib/editorial-codex-events.ts';
const now=Date.parse('2026-12-05T07:00:00Z');
const passed=()=>({opened:2,at:new Date(now).toISOString(),problems:[],readerCopyPassed:true});
function article(project='Alpha'){
 const title=project==='Alpha'?'Alpha открыла тестирование нового продукта для разработчиков в публичной программе':project==='Beta'?'Beta снизила комиссию переводов токенов до одного цента для пользователей сети':'Gamma представила приложение для работы с моделями искусственного интеллекта';
 return{title,date:'2026-12-04',summary:`Команда ${project} опубликовала **условия работы продукта** и описала доступ для пользователей. В документации приведены поддерживаемые функции, стоимость операций и ограничения доступа к программе для новых участников.`,body:Array.from({length:2},()=>('Компания опубликовала условия доступа и описала возможности продукта для разработки программного обеспечения. ').repeat(4).trim()).join('\n\n'),items:[{text:'Official',url:'https://'+project.toLowerCase()+'.org/update'},{text:'News',url:'https://news.org/'+project.toLowerCase()}],sourceCount:2,emoji:'🔥'};
}
const fixture=()=>{const dir=mkdtempSync(join(tmpdir(),'candidate-cache-'));return{dir,path:join(dir,'verified-candidates.json')};};

test('cache accepts only bound verified copy; expiration and UTC year boundary stay explicit',()=>{
 const{dir,path}=fixture();try{
  const a=checkedSiteArticle(article(),passed());expect(cacheableCandidate(a,now)).toBe(true);
  expect(cacheableCandidate({...a,body:a.body+' changed'},now)).toBe(false);expect(cacheableCandidate(article(),now)).toBe(false);
  saveCandidates(path,[a],now);expect(loadCandidates(path,now)).toHaveLength(1);
  expect(loadCandidates(path,Date.parse('2026-12-06T00:00:00Z'))).toHaveLength(0);
  const jan=Date.parse('2027-01-01T00:01:00Z'),dec=checkedSiteArticle({...article(),date:'2026-12-31'},{...passed(),at:new Date(jan).toISOString()});expect(cacheableCandidate(dec,jan)).toBe(true);
  expect(cacheableCandidate({...dec,date:'2026-12-30'},jan)).toBe(false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('malformed state is quarantined, foreign policy and forged hashes do not become candidates',()=>{
 const{dir,path}=fixture();try{
  writeFileSync(path,'{"version":');expect(loadCandidates(path,now)).toEqual([]);expect(readdirSync(dir).some(x=>x.includes('.invalid-'))).toBe(true);
  const a=checkedSiteArticle(article(),passed());saveCandidates(path,[a],now);
  const old=JSON.parse(readFileSync(path,'utf8'));old.policy='obsolete';writeFileSync(path,JSON.stringify(old));expect(loadCandidates(path,now)).toEqual([]);
  old.policy=CANDIDATE_POLICY;old.candidates[0].body+=' forged';writeFileSync(path,JSON.stringify(old));expect(loadCandidates(path,now)).toEqual([]);
  const target=join(dir,'preserve.txt');writeFileSync(target,'preserved secret surrogate');rmSync(path);symlinkSync(target,path);expect(loadCandidates(path,now)).toEqual([]);expect(readFileSync(target,'utf8')).toBe('preserved secret surrogate');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('incomplete preparation retains two real checked candidates; next run rechecks and fills third without pending',async()=>{
 const{dir,path}=fixture();try{
  let writes=0,checks=0;
  await expect(researchDailyEdition({now,history:[],cachePath:path,ask:async()=>JSON.stringify({articles:++writes===1?[article(),article('Beta')]:[]}),verify:async()=>{checks++;return passed();}})).rejects.toThrow('3–4');
  expect(loadCandidates(path,now)).toHaveLength(2);expect(checks).toBe(2);expect(existsSync(join(dir,'pending.json'))).toBe(false);
  let researched=0,rechecked=0;
  const result=await researchDailyEdition({now,history:[],cachePath:path,verify:async c=>{rechecked++;return passed();},ask:async(_s,p)=>{
   if(p.startsWith('Выбери'))return JSON.stringify({selections:[['Alpha','alpha'],['Beta','beta'],['Gamma','gamma']].map(([project,projectKey])=>({title:article(project).title,project,projectKey}))});
   researched++;expect(p).toContain(article().title);return JSON.stringify({articles:[article('Gamma')]});
  }});
  expect(result).toHaveLength(3);expect(researched).toBe(1);expect(rechecked).toBe(3);expect(existsSync(join(dir,'pending.json'))).toBe(false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('a later Codex outage cannot erase an earlier verified candidate',async()=>{
 const{dir,path}=fixture();try{
  let count=0;
  await expect(researchDailyEdition({now,history:[],cachePath:path,ask:async()=>JSON.stringify({articles:[article(),article('Beta')]}),verify:async()=>{if(++count===2)throw new EditorialCodexError('transport');return passed();}})).rejects.toThrow();
  expect(loadCandidates(path,now).map(x=>x.title)).toEqual([article().title]);
  await expect(researchDailyEdition({now,history:[],cachePath:path,ask:async()=>{throw Error('must not research after provider failure');},verify:async()=>{throw new EditorialCodexError('quota');}})).rejects.toThrow();
  expect(loadCandidates(path,now)).toHaveLength(1);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('published and materially changed cached stories are not silently reused',async()=>{
 const{dir,path}=fixture();try{
  saveCandidates(path,[checkedSiteArticle(article(),passed()),checkedSiteArticle(article('Beta'),passed())],now);let verified=0;
  await expect(researchDailyEdition({now,history:[article().title],cachePath:path,verify:async c=>{verified++;expect(c.title).toBe(article('Beta').title);return{...passed(),problems:[{claim:'conditions changed',issue:'source no longer confirms it',severity:'block'}]};},ask:async()=>'{"articles":[]}'})).rejects.toThrow();
  expect(verified).toBe(1);expect(loadCandidates(path,now)).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test('new checked copy replaces the same primary event and private fields never survive cache serialization',()=>{
 const{dir,path}=fixture();try{
  const a=checkedSiteArticle(article(),passed());const later=now+60000;
  const b=checkedSiteArticle({...article(),title:article().title+' снова'},{...passed(),at:new Date(later).toISOString()});
  saveCandidates(path,[a,{...b,internal:'private',requiredRepairFacts:['not reader copy']}as any],later);
  const rows=loadCandidates(path,later);expect(rows).toHaveLength(1);expect(rows[0].title).toBe(b.title);expect(readFileSync(path,'utf8')).not.toContain('not reader copy');
 }finally{rmSync(dir,{recursive:true,force:true});}
});


test('cached copy uses the same full reader gate as fresh copy, even with a valid hash and receipt',()=>{
 const{dir,path}=fixture();try{
  const a=checkedSiteArticle({...article(),title:article().title+'.'},passed());expect(cacheableCandidate(a,now)).toBe(false);
  writeFileSync(path,JSON.stringify({version:1,policy:CANDIDATE_POLICY,candidates:[a]}));expect(loadCandidates(path,now)).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('controller combines two injected two-story batches; no selection or publication below three',async()=>{
 const{dir,path}=fixture();try{
  const a=[article(),article('Beta'),article('Gamma')];const omega={...article('Gamma'),title:article('Gamma').title.replace('Gamma','Omega'),summary:article('Gamma').summary.replace('Gamma','Omega'),items:article('Gamma').items.map(s=>({...s,url:s.url.replaceAll('gamma','omega')}))};a.push(omega);
  let batches=0,reviews=0;
  const result=await researchDailyEdition({now,history:[],cachePath:path,verify:async()=>passed(),ask:async(_s,p)=>{
   if(p.startsWith('Выбери')){reviews++;expect(batches).toBe(2);return JSON.stringify({selections:a.map((x,i)=>({title:x.title,project:['Alpha','Beta','Gamma','Omega'][i],projectKey:['alpha','beta','gamma','omega'][i]}))});}
   expect(p).toContain('Собери две мини-статьи');expect(p).toContain('Останови поиск после двух');batches++;
   if(batches===2){expect(p).toContain(a[0].title);expect(loadCandidates(path,now)).toHaveLength(2);}
   return JSON.stringify({articles:a.slice((batches-1)*2,batches*2)});
  }});
  expect(batches).toBe(2);expect(reviews).toBe(1);expect(result).toHaveLength(4);expect(loadCandidates(path,now)).toHaveLength(4);expect(existsSync(join(dir,'pending.json'))).toBe(false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('a cached candidate is retained privately when the reader-review protocol fails, but never selected',async()=>{
 const{dir,path}=fixture();try{
  const a=checkedSiteArticle(article(),passed());saveCandidates(path,[a],now);
  await expect(researchDailyEdition({now,history:[],cachePath:path,verify:async()=>({...passed(),readerCopyPassed:false,readerCopyReviewValid:false,problems:[{claim:'review',issue:'Reader-review metadata missing',severity:'block'}]}),ask:async()=>'{"articles":[]}'})).rejects.toThrow();
  expect(loadCandidates(path,now).map(x=>x.title)).toEqual([a.title]);expect(existsSync(join(dir,'pending.json'))).toBe(false);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('a valid negative reader review removes stale useful-copy approval from the selection pool',async()=>{
 const{dir,path}=fixture();try{
  saveCandidates(path,[checkedSiteArticle(article(),passed())],now);
  await expect(researchDailyEdition({now,history:[],cachePath:path,verify:async()=>({...passed(),readerCopyPassed:false,readerCopyReviewValid:true,problems:[{claim:'copy',issue:'Repeated factual filler',severity:'block',category:'reader_copy'}]}),ask:async()=>'{"articles":[]}'})).rejects.toThrow();
  expect(loadCandidates(path,now)).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test('candidate cache retains bounded untrusted authorship URLs for fresh checks without publishing those hints',async()=>{
 const{channelArticleRecord}=await import('../lib/channel-articles.mjs');const{dir,path}=fixture();try{
  const a=checkedSiteArticle({...article(),authorshipSources:[{sourceUrl:article().items[0].url,url:'https://alpha.org/author'}]},passed());saveCandidates(path,[a],now);const loaded=loadCandidates(path,now);expect(loaded[0].authorshipSources).toEqual(a.authorshipSources);expect((channelArticleRecord(loaded[0],new Date(now).toISOString())as any).authorshipSources).toBeUndefined();
  const invalid=JSON.parse(readFileSync(path,'utf8'));invalid.candidates[0].authorshipSources[0].url='https://127.0.0.1/';writeFileSync(path,JSON.stringify(invalid));expect(loadCandidates(path,now)).toEqual([]);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
