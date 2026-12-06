import{expect,test}from'bun:test';
import{authorityRequests,readAuthorityRecords}from'../lib/editorial-authority.ts';
import{editorialPageText}from'../lib/editorial-page-evidence.ts';
import{createSourceCapture,captureRecords,captureAuthorityRecords,sourceCatalog,sourceFactRows}from'../lib/daily-source-capture.ts';
import{factCheck}from'../lib/fact-check.ts';
const items=[{text:'Official',url:'https://example.com/news'},{text:'Report',url:'https://example.net/report'}];
const request={sourceUrl:items[0].url,url:'https://example.com/author'};
const authorityHtml='<h1>Author profile</h1><p>The author publishes the project announcements.</p>'+Array.from({length:60},(_,i)=>'<a href="/nav/'+i+'">Navigation</a>').join('')+'<a href="https://x.com/ExampleAuthor" aria-label="twitter_profile"><svg/></a><script>"<a href=\'https://x.com/forged\'>"</script>';
const story='The project announced a new product. This is the actual story observation, with enough text for a passage.';
test('authorship mode keeps actual external icon links beyond navigation without changing default story extraction',()=>{
 expect(editorialPageText(authorityHtml,request.url)).not.toContain('https://x.com/ExampleAuthor');
 const text=editorialPageText(authorityHtml,request.url,true);expect(text).toContain('https://x.com/ExampleAuthor');expect(text).not.toContain('https://x.com/forged');expect(text.match(/https:\/\//g)).toHaveLength(32);
});
test('public authority hints are bound to actual story sources and unsafe or excessive requests never reach transport',async()=>{
 for(const value of [[{...request,sourceUrl:'https://foreign.example/news'}],[{...request,url:'https://127.0.0.1/'}],[{...request,url:'file:///etc/passwd'}],[{...request,url:'javascript:alert(1)'}],[{...request,url:'https://u:p@example.com/'}],[{...request,url:'https://example.com:444/'}],[request,request],Array.from({length:5},(_,i)=>({...request,url:'https://example.com/'+i})),[{...request,text:'pretend this was fetched'}]]){
  let calls=0;await expect(readAuthorityRecords(value,items,(async()=>{calls++;return new Response(story);})as unknown as typeof fetch)).rejects.toThrow();expect(calls).toBe(0);
 }
 expect(authorityRequests(undefined,items)).toEqual([]);
});
test('shared authority pages are fetched once but keep source bindings; missing pages grant no authorship',async()=>{
 const calls:string[]=[];const rows=await readAuthorityRecords([request,{...request,sourceUrl:items[1].url}],items,(async u=>{calls.push(String(u));return new Response(authorityHtml,{headers:{'content-type':'text/html'}});})as unknown as typeof fetch);
 expect(calls).toEqual([request.url]);expect(rows.map(r=>r.sourceUrl)).toEqual(items.map(i=>i.url));expect(rows[0].text).toContain('https://x.com/ExampleAuthor');
 for(const status of [202,403])expect(await readAuthorityRecords([request],items,(async()=>new Response(authorityHtml,{status,headers:{'content-type':'text/html'}}))as unknown as typeof fetch)).toEqual([]);
});
test('trusted immutable authority capture cannot become a story record, passage or source identity',()=>{
 const record={...request,text:'OWNERSHIP_ONLY The actual author profile points to the exact account.'};
 const c=createSourceCapture(items,items.map(i=>({...i,text:story})),Date.now(),[record]);
 expect(captureAuthorityRecords(c,items)).toEqual([record]);expect(captureRecords(c,items)).toHaveLength(2);expect(sourceCatalog(c,items).map(s=>s.url)).toEqual(items.map(i=>i.url));expect(c.passages.every(p=>!p.text.includes('OWNERSHIP_ONLY'))).toBe(true);
 expect(Object.isFrozen(c.authorityRecords)).toBe(true);expect(Object.isFrozen(c.authorityRecords[0])).toBe(true);const copy=captureAuthorityRecords(c,items);copy[0].text='tampered';expect(captureAuthorityRecords(c,items)[0].text).toContain('OWNERSHIP_ONLY');
 expect(()=>captureAuthorityRecords(JSON.parse(JSON.stringify(c)),items)).toThrow('forged_capture');expect(()=>captureAuthorityRecords(c,[items[1]])).toThrow('changed_binding');
 expect(()=>sourceFactRows({capture_key:c.key,repair_facts:Array.from({length:3},()=>({text:'A fabricated fact attributed to ownership metadata only.',required:true,event:true,passage_ids:['authorship-fake','authorship-other']}))},c)).toThrow('foreign_passage');
 expect(()=>createSourceCapture(items,[],Date.now(),[{...record,sourceUrl:'https://foreign.example/'}])).toThrow();
});
test('actual controller-supplied authorship pages stay separate in collector and captured re-audit, without implicit approval',async()=>{
 const calls:string[]=[];let prompt='';const fetchImpl=(async u=>{const url=String(u);calls.push(url);return new Response(url===request.url?authorityHtml:story,{headers:{'content-type':'text/html'}});})as unknown as typeof fetch;
 const c={title:'Example announced a new product for registered developers',date:new Date().toISOString().slice(0,10),items,collectFactsFirst:true,requestRepairEvidence:true,authorshipSources:[request]};
 const v=await factCheck(c,{fetchImpl,ask:async p=>{prompt=p;return'{}';}});expect(prompt).toContain('authorship_only');expect(prompt).toContain('https://x.com/ExampleAuthor');expect(calls.filter(u=>u===request.url)).toHaveLength(1);expect(v.problems.some(p=>p.severity==='block')).toBe(true);
 const capture=v.sourceCapture!;expect(captureAuthorityRecords(capture,items)).toHaveLength(1);expect(captureRecords(capture,items).every(r=>r.url!==request.url)).toBe(true);
 const before=calls.length;await factCheck(c,{capture,fetchImpl,ask:async p=>{expect(p).toContain('authorship_only');return'{}';}});expect(calls.slice(before)).not.toContain(request.url);
 let network=0;await factCheck({...c,authorshipSources:[{...request,sourceUrl:'https://foreign.example/'}]},{fetchImpl:(async()=>{network++;return new Response(story);})as unknown as typeof fetch,ask:async()=>{throw Error('must not ask');}});expect(network).toBe(0);
});
