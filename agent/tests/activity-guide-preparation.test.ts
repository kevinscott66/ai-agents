import{test,expect}from'bun:test';
import{prepareActivityGuide,type GuideAttempt}from'../lib/activity-guide-preparation.ts';
import{EditorialCodexError}from'../lib/editorial-codex-events.ts';
import{relatedPublications}from'../lib/editorial-history.ts';
import{activityGuideHistory}from'../lib/activity-guide-post.ts';
import{recentPublishedPublications,channelPublications}from'../tools/daily-draft.ts';
const guide={title:'Example приглашает проверить переводы в открытой тестовой сети',project:'Example',intro:'Example открыл **тестовую сеть** для проверки переводов. Подключаем кошелёк, получаем тестовые монеты и проверяем результат операции в обозревателе.',description:'Example разрабатывает сеть для приложений с тестовым окружением, где можно проверить отправку переводов.',steps:[{text:'Переходим на сайт и читаем инструкцию тестовой сети.',url:'https://example.com/program',risks:[]},{text:'Подключаем отдельный кошелёк для тестовых операций.',risks:['wallet']},{text:'Получаем тестовые монеты в кране и проверяем баланс.',risks:[]}],time:'≈5–10 мин',cost:'Тестовые монеты без денежной стоимости',reward:null,rewardConfidence:'unknown',items:[{text:'Программа',url:'https://example.com/program'},{text:'Обзор',url:'https://other.example/review'}]};
const raw=JSON.stringify({guide}),at='2026-12-04T14:00:00Z',ok={at,opened:2,problems:[]};
test('fact refusal repair receives exact candidate and reasons without relaxing the guide profile',async()=>{
 const records:GuideAttempt[]=[],prompts:string[]=[],inputs:any[]=[];let calls=0;
 const result=await prepareActivityGuide(at,[{id:'news',title:'Example открыл тестовую сеть',kind:'news',url:'https://delabs.space/digest/news'}],{research:async f=>{prompts.push(f);return raw;},check:async c=>{inputs.push(c);return calls++?ok:{...ok,problems:[{claim:'первый шаг',issue:'Условия программы не подтверждены',severity:'block' as const,where:'body' as const}]};},record:r=>records.push(r)});
 expect(result.project).toBe('Example');expect(prompts[1]).toContain(JSON.stringify(raw));expect(prompts[1]).toContain('Условия программы не подтверждены');expect(records).toHaveLength(2);expect(inputs[0].priorPublications[0].kind).toBe('news');expect(inputs[0]).toMatchObject({verificationProfile:'guide',requireActivity:true,requireIndependentSources:true});
});
test('two factual refusals retain actionable diagnostics and never become a pending guide',async()=>{
 const records:GuideAttempt[]=[];let calls=0;
 await expect(prepareActivityGuide(at,[],{research:async()=>raw,check:async()=>{calls++;return{...ok,opened:0,problems:[{claim:'reward',issue:'Награда не подтверждена',severity:'block',where:'body'}]};},record:r=>records.push(r)})).rejects.toThrow('Награда не подтверждена');expect(calls).toBe(2);expect(records).toHaveLength(2);
});
test('provider failures and private journal failures stop without another model request',async()=>{
 const records:GuideAttempt[]=[];let calls=0;
 await expect(prepareActivityGuide(at,[],{research:async()=>{calls++;throw new EditorialCodexError('authentication');},check:async()=>ok,record:r=>records.push(r)})).rejects.toThrow('authentication');expect(calls).toBe(1);expect(records[0].error).toContain('Provider failure');
 calls=0;await expect(prepareActivityGuide(at,[],{research:async()=>{calls++;return raw;},check:async()=>ok,record:()=>{throw Error('Disk unavailable');}})).rejects.toThrow('Disk unavailable');expect(calls).toBe(1);
});
test('format repair keeps the draft and never submits a malformed guide for approval',async()=>{
 let calls=0,checks=0;const prompts:string[]=[],records:GuideAttempt[]=[];
 await prepareActivityGuide(at,[],{research:async f=>{prompts.push(f);return calls++?raw:'{"guide":null}';},check:async()=>{checks++;return ok;},record:r=>records.push(r)});expect(checks).toBe(1);expect(records[0].error).toContain('No current');expect(prompts[1]).toContain('guide');
});
test('typed publication history survives selection and catalog projection',async()=>{
 const row={id:'n',title:'Example открыл тестовую сеть',kind:'news' as const,url:'https://delabs.space/digest/n'};
 expect(relatedPublications(guide.title,[row])[0]).toMatchObject(row);expect(activityGuideHistory(guide as any,[row])[0]).toMatchObject(row);
 const fetcher=async()=>new Response(JSON.stringify([{id:'n',kind:'digest',title:row.title,date:at},{id:'g',kind:'activity',title:'Example проверяем кошелёк',date:at}]));
 const result=await recentPublishedPublications(fetcher as unknown as typeof fetch,['digest','activity']);expect(result.map(r=>r.kind)).toEqual(['news','guide']);expect(result[1].url).toEndWith('/activities/g');
});
test('only recognizable channel guide formats get a guide type; unfamiliar posts stay unknown',()=>{
 const make=(body:string,id:number)=>({id,date:Date.parse(at)/1000,message:'Example открывает тестовую сеть\n'+body,entities:[{className:'MessageEntityBold',offset:0,length:30}]});
 const rows=channelPublications([make('Что такое Example?\nКак поучаствовать:',1),make('Нераспознанный формат',2)],-1004471352065,Date.parse(at));expect(rows[0].kind).toBe('guide');expect(rows[1].kind).toBe('unknown');expect(rows[0].url).toBe('https://t.me/c/4471352065/1');
});

