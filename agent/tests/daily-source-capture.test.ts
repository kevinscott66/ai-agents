import{expect,test}from'bun:test';
import{createHash}from'node:crypto';
import{MINUTE_MS}from'../lib/time-constants.ts';
import{createSourceCapture,captureRecords,sourceObservations,sourceCatalog,sourceBindingRows,sourceFactRows,SourceEvidenceError,type SourceCapture}from'../lib/daily-source-capture.ts';
import type{ReadSource}from'../lib/fact-check.ts';
const items=[{url:'https://official.example/release'},{url:'https://independent.example/report'},{url:'https://third.example/news'}];
const body='Alpha published model weights for the announced release. The conditions apply to registered developers using the public repository.';
const records=():ReadSource[]=>[
 {url:items[0].url,text:'Fetched URL: https://official.example/final\n'+body+'\nPage anchor hrefs (untrusted; verify identity and context):\nhttps://footer.example/anchor',media:[{url:'https://pbs.twimg.com/example.png',type:'image',alt:'Actual attached image'}]},
 {url:items[1].url,text:'Запись @independent от 2026-12-05:\n'+body},
 {url:items[2].url,text:body},
];
const capture=()=>createSourceCapture(items,records());
const input=(c:SourceCapture)=>({capture_key:c.key,primary_source_official:true,repair_facts:Array.from({length:3},(_,i)=>({text:'Подтверждённое утверждение об опубликованных весах модели номер '+i,required:i===0,event:i===0,passage_ids:items.slice(0,2).map(s=>c.passages.find(p=>p.url===s.url)!.id)}))});
function code(fn:()=>unknown,expected:string){try{fn();throw Error('Expected source rejection');}catch(e){expect(e).toBeInstanceOf(SourceEvidenceError);expect((e as SourceEvidenceError).code).toBe(expected);}}

test('capture retains isolated full records/media while observations strip only existing wrapper metadata',()=>{
 const original=records(),c=createSourceCapture(items,original),rows=captureRecords(c,items);
 expect(rows).toEqual(original);expect(rows[0].media?.[0].alt).toBe('Actual attached image');
 original[0].text='Changed caller text';original[0].media![0].alt='Changed caller image';
 rows[0].text='Changed returned text';rows[0].media![0].alt='Changed returned image';
 expect(captureRecords(c,items)[0].text).toContain(body);expect(captureRecords(c,items)[0].media![0].alt).toBe('Actual attached image');
 const observed=sourceObservations(c,items);expect(observed.get(items[0].url)?.text).toBe(body);expect(observed.get(items[1].url)?.text).toBe(body);
 expect(observed.get(items[0].url)?.retrievedAt).toBe(c.observedAt);
 expect(c.passages.every(p=>!p.text.includes('Fetched URL:')&&!p.text.includes('Page anchor')&&!p.text.includes('Запись @'))).toBe(true);
 expect(()=>{c.records[0].text='Mutation';}).toThrow();expect(()=>{c.records[0].media!.push({url:'https://evil.example/',type:'image'});}).toThrow();
 expect(()=>{c.passages[0].text='Mutation';}).toThrow();expect(Object.isFrozen(c)).toBe(true);
});

test('serialized, spread and proxy copies never regain controller capture trust',()=>{
 const c=capture();
 for(const copy of [JSON.parse(JSON.stringify(c)),{...c},new Proxy(c,{})]){
  code(()=>captureRecords(copy,items),'forged_capture');code(()=>sourceObservations(copy,items),'forged_capture');code(()=>sourceFactRows(input(c),copy),'forged_capture');
 }
});

test('age boundary is twenty minutes inclusive, future observations and changed item identity are rejected',()=>{
 const at=Date.now(),c=createSourceCapture(items,records(),at);
 expect(captureRecords(c,items,at+20*MINUTE_MS)).toHaveLength(3);
 code(()=>captureRecords(c,items,at+20*MINUTE_MS+1),'expired_capture');code(()=>captureRecords(c,items,at-1),'future_capture');
 expect(captureRecords(c,[items[0],items[2]],at).map(r=>r.url)).toEqual([items[0].url,items[2].url]);
 code(()=>captureRecords(c,[items[1],items[0]],at),'changed_binding');
 code(()=>captureRecords(c,[items[0],{url:'https://foreign.example/'}],at),'changed_binding');
 code(()=>captureRecords(c,[items[0],items[0]],at),'changed_binding');
 code(()=>captureRecords(c,[{url:items[0].url+'/'}],at),'changed_binding');
 const expired=createSourceCapture(items,records(),at-20*MINUTE_MS-1);
 code(()=>sourceObservations(expired,items),'expired_capture');code(()=>sourceFactRows(input(expired),expired),'expired_capture');
});

