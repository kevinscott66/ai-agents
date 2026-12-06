import {expect, test} from 'bun:test';
import {spawnSync} from 'node:child_process';
import {editorialPageText, readEditorialPages} from '../lib/editorial-page-evidence.ts';
import {completeEditorialSources, projectPageHints} from '../lib/editorial-sources.ts';
import {checkEntry, checkPublication, activityPrompt, publicationSubject} from '../tools/site-editorial.ts';
import {verdictFrom, factCheckPrompt} from '../lib/fact-check.ts';

const page = '<h1>Melee</h1><p>Markets and Melee Score.</p><footer><a href="https://x.com/meleemarkets"><svg></svg></a></footer>';
const entry = {title:'Pump.fun описал условия программы с вознаграждением до $50',
 summary:'Участие зависит от правил программы и доступности предложения в приложении. Сумма выплаты определяется условиями.',
 body:'Для участия требовалось выполнить условия, опубликованные организатором. Вознаграждение зависело от размера первого пополнения и торговой активности. '.repeat(4),
 items:[{text:'Условия',url:'https://pump.fun/docs/referral-rewards'}]};
const raw = {id:'pump',title:'Pumpfun: Кампания',items:[{text:'Pump.fun',url:'http://Pump.fun/'},{text:'Кампания',url:'https://pump.fun/join/3uepdg'}]};

