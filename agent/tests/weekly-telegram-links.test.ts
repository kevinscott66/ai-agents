import{test,expect}from'bun:test';
import{weeklyCatalogItems,verifiedWeeklyItems,referenceWeeklyCaption,weeklySourcePostId,readWeeklySourcePosts,requireWeeklyPost,WEEKLY_POST_VERSION}from'../lib/weekly-reference-post.ts';
import{buildCustomEmojiEntities}from'../lib/custom-emoji-map.ts';
import{buildFinalText}from'../tools/approve-poll.ts';
const from=new Date('2026-11-29T21:00:00Z'),to=new Date('2026-12-06T21:00:00Z'),now=Date.parse('2026-12-04T18:00:00Z');
const rows=()=>['Guide','NewsA','NewsB'].map((project,i)=>({kind:i?'digest':'activity',project,title:project+' обновил продукт',summary:'Условия опубликованы.',href:(i?'/digest/':'/activities/')+i,date:'2026-12-03',sourceUrl:'https://t.me/delabsru/'+(100+i)}));
const items=()=>weeklyCatalogItems(rows(),'https://delabs.space',from,to,now);
const posts=()=>rows().map((r,i)=>({id:100+i,date:Math.floor(Date.parse(r.date)/1000),message:'#'+r.project+': обновил продукт'}));
test('no website fallback, guessed message IDs or foreign-channel CTAs',()=>{
 for(const sourceUrl of [undefined,null,'https://delabs.space/digest/a','https://t.me/other/100','https://t.me/c/4471352065/100','http://t.me/delabsru/100','https://t.me/delabsru/0','https://t.me/delabsru/100?x=1','https://t.me/delabsru/100/','https://t.me/delabsru/9007199254740992','javascript:alert(1)']){
  expect(weeklySourcePostId(sourceUrl)).toBeNull();expect(weeklyCatalogItems([{...rows()[0],sourceUrl}],'https://delabs.space',from,to,now)).toEqual([]);
 }
 expect(weeklySourcePostId('https://t.me/delabsru/3210')).toBe(3210);
});
test('actual original message, project identity and publication week required',()=>{
 expect(verifiedWeeklyItems(items(),posts(),from,to,now)).toHaveLength(3);
 for(const change of [{message:''},{message:'Other project'},{date:from.getTime()/1000-1},{date:to.getTime()/1000},{date:now/1000+1}])expect(verifiedWeeklyItems(items(),[{...posts()[0],...change}],from,to,now)).toEqual([]);
 expect(verifiedWeeklyItems(items(),posts().slice(1),from,to,now)).toHaveLength(2);
});
test('multiple projects in a single real digest retain that exact shared post URL',()=>{
 const raw=rows();raw[2].sourceUrl=raw[1].sourceUrl;
 const input=weeklyCatalogItems(raw,'https://delabs.space',from,to,now),messages=[posts()[0],{...posts()[1],message:'#NewsA: первое. #NewsB: второе.'}];
 const text=referenceWeeklyCaption(verifiedWeeklyItems(input,messages,from,to,now),from,to);
 expect(text.match(/Пост в дайджесте\]\(https:\/\/t.me\/delabsru\/101\)/g)).toHaveLength(2);
 expect(text).not.toContain('/digest/');expect(text).not.toContain('/activities/0');expect(text).not.toContain('можно вернуться к пропущенному');
});
test('one project occupies only one weekly slot; story duplicates do not inflate caption',()=>{
 const list=items(),text=referenceWeeklyCaption([list[0],{...list[0],url:'https://t.me/delabsru/900',sourcePostId:900},...list.slice(1)],from,to);
 expect(text.match(/⏺️ \*\*Guide:\*\*/g)).toHaveLength(1);expect(text.match(/👉 \[/g)).toHaveLength(3);
});
test('source retrieval is read-only and bound to the exact main channel',async()=>{
 const calls:any[]=[];const client={resolveUsername:async(username:string)=>{calls.push(username);return{peer:{channelId:1962184621},chats:[{className:'Channel',id:1962184621}]}},getMessages:async(_peer:any,args:any)=>{calls.push(args);return posts()}};
 expect(await readWeeklySourcePosts(client,items(),-1001962184621)).toEqual(posts());expect(calls).toEqual(['delabsru',{ids:[100,101,102]}]);
 await expect(readWeeklySourcePosts({...client,resolveUsername:async()=>({peer:{channelId:4471352065},chats:[{className:'Channel',id:4471352065},{className:'Channel',id:1962184621}]})},items(),-1001962184621)).rejects.toThrow('Wrong weekly source');
 await expect(readWeeklySourcePosts({...client,getMessages:async()=>{throw Error('Telegram unavailable')}},items(),-1001962184621)).rejects.toThrow('Telegram unavailable');
});
test('new policy rejects website CTAs and unknown versions without changing legacy weekly rendering',()=>{
 const text=referenceWeeklyCaption(items(),from,to),p={kind:'weekly'as const,formatPolicyVersion:WEEKLY_POST_VERSION,weeklyPeriod:{from:from.toISOString(),to:to.toISOString()},text,previewMsgId:1,createdAt:'2026-12-06T16:30:00Z',dayTitle:'Итоги недели',articles:[]};
 expect(buildFinalText(p)).toBe(text);expect(()=>buildFinalText({...p,text:text.replace('https://t.me/delabsru/100','https://delabs.space/activities/0')})).toThrow('Telegram');
 expect(()=>buildFinalText({...p,formatPolicyVersion:99})).toThrow('Unsupported weekly');
 expect(buildFinalText({...p,formatPolicyVersion:1,text:'Старый проверенный обзор'})).toContain('Старый проверенный обзор');expect(()=>requireWeeklyPost('Пустой обзор')).toThrow();
});
test('animated source markers and CTA emoji survive UTF16 formatting, not only plain glyphs',()=>{
 const text='🧩 Недельный обзор\n⏺️ Guide\n👉 Гайд\n⏺ News',entities=buildCustomEmojiEntities(text);
 const markers=entities.filter(e=>String('documentId'in e?e.documentId:'')==='5820914686018718964');expect(markers).toHaveLength(2);
 expect(markers.map(e=>text.slice(e.offset,e.offset+e.length))).toEqual(['⏺️','⏺']);expect(entities.some(e=>String('documentId'in e?e.documentId:'')==='5215330331711775720')).toBe(true);
});
