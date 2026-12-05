import{test,expect}from'bun:test';
import{factCheck,blocking,type Checkable}from'../lib/fact-check.ts';
import{EditorialCodexError}from'../lib/editorial-codex-events.ts';
const urls=['https://example.com/official','https://example.net/report'];
const c:Checkable={title:'Неизменённый проверяемый материал',body:'Команда выпустила обновление продукта.',requireIndependentSources:true,items:urls.map(url=>({text:'Source',url}))};
const valid=()=>({problems:[],sources_opened:urls,primary_source_official:true,all_claims_cross_checked:true,independent_sources:urls.map((url,i)=>({url,publisher:'Publisher'+i,owner:'Owner'+i}))});
const extra=()=>({...valid(),independent_sources:[...valid().independent_sources,{url:'https://example.org/discovered',publisher:'Extra',owner:'Extra'}]});
const fetchImpl=(async()=>new Response('<html><body><article>Independent source content. '+('Verified source text. '.repeat(30))+'</article></body></html>',{headers:{'content-type':'text/html'}}))as unknown as typeof fetch;

test('surplus evidence URL gets one fresh verdict for the exact unchanged material, not a writer rewrite',async()=>{
 let calls=0;
 const verdict=await factCheck(c,{fetchImpl,ask:async(prompt)=>{
  calls++;
  if(calls===1)return JSON.stringify(extra());
  expect(prompt).toContain(c.title);expect(prompt).toContain(c.body!);
  expect(prompt).toContain('сам материал НЕ изменён');expect(prompt).toContain('Заново проверь все его утверждения');
  expect(prompt).toContain('Нельзя просто вычеркнуть дополнительные ссылки');expect(prompt).toContain('https://example.org/discovered');
  return JSON.stringify(valid());
 }});
 expect(calls).toBe(2);expect(blocking(verdict.problems)).toEqual([]);
});

test('rechecked facts and URL bindings must pass afresh; a second invalid response has no fallback or third try',async()=>{
 for(const second of [extra(),{...valid(),all_claims_cross_checked:false,problems:[{claim:'Unsupported condition',issue:'The linked sources do not support it',severity:'block'}]}]){
  let calls=0;const verdict=await factCheck(c,{fetchImpl,ask:async()=>JSON.stringify(++calls===1?extra():second)});
  expect(calls).toBe(2);expect(blocking(verdict.problems).length).toBeGreaterThan(0);
 }
 let calls=0;
 await expect(factCheck(c,{fetchImpl,ask:async()=>{if(++calls===1)return JSON.stringify(extra());throw new EditorialCodexError('quota');}})).rejects.toThrow('[quota]');
 expect(calls).toBe(2);
});

test('semantic refusals, ambiguous ownership, missing gates or evidence do not enter the format-recheck lane',async()=>{
 const raw=extra();
 const inputs=[
  {...raw,all_claims_cross_checked:false}, {...raw,primary_source_official:false},
  {...raw,problems:[{claim:'Wrong date',issue:'Event is old',severity:'block'}]},
  {...raw,independent_sources:[...raw.independent_sources,{...raw.independent_sources[0],owner:'ConflictingOwner'}]},
  {...raw,independent_sources:raw.independent_sources.map(r=>({...r,owner:'SameOwner'}))},
 ];
 for(const input of inputs){let calls=0;const verdict=await factCheck(c,{fetchImpl,ask:async()=>{calls++;return JSON.stringify(input);}});expect(calls).toBe(1);expect(blocking(verdict.problems).length).toBeGreaterThan(0);}
 let calls=0;const ordinary=await factCheck({...c,requireIndependentSources:false},{fetchImpl,ask:async()=>{calls++;return JSON.stringify(raw);}});
 expect(calls).toBe(1);expect(blocking(ordinary.problems)).toEqual([]);
});