test('icon-only official account anchors survive extraction; scripts and data-href do not become page links',()=>{
 const text=editorialPageText('<!DOCTYPE html><?xml version="1.0"?>'+page+'<script>const fake=\'<a href="https://x.com/forged">\';</script><a data-href="https://x.com/not-a-link">Button</a><!-- <a href="https://x.com/comment"> -->','https://beta.melee.markets/');
 expect(text).toContain('https://x.com/meleemarkets');
 expect(text).not.toContain('https://x.com/forged');
 expect(text).not.toContain('https://x.com/not-a-link');
 expect(text).not.toContain('https://x.com/comment');
 expect(text).not.toContain('DOCTYPE');expect(text).not.toContain('xml version');
});
test('relative anchors preserve the fetched destination, entities and functional query; unsafe schemes are not quoted as links',()=>{
 const text=editorialPageText('<p>Official rules for the programme.</p><a href="/terms?id=4&amp;code=access">Rules</a><a href="javascript:alert(1)">JS</a><a href="https://u:p@other.org/">Bad</a>', 'https://project.org/path');
 expect(text).toContain('https://project.org/terms?id=4&code=access');
 expect(text).not.toContain('javascript:');expect(text).not.toContain('u:p@');
});
test('quoted attributes and raw-text elements cannot forge anchor href observations',()=>{
 const text=editorialPageText('<a title="example href=\'https://x.com/forged\'" href=https://x.com/real><svg/></a>'+
  '<textarea><a href="https://x.com/in-textarea">example</a></textarea><title><a href="https://x.com/in-title">title</a></title>', 'https://project.org/');
 const anchors=text.split('Page anchor hrefs')[1];
 expect(anchors).toContain('https://x.com/real');
 for(const value of ['forged','in-textarea','in-title'])expect(anchors).not.toContain(value);
});
test('source excerpts and anchor counts have fixed limits and do not parse oversized HTML',()=>{
 const html='<p>'+'word '.repeat(5000)+'</p>'+Array.from({length:40},(_,i)=>`<a href="https://project.org/${i}">link</a>`).join('');
 const text=editorialPageText(html,'https://project.org/');
 expect(text.match(/https:\/\/project.org\//g)).toHaveLength(32);
 expect(text.length).toBeLessThan(19_000);
 expect(editorialPageText('x'.repeat(1_000_001),'https://project.org/')).toBe('');
});
test('entity decoding and excerpt truncation keep well-formed Unicode through the shared text cutter',()=>{
 const text=editorialPageText('<p>'+'a'.repeat(15999)+'🙂'+'tail</p>','https://project.org/');
 expect(text).toBe('a'.repeat(15999));
 expect(editorialPageText('<p>&#55296; &#x1f642; &#1114112;</p>','https://project.org/').isWellFormed()).toBe(true);
});
test('malformed unclosed blocks are bounded and nested templates cannot expose hidden account links',()=>{
 const text=editorialPageText('<p>Visible.</p><template><template></template><a href="https://x.com/hidden">Hidden</a></template>', 'https://project.org/');
 expect(text).toBe('Visible.');
 const module=new URL('../lib/editorial-page-evidence.ts',import.meta.url).href;
 const child=spawnSync(process.execPath,['--eval',`import {editorialPageText} from ${JSON.stringify(module)};console.log(JSON.stringify(editorialPageText('<script>'.repeat(100000),'https://project.org/')));`],{timeout:2000,encoding:'utf8'});
 expect(child.error).toBeUndefined();expect(child.status).toBe(0);expect(JSON.parse(child.stdout.trim())).toBe('');
});
test('only two unique HTTPS page reads; X posts, credential URLs and HTTP hints are not fetched as pages',async()=>{
 const calls:string[]=[];
 const fetcher=(async(url: string)=>{calls.push(url);return new Response(page,{headers:{'content-type':'text/html'}});}) as typeof fetch;
 const records=await readEditorialPages(['https://x.com/meleemarkets/status/123','https://u:p@project.org/','http://project.org/',
  'https://beta.melee.markets/','https://beta.melee.markets/','https://other.org/','https://extra.org/'].map(url=>({url})),fetcher);
 expect(calls).toEqual(['https://beta.melee.markets/','https://other.org/']);
 expect(records).toHaveLength(2);expect(records[0].text).toContain('https://x.com/meleemarkets');
});
test('failed, binary, empty and oversized pages contribute no observations',async()=>{
 for(const response of [new Response('denied',{status:403}),new Response(page,{headers:{'content-type':'application/octet-stream'}}),
  new Response('Login',{headers:{'content-type':'text/plain'}}),new Response('x'.repeat(1_000_001),{headers:{'content-type':'text/html'}})]) {
  expect(await readEditorialPages([{url:'https://project.org/'}],(async()=>response) as unknown as typeof fetch)).toEqual([]);
 }
 expect(await readEditorialPages([{url:'https://project.org/'}],(async()=>{throw Error('blocked');}) as unknown as typeof fetch)).toEqual([]);
});
test('default page transport does not connect to internal, encoded or metadata targets',async()=>{
 expect(await readEditorialPages([{url:'https://127.0.0.1/'},{url:'https://169.254.169.254/'}])).toEqual([]);
 expect(await readEditorialPages([{url:'https://2130706433/'},{url:'https://[::1]/'}])).toEqual([]);
});
test('project hints use exact unambiguous identities, admitted history and homepages only',()=>{
 const rows=[{name:'Melee',aliases:['MELEE'],evidence:[{url:'https://x.com/meleemarkets/status/1'},
  {url:'https://beta.melee.markets/'},{url:'https://forms.gle/invite'},{url:'https://www.melee.markets/'},{url:'https://extra.org/'}]}];
 const before=structuredClone(rows);
 expect(projectPageHints(' melee ',rows).map(r=>r.url)).toEqual(['https://beta.melee.markets/','https://www.melee.markets/']);
 expect(projectPageHints('Melee Clone',rows)).toEqual([]);
 expect(projectPageHints('Melee',[...rows,{name:'Melee',evidence:[{url:'https://wrong.org/'}]}])).toEqual([]);
 expect(projectPageHints(undefined,rows)).toEqual([]);expect(projectPageHints('Melee',{})).toEqual([]);
 expect(rows).toEqual(before);
});
test('restored input links preserve exact HTTP spelling, /join path and functional data, removing only known tracking',()=>{
 const input=[...raw.items,{text:'Rules',url:'https://project.org/rules?id=2&ref=tracking#section'}];
 const before=structuredClone(input),generated=structuredClone(entry.items);
 const items=completeEditorialSources(generated,input);
 expect(items.map(r=>r.url)).toEqual([...entry.items.map(r=>r.url),...raw.items.map(r=>r.url),'https://project.org/rules?id=2#section']);
 expect(checkEntry({...entry,items},{...raw,items:input})).toEqual([]);
 expect(input).toEqual(before);expect(generated).toEqual(entry.items);
 expect(completeEditorialSources(items,input)).toEqual(items);
});
test('restored originals still reach independent verification; refusal cannot become acceptance',async()=>{
 const items=completeEditorialSources(entry.items,raw.items);let called=0;
 const errors=await checkPublication({...entry,items},raw,{},async published=>{
  called++;expect(published.items).toEqual(items);return ['Не подтверждены условия старой кампании'];
 });
 expect(called).toBe(1);expect(errors).toEqual(['Не подтверждены условия старой кампании']);
 const url='https://beta.melee.markets/';
 const v=verdictFrom({problems:[],sources_opened:[url],event_supported:false},[],{title:'Melee',requireEvent:true,items:[{text:'Official site',url}]},[{url,text:editorialPageText(page,url)}]);
 expect(v.problems.some(p=>p.severity==='block')).toBe(true);
});
test('restoring unsafe original sources fails form validation and cannot invoke the factual gate',async()=>{
 const input={...raw,items:[{text:'Bad',url:'javascript:alert(1)'}]};let called=false;
 const errors=await checkPublication({...entry,items:completeEditorialSources(entry.items,input.items)},input,{},async()=>{called=true;return [];});
 expect(errors.length).toBeGreaterThan(0);expect(called).toBe(false);
});
test('credential-bearing missing input links cannot be restored into an otherwise valid publication',async()=>{
 const input={...raw,items:[{text:'Bad source',url:'https://user:password@project.org/terms'}]};let called=false;
 const items=completeEditorialSources(entry.items,input.items);
 expect(items).toEqual(entry.items);
 const errors=await checkPublication({...entry,items},input,{},async()=>{called=true;return [];});
 expect(errors.join()).toContain('потеряны');expect(called).toBe(false);
});
test('guide first publication and current conditions are separate in writer and checker; review time cannot approve a programme',()=>{
 const row={id:'janus',project:'Janus',title:'Janus: MVP',date:'2026-04-24T00:00:00.000Z',activityMaintenanceRequired:true};
 const prompt=activityPrompt(row,[]);
 expect(prompt).toContain('Первая публикация гайда (не дата проверяемых условий): 2026-04-24');
 expect(prompt).toContain('conditionsAsOf');expect(prompt).not.toContain('\nДата: 2026-04-24');
 const proposal={title:'Janus предлагает проверить механизмы тестового MVP',intro:'Действующий тестовый MVP',activityRevision:{version:1}} as any;
 const subject=publicationSubject(proposal,row,'activities');
 expect(subject.date).toBe(row.date);expect(subject.activityConditionsAsOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
 const check=factCheckPrompt(subject);
 expect(check).toContain('Первая публикация гайда: 2026-04-24');expect(check).toContain('Дата проверки условий:');
 const url='https://project.org/testnet';
 const verdict=verdictFrom({problems:[],sources_opened:[url]},[],{...subject,items:[{text:'Programme',url}]});
 expect(verdict.problems.some(p=>p.issue.includes('официальных условий'))).toBe(true);
 expect(publicationSubject(entry,{...raw,date:'2026-10-25'},'digests').activityConditionsAsOf).toBeUndefined();
});

test('writer integration restores omitted sources and feeds icon anchor evidence through the independent gate',()=>{
 const url=(f:string)=>new URL(f,import.meta.url).href;
 const script=`import {mock} from 'bun:test';
 const store=await import(${JSON.stringify(url('../lib/site-editorial-store.ts'))});
 mock.module(${JSON.stringify(url('../lib/site-editorial-store.ts'))},()=>({...store,readProjectPageHints:()=>[{text:'History hint',url:'https://beta.melee.markets/'}]}));
 mock.module(${JSON.stringify(url('../lib/editorial-page-evidence.ts'))},()=>({readEditorialPages:async()=>[{url:'https://beta.melee.markets/',text:'Page anchor hrefs: https://x.com/meleemarkets'}]}));
 let verified=0;
 mock.module(${JSON.stringify(url('../lib/codex-editorial.ts'))},()=>({editorialResearch:async(_system,prompt)=>{
 if(!prompt.includes('Page anchor hrefs: https://x.com/meleemarkets'))throw Error('Missing page evidence');
 return JSON.stringify(${JSON.stringify({...entry,items:[]})});}}));
 mock.module(${JSON.stringify(url('../lib/fact-check.ts'))},()=>({REWARD_EVIDENCE_POLICY:'',readSources:async()=>[],tweetRef:()=>null,blocking:p=>p.filter(x=>x.severity==='block'),fixNote:p=>p.map(x=>x.issue).join(';'),verdictLine:()=> 'checked',factCheck:async subject=>{
 verified++;if(JSON.stringify(subject.items)!==${JSON.stringify(JSON.stringify(raw.items))})throw Error('Missing restored sources in final verification');return {problems:[]};}}));
 const {writeOne}=await import(${JSON.stringify(url('../tools/site-editorial.ts'))});
 const result=await writeOne(${JSON.stringify(raw)},[]);
 process.stdout.write(JSON.stringify({verified,items:result.items}));`;
 const child=Bun.spawnSync([process.execPath,'--eval',script],{stdout:'pipe',stderr:'pipe'});
 if(child.exitCode!==0)throw Error(new TextDecoder().decode(child.stderr));
 const result=JSON.parse(new TextDecoder().decode(child.stdout).split('\n').at(-1)!);
 expect(result.verified).toBe(1);expect(result.items).toEqual(raw.items);
});


test('daily fact observations preserve exact item identity and never fetch more than four pages',async()=>{
 const items=Array.from({length:5},(_,i)=>({url:`https://publisher${i}.example`}));let count=0;
 const fetcher=(async()=>{count++;return new Response('<p>'+'Literal public article observation. '.repeat(5)+'</p>',{headers:{'content-type':'text/html'}});})as unknown as typeof fetch;
 const rows=await readEditorialPages(items,fetcher,4);expect(count).toBe(4);expect(rows.map(x=>x.url)).toEqual(items.slice(0,4).map(x=>x.url));
});