test('duplicate changed material is rejected rather than silently selecting one snapshot',()=>{
 const original=records();expect(createSourceCapture(items,[...original,{...original[0]}]).records).toHaveLength(3);
 code(()=>createSourceCapture(items,[...original,{...original[0],text:body+' New loss condition.'}]),'changed_binding');
 code(()=>createSourceCapture(items,[...original,{...original[0],media:[]}]),'changed_binding');
 code(()=>createSourceCapture(items,[{url:'https://foreign.example/',text:body}]),'changed_binding');
 code(()=>createSourceCapture(items,[{url:items[0].url,text:body+'\uD800'}]),'invalid_capture');
});

test('passage references supply exact literal quotes; model cannot introduce quote/hash/URL authority',()=>{
 const c=capture(),parsed=input(c),translated=sourceFactRows(parsed,c),facts=translated.repair_facts as any[];
 expect(translated.primary_source_official).toBe(true);expect(facts).toHaveLength(3);
 expect(facts[0].source_urls).toEqual(items.slice(0,2).map(s=>s.url));
 expect(facts[0].supports).toEqual(parsed.repair_facts[0].passage_ids.map(id=>{const p=c.passages.find(p=>p.id===id)!;return{url:p.url,quote:p.text};}));
 for(const extra of [{supports:[{url:items[0].url,quote:'Invented quote'}]},{source_urls:items.map(x=>x.url)},{snapshotHash:'forged'}]){
  code(()=>sourceFactRows({...parsed,repair_facts:parsed.repair_facts.map((r,i)=>i? r:{...r,...extra})},c),'invalid_fact_rows');
 }
 code(()=>sourceFactRows({...parsed,capture_key:'foreign'},c),'invalid_fact_rows');
 const foreign=createSourceCapture(items,records());
 code(()=>sourceFactRows({...parsed,repair_facts:parsed.repair_facts.map((r,i)=>i?r:{...r,passage_ids:[foreign.passages[0].id,c.passages.find(p=>p.url===items[1].url)!.id]})},c),'foreign_passage');
});

test('unknown, repeated and same-source passage selections cannot mimic distinct confirmations',()=>{
 const c=createSourceCapture(items,records().map(r=>({...r,text:(body+' ').repeat(12)}))),parsed=input(c);
 for(const refs of [[c.passages[0].id,c.passages[0].id],c.passages.filter(p=>p.url===items[0].url).slice(0,2).map(p=>p.id)])
  code(()=>sourceFactRows({...parsed,repair_facts:parsed.repair_facts.map((r,i)=>i?r:{...r,passage_ids:refs})},c),'duplicate_passage');
 code(()=>sourceFactRows({...parsed,repair_facts:parsed.repair_facts.slice(0,2)},c),'invalid_fact_rows');
 code(()=>sourceFactRows({...parsed,repair_facts:Array.from({length:13},()=>parsed.repair_facts[0])},c),'invalid_fact_rows');
 code(()=>sourceFactRows({...parsed,repair_facts:parsed.repair_facts.map((r,i)=>i?r:{...r,passage_ids:['unknown','also-unknown']})},c),'foreign_passage');
});

test('Unicode normalization and overlapping chunks keep well-formed literal passages within six hundred code units',()=>{
 const raw=('Ａlpha publishes ﬁles for developers 👩🏽‍💻. This sentence preserves source context around a chunk boundary. ').repeat(30);
 const c=createSourceCapture(items.slice(0,2),items.slice(0,2).map(s=>({url:s.url,text:raw}))),obs=sourceObservations(c,items.slice(0,2));
 expect(c.passages.length).toBeGreaterThan(4);expect(new Set(c.passages.map(p=>p.id)).size).toBe(c.passages.length);
 for(const p of c.passages){expect(p.id).toMatch(/^passage-[a-f0-9]{24}$/);expect(p.text.length).toBeLessThanOrEqual(600);expect(p.text.length).toBeGreaterThanOrEqual(30);expect(p.text.isWellFormed()).toBe(true);expect(obs.get(p.url)!.text).toContain(p.text);}
 const normalized=raw.normalize('NFKC').replace(/\s+/gu,' ').trim();expect(obs.get(items[0].url)!.text).toBe(normalized);
 expect(createHash('sha256').update(JSON.stringify(obs.get(items[0].url)!.text)).digest('hex')).toBe(createHash('sha256').update(JSON.stringify(normalized)).digest('hex'));
 const first=c.passages.filter(p=>p.url===items[0].url);expect(first[1].text).toContain(first[0].text.slice(-50));
});