test('timeouts/configuration/version failures are provider problems in writer and checker, not draft repair feedback',async()=>{
 for(const message of ['Editorial Codex timeout','Codex configuration missing','Unverified Codex version'])for(const stage of ['research','check']){
  let research=0,checks=0;const records:GuideAttempt[]=[];
  await expect(prepareActivityGuide(at,[],{research:async()=>{research++;if(stage==='research')throw Error(message);return raw;},check:async()=>{checks++;throw Error(message);},record:r=>records.push(r)})).rejects.toThrow(message);
  expect(research).toBe(1);expect(checks).toBe(stage==='check'?1:0);expect(records[0].error).toBe('Provider failure: service');
 }
});
test('old matching guides and unknown records cannot be crowded out by recent news',()=>{
 const news=Array.from({length:20},(_,i)=>({id:'news'+i,title:'Example обновил продукт '+i,kind:'news' as const,date:'2026-12-04'}));
 const prior={id:'old',title:guide.title,kind:'guide' as const,date:'2026-10-01',url:'https://delabs.space/activities/old'};
 const unknown={id:'unknown',title:'Example инструкция к тестовой сети',kind:'unknown' as const,date:'2026-10-01'};
 const result=activityGuideHistory(guide as any,[...news,prior,unknown]);expect(result).toHaveLength(12);expect(result[0]).toMatchObject(prior);expect(result[1].id).toBe('unknown');
 expect(relatedPublications(guide.title,[...news,prior]).some(r=>r.id==='old')).toBe(false);
});
test('a format issue on the second candidate gets one repair, then a full independent check',async()=>{
 let calls=0,checks=0;const prompts:string[]=[],records:GuideAttempt[]=[];
 const malformed=JSON.stringify({guide:{...guide,steps:guide.steps.map((s,i)=>i===1?{...s,text:'Проверяем запрос кошелька и подтверждаем понятную операцию.',risks:['wallet','transaction']}:s)}});
 await prepareActivityGuide(at,[],{research:async f=>{prompts.push(f);return ++calls===2?malformed:raw;},check:async()=>++checks===1?{...ok,problems:[{claim:'program',issue:'Программа завершилась',severity:'block',where:'body'}]}:ok,record:r=>records.push(r)});
 expect(calls).toBe(3);expect(checks).toBe(2);expect(prompts[2]).toContain('describe transaction action explicitly');expect(prompts[2]).toContain(malformed);expect(records.at(-1)?.formatRepair).toBe(true);
});
test('format repair is capped once per edition, independently of the two-candidate budget',async()=>{
 let calls=0,checks=0;
 await expect(prepareActivityGuide(at,[],{research:async()=>{calls++;return'{"guide":null}';},check:async()=>{checks++;return ok;},record:()=>{}})).rejects.toThrow('at most one format repair');expect(calls).toBe(3);expect(checks).toBe(0);
});

