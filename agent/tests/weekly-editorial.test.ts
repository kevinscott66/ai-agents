import{test,expect}from'bun:test';
import{weeklyEditionFromResponse,writeWeeklyEdition,type WeeklyAsk}from'../lib/weekly-editorial.ts';
import{weeklyCatalogItems,WEEKLY_HEADLINE,WEEKLY_INTRO,WEEKLY_CLOSING,formatWeeklyCaption,type WeeklyItem}from'../lib/weekly-reference-post.ts';
import{buildCustomEmojiEntities}from'../lib/custom-emoji-map.ts';
import{buildBannerSvg}from'../lib/cover-banner.ts';
import{readFileSync}from'node:fs';
import{mdToUserbotHtml}from'../lib/telegram-format.ts';
const from=new Date('2026-11-29T21:00:00Z'),to=new Date('2026-12-06T21:00:00Z');
const items:WeeklyItem[]=[
 {title:'Amadeus',summary:'1 декабря анонсирован бесплатный минт NFT.',evidence:'Amadeus 1 декабря анонсировал Wolf Gang: 3 000 NFT в Ethereum. Free mint; комиссия сети сохраняется.',guide:false,date:Date.parse('2026-12-03'),sourcePostId:3208,url:'https://t.me/delabsru/3208'},
 {title:'Kenomic',summary:'В тестнете начисляют поинты за работу с Keni.',evidence:'Kenomic начисляет поинты в тестнете за работу с ИИ-агентом Keni. Токен не обещан.',guide:true,date:Date.parse('2026-12-03'),sourcePostId:3210,url:'https://t.me/delabsru/3210'},
 {title:'Pacifica',summary:'24 ноября анонсирована программа для авторов.',evidence:'Pacifica 24 ноября анонсировала Educators Sprint для авторов образовательных материалов.',guide:false,date:Date.parse('2026-12-04'),sourcePostId:3211,url:'https://t.me/delabsru/3211'},
];
const posts=items.map(x=>({id:x.sourcePostId,date:x.date/1000,message:x.evidence}));
const good=()=>({headline:WEEKLY_HEADLINE,entries:[{id:0,summary:'1 декабря анонсирован Wolf Gang: 3 000 NFT в Ethereum. Бесплатный минт с комиссией сети.'},{id:1,summary:'В тестнете начисляют поинты за работу с ИИ-агентом Keni. Токен не обещан.'},{id:2,summary:'24 ноября анонсирована Educators Sprint для авторов образовательных материалов.'}]});
const pass=JSON.stringify({supported:true,issues:[]});
test('editorial order and concise copy retain exact original links and animated entities',()=>{
 const draft=good();draft.entries=[draft.entries[2],draft.entries[0],draft.entries[1]];
 const edition=weeklyEditionFromResponse(items,JSON.stringify(draft),from,to);
 expect(edition.items.map(x=>x.title)).toEqual(['Pacifica','Amadeus','Kenomic']);
 expect(edition.text).toContain('[Гайд](https://t.me/delabsru/3210)');expect(edition.text).toContain('[Пост в дайджесте](https://t.me/delabsru/3208)');
 expect(edition.text).toContain(WEEKLY_INTRO);expect(edition.text).toContain(WEEKLY_CLOSING);expect(edition.text).toBe(formatWeeklyCaption(edition.items,from,to));expect(edition.text).toContain('24 ноября');expect(edition.text).not.toContain('Коротко о главном');
 const custom=buildCustomEmojiEntities(edition.text);expect(custom.filter(e=>String('documentId'in e?e.documentId:'')==='5820914686018718964')).toHaveLength(3);
 const svg=buildBannerSvg({title:edition.headline,subtitle:'Итоги недели'});expect(svg.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')).toContain(edition.headline);
});
test('unknown identities, duplicate projects, schema additions and new numbers fail before factual review',()=>{
 for(const change of [()=>({...good(),entries:[...good().entries,{...good().entries[0]}]}),()=>({...good(),headline:'Amadeus готовит 9 000 NFT в Ethereum'}),()=>({...good(),entries:good().entries.map((x,i)=>i?x:{...x,id:99})}),()=>({...good(),extra:'send now'}),()=>({...good(),entries:good().entries.map((x,i)=>i?x:{...x,url:'https://evil.example'})}),()=>({...good(),entries:good().entries.map((x,i)=>i?x:{...x,summary:'Получаем 5000 токенов за участие в этой программе.'})})])expect(()=>weeklyEditionFromResponse(items,JSON.stringify(change()),from,to)).toThrow();
});
test('HTML, injected links, chatbot residue and keyword spam wrappers do not become caption',()=>{
 for(const summary of ['<script>alert(1)</script> Получаем NFT в Ethereum.','На сайте https://evil.example получаем NFT в Ethereum.','В современном мире этот проект играет важную роль.','В тестнете начисляют поинты за работу с Keni.\u202e']){
  const d=good();d.entries[0].summary=summary;expect(()=>weeklyEditionFromResponse(items,JSON.stringify(d),from,to)).toThrow();
 }
});
test('writer receives full accepted lead, not only the first generic sentence',()=>{
 const row={kind:'activity',project:'Kenomic',title:'Kenomic начисляет поинты в тестнете',summary:'Kenomic — платформа для работы с токенами. Поинты начисляются за Keni; токен не обещан.',href:'/activities/kenomic',date:'2026-12-03',sourceUrl:'https://t.me/delabsru/3210'};
 expect(weeklyCatalogItems([row],'https://delabs.space',from,to)[0].evidence).toContain('токен не обещан');
});
test('review compares source facts and chronology; approved copy has no extra generation',async()=>{
 const calls:any[]=[];const ask:WeeklyAsk=async(system,prompt,stage)=>{calls.push({system,prompt,stage});return stage==='write'?JSON.stringify(good()):pass;};
 const result=await writeWeeklyEdition(items,posts,from,to,ask);expect(result.headline).toBe(good().headline);expect(calls.map(x=>x.stage)).toEqual(['write','review']);
 expect(calls[0].system).toContain('humanizer');expect(calls[0].system).toContain('Поисковые');expect(calls[1].prompt).toContain('Токен не обещан');expect(calls[1].system).toContain('анонс с запуском');
});
test('unsupported reward or lost condition is repaired once using full rejected draft',async()=>{
 const wrong=good();wrong.entries[1].summary='За работу с ИИ-агентом Keni получаем гарантированный аирдроп.';
 let writes=0,reviews=0;const ask:WeeklyAsk=async(_system,prompt,stage)=>{
  if(stage==='write'){if(writes++)expect(prompt).toContain(wrong.entries[1].summary);return JSON.stringify(writes===1?wrong:good());}
  return ++reviews===1?JSON.stringify({supported:false,issues:['В источнике не обещан токен']}):pass;
 };
 const result=await writeWeeklyEdition(items,posts,from,to,ask);expect(writes).toBe(2);expect(reviews).toBe(2);expect(result.text).not.toContain('гарантированный');expect(result.text).toContain('Токен не обещан');
});
test('permanent factual rejection stops after one repair, without unreviewed fallback',async()=>{
 let calls=0;await expect(writeWeeklyEdition(items,posts,from,to,async(_s,_p,stage)=>{calls++;return stage==='write'?JSON.stringify(good()):JSON.stringify({supported:false,issues:['Несовпадение даты']});})).rejects.toThrow('fact review rejected');expect(calls).toBe(4);
});
test('ordinary news without source-supported participation cannot bypass the independent review',async()=>{
 const calls:string[]=[];
 await expect(writeWeeklyEdition(items,posts,from,to,async(system,_prompt,stage)=>{
  calls.push(stage);
  if(stage==='write'){expect(system).toContain('Обычная новость о компании без участия не подходит');expect(system).toContain('действие и существенные условия должны быть в facts');return JSON.stringify(good());}
  expect(system).toContain('реальную программу участия/полезное действие');return JSON.stringify({supported:false,issues:['Это новость без подтверждённой программы участия']});
 })).rejects.toThrow('fact review rejected');
 expect(calls).toEqual(['write','review','write','review']);
});
test('source absence and inference failure cannot produce an edition',async()=>{
 let calls=0;await expect(writeWeeklyEdition(items,[],from,to,async()=>{calls++;return'';})).rejects.toThrow('Missing weekly source');expect(calls).toBe(0);
 await expect(writeWeeklyEdition(items,posts,from,to,async()=>{throw Error('Codex unavailable');})).rejects.toThrow('Codex unavailable');
});
test('factual review binds each CTA to its own selected source and excludes other campaigns',async()=>{
 const other={...items[1],sourcePostId:999,url:'https://t.me/delabsru/999',evidence:'ДРУГОЙ_СЕЗОН: другая программа Kenomic и её награда.'};
 const pool=[...items,other],originals=[...posts,{id:999,date:other.date/1000,message:other.evidence}];
 const result=await writeWeeklyEdition(pool,originals,from,to,async(system,prompt,stage)=>{
  if(stage==='write')return JSON.stringify(good());
  const review=JSON.parse(prompt);expect(review.sources).toBeUndefined();expect(review.entries).toHaveLength(3);expect(prompt).not.toContain('ДРУГОЙ_СЕЗОН');
  for(const entry of review.entries){expect(entry.sourceUrl).toBe(items[entry.id].url);expect(entry.sourcePostId).toBe(items[entry.id].sourcePostId);expect(entry.facts).toBe(items[entry.id].evidence);expect(entry.original).toBe(posts.find(p=>p.id===entry.sourcePostId)!.message);}
  return pass;
 });expect(result.sourceIndices).toEqual([0,1,2]);
});
test('writer sees verified facts only; raw originals are reserved for link relevance review',async()=>{
 const originals=posts.map((x,i)=>i?x:{...x,message:x.message+' RAW_UNVERIFIED_PROMISE: получим награду.'});
 await writeWeeklyEdition(items,originals,from,to,async(system,prompt,stage)=>{
  const data=JSON.parse(prompt);
  if(stage==='write'){expect(prompt).not.toContain('RAW_UNVERIFIED_PROMISE');expect(data.sources.every(x=>!('original'in x))).toBe(true);expect(system).toContain('только из его facts');return JSON.stringify(good());}
  expect(data.entries[0].original).toContain('RAW_UNVERIFIED_PROMISE');expect(data.entries[0].facts).not.toContain('RAW_UNVERIFIED_PROMISE');expect(system).toContain('единственный источник утверждений summary');expect(system).toContain('Отсутствие подробности в original не опровергает facts');return pass;
 });
});
test('model copy cannot hide a reward condition in spoiler, code or other Markdown entities',()=>{
 for(const marked of ['||Токен не обещан.||','`Токен не обещан.`','__Токен не обещан.__','_Токен не обещан._','~~Токен не обещан.~~']){
  const draft=good();draft.entries[1].summary='В тестнете начисляют поинты за работу с Keni. '+marked;
  expect(()=>weeklyEditionFromResponse(items,JSON.stringify(draft),from,to)).toThrow('formatting');
 }
 const edition=weeklyEditionFromResponse(items,JSON.stringify(good()),from,to);expect(mdToUserbotHtml(edition.text)).not.toMatch(/<(?:spoiler|code|pre|i|u|s)>/);
 const draft=good();draft.entries[1].summary='Kenomic начисляет поинты в тестнете. Контакт @some_project_team указан в инструкции.';
 expect(()=>weeklyEditionFromResponse(items,JSON.stringify(draft),from,to)).not.toThrow();
});
test('unclosed formatting cannot pair across project boundaries and consume original CTAs',()=>{
 for(const tail of ['```','`','||','__','~~']){
  const draft=good();draft.entries[0].summary+=' '+tail;draft.entries[1].summary+=' '+tail;
  expect(()=>weeklyEditionFromResponse(items,JSON.stringify(draft),from,to)).toThrow('formatting');
 }
});
test('malformed factual verdict does not count as approval',async()=>{
 for(const review of [{supported:'true',issues:[]},{supported:true,issues:['Потерян срок']},{supported:true,issues:[],send:true}])await expect(writeWeeklyEdition(items,posts,from,to,async(_s,_p,stage)=>stage==='write'?JSON.stringify(good()):JSON.stringify(review))).rejects.toThrow();
});
test('five news and one guide reach factual review rather than an invented category quota',async()=>{
 const pool=[...items,...[0,1,2].map(i=>({...items[0],title:'News'+i}))];const draft={headline:good().headline,entries:pool.map((_x,id)=>({id,summary:'Открыта программа для авторов образовательных материалов.'}))};
 expect(weeklyEditionFromResponse(pool,JSON.stringify(draft),from,to).items).toHaveLength(6);
 const originals=pool.map(x=>({id:x.sourcePostId,date:x.date/1000,message:x.evidence}));const calls:string[]=[];
 const edition=await writeWeeklyEdition(pool,originals,from,to,async(_s,_p,stage)=>{calls.push(stage);return stage==='write'?JSON.stringify(draft):pass;});expect(calls).toEqual(['write','review']);expect(edition.items.filter(x=>x.guide)).toHaveLength(1);
 await expect(writeWeeklyEdition(pool,originals,from,to,async(_s,_p,stage)=>stage==='write'?JSON.stringify(draft):JSON.stringify({supported:false,issues:['Условие программы не подтверждено']}))).rejects.toThrow('fact review rejected');
});
test('the original three-to-six project contract supports all-news and all-guide weeks',()=>{
 const pool=items.map(x=>({...x,guide:false}));expect(weeklyEditionFromResponse(pool,JSON.stringify(good()),from,to).items).toHaveLength(3);
 expect(weeklyEditionFromResponse(pool.map(x=>({...x,guide:true})),JSON.stringify(good()),from,to).items).toHaveLength(3);
 expect(()=>weeklyEditionFromResponse(items,JSON.stringify({...good(),headline:'Запуск нового продукта и программы для авторов'}),from,to)).toThrow('fixed activities title');
});
test('weekly inference drop-in supplies existing auth and writable model lock under the strict sandbox',()=>{
 const conf=readFileSync(new URL('../../deploy/systemd/delabs-weekly-draft.service.d/90-codex-inference.conf',import.meta.url),'utf8');
 expect(conf).toContain('CODEX_AUTH_HOME=/var/lib/agent-codex');expect(conf).toContain('ReadWritePaths=/var/lib/agent-codex /var/lib/delabs-editorial/research.lock');expect(conf).toContain('/usr/bin/flock -w 60');expect(conf).not.toContain('ProtectSystem=false');
});