test('source identities are stable only within a trusted live capture and never manufacture a missing primary',()=>{
 const c=capture(),first=sourceCatalog(c,items),subset=sourceCatalog(c,[items[0],items[2]]);
 expect(first.map(s=>s.url)).toEqual(items.map(s=>s.url));expect(sourceCatalog(c,items)).toEqual(first);
 expect(subset).toEqual([first[0],first[2]]);expect(first[0].id).toMatch(/^source-[a-f0-9]{24}$/);
 expect(sourceCatalog(capture(),items)[0].id).not.toBe(first[0].id);
 const absent=createSourceCapture(items,records().slice(1));expect(sourceCatalog(absent,items).map(s=>s.url)).toEqual(items.slice(1).map(s=>s.url));
 code(()=>sourceCatalog(JSON.parse(JSON.stringify(c)),items),'forged_capture');
 code(()=>sourceCatalog(createSourceCapture(items,records(),Date.now()-21*MINUTE_MS),items),'expired_capture');
 code(()=>sourceCatalog(c,[items[1],items[0]]),'changed_binding');
 const rows={independent_sources:[{source_id:first[0].id,publisher:'Publisher',owner:'Owner'}]};
 code(()=>sourceBindingRows(rows,JSON.parse(JSON.stringify(c)),items),'forged_capture');
 code(()=>sourceBindingRows(rows,createSourceCapture(items,records(),Date.now()-21*MINUTE_MS),items),'expired_capture');
});

test('source-ID rows map exact original URLs while literal compatibility preserves legacy owner fields',()=>{
 const c=capture(),sources=sourceCatalog(c,items),raw={capture_key:c.key,primary_source_official:true,
  independent_sources:[{source_id:sources[0].id,publisher:'Official',owner:'same owner'},{url:sources[1].url,publisher:'Independent',owner:'other owner'}],
  event_evidence_source_id:sources[0].id,novelty_evidence_source_id:sources[1].id};
 const result=sourceBindingRows(raw,c,items)as any;
 expect(result.independent_sources).toEqual([{url:items[0].url,publisher:'Official',owner:'same owner'},{url:items[1].url,publisher:'Independent',owner:'other owner'}]);
 expect(result.event_evidence_url).toBe(items[0].url);expect(result.novelty_evidence_url).toBe(items[1].url);
 expect(result).not.toHaveProperty('event_evidence_source_id');expect(result).not.toHaveProperty('novelty_evidence_source_id');expect(raw.independent_sources[0]).toHaveProperty('source_id');
 expect(sourceBindingRows({...raw,event_evidence_url:items[0].url,novelty_evidence_url:items[1].url},c,items)).toEqual(result);
 const literal={independent_sources:[{url:items[0].url,publisher:'Official',owner:'Owner'}],event_evidence_url:items[0].url,novelty_evidence_url:null};
 expect(sourceBindingRows(literal,c,items)).toEqual(literal);
});

test('foreign IDs, aliases, conflicting event identity and excluded or missing sources fail rather than guessing',()=>{
 const c=capture(),catalog=sourceCatalog(c,items),other=sourceCatalog(capture(),items);
 const row={source_id:catalog[0].id,publisher:'Publisher',owner:'Owner'},value={independent_sources:[row]};
 for(const id of ['unknown',other[0].id,undefined])code(()=>sourceBindingRows({independent_sources:[{...row,source_id:id}]},c,items),'foreign_source');
 code(()=>sourceBindingRows({independent_sources:[{...row,url:items[0].url+'?canonical=1'}]},c,items),'conflicting_source');
 code(()=>sourceBindingRows({independent_sources:[{url:items[0].url+'/',publisher:'Publisher',owner:'Owner'}]},c,items),'foreign_source');
 code(()=>sourceBindingRows({independent_sources:[{source_id:catalog[2].id}]},c,[items[0],items[1]]),'foreign_source');
 code(()=>sourceBindingRows({...value,capture_key:'foreign'},c,items),'foreign_source');
 for(const [idField,urlField]of [['event_evidence_source_id','event_evidence_url'],['novelty_evidence_source_id','novelty_evidence_url']]){
  code(()=>sourceBindingRows({...value,[idField]:other[0].id},c,items),'foreign_source');
  code(()=>sourceBindingRows({...value,[idField]:catalog[0].id,[urlField]:items[1].url},c,items),'conflicting_source');
  code(()=>sourceBindingRows({...value,[idField]:catalog[0].id,[urlField]:null},c,items),'conflicting_source');
 }
 const missing=createSourceCapture(items,records().slice(1));code(()=>sourceBindingRows({independent_sources:[{url:items[0].url,publisher:'Publisher',owner:'Owner'}]},missing,items),'foreign_source');
 for(const independent_sources of [undefined,null,[null],[[]],[{publisher:'Publisher'}]])code(()=>sourceBindingRows({independent_sources},c,items),'invalid_source_rows');
});