test('malformed typed catalog rows stop rather than silently erasing duplicate history',async()=>{
 const malformed=async()=>Response.json([{kind:'digest',title:'Example объявил продукт'}]);await expect(recentPublishedPublications(malformed as unknown as typeof fetch)).rejects.toThrow('Invalid published catalog record');
});

test('new guides repair an absent or invalid duration once before complete source review',async()=>{
 for(const time of [undefined,'Не указано','5 минут','≈0 мин','≈10–5 мин','≈5–10 мин гарантированно']){
  let calls=0,checks=0;const prompts:string[]=[],records:GuideAttempt[]=[];
  const result=await prepareActivityGuide(at,[],{research:async f=>{prompts.push(f);return calls++?raw:JSON.stringify({guide:{...guide,time}});},check:async c=>{checks++;expect(c.body).toContain('Время: ≈5–10 мин');expect(c).toMatchObject({verificationProfile:'guide',requireActivity:true,requireIndependentSources:true});return ok;},record:r=>records.push(r)});
  expect(result.time).toBe('≈5–10 мин');expect(calls).toBe(2);expect(checks).toBe(1);expect(records[0].error).toContain('time:');expect(prompts[1]).toContain('Разрешено менять лишь поля time');
 }
});
test('time estimates still fail full QA for implausible effort or omitted required waiting',async()=>{
 let checks=0;
 await expect(prepareActivityGuide(at,[],{research:async()=>raw,check:async c=>{checks++;expect(c.body).toContain('Время: ≈5–10 мин');return{...ok,problems:[{claim:'time',issue:'Пропущено обязательное ожидание крана',severity:'block',where:'body'}]};},record:()=>{}})).rejects.toThrow('Пропущено обязательное ожидание крана');expect(checks).toBe(2);
});
test('duration validation never invents a default from the project or number of steps',async()=>{
 let calls=0,checks=0;const noTime=JSON.stringify({guide:{...guide,time:undefined}});
 await expect(prepareActivityGuide(at,[],{research:async()=>{calls++;return noTime;},check:async()=>{checks++;return ok;},record:()=>{}})).rejects.toThrow('time:');expect(calls).toBe(3);expect(checks).toBe(0);
 for(const time of ['≈15 мин','≈20–40 мин','≈1–2 ч'])expect((await prepareActivityGuide(at,[],{research:async()=>JSON.stringify({guide:{...guide,time}}),check:async()=>ok,record:()=>{}})).time).toBe(time);
});


test('missing time and risk metadata are reported together for the single bounded repair',async()=>{
 let calls=0,checks=0;const bad={...guide,time:undefined,steps:guide.steps.map((s,i)=>i===1?{...s,risks:[]}:s)};
 await prepareActivityGuide(at,[],{research:async f=>{if(calls++===0)return JSON.stringify({guide:bad});expect(f).toContain('time:');expect(f).toContain('missing risk label wallet');expect(f).toContain('steps.1.risks');return raw;},check:async()=>{checks++;return ok;},record:()=>{}});expect(calls).toBe(2);expect(checks).toBe(1);
});
