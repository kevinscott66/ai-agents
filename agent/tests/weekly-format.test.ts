import{expect,test}from'bun:test';
import{formatWeeklyCaption,referenceWeeklyCaption,WEEKLY_HEADLINE,WEEKLY_INTRO,WEEKLY_CLOSING,weeklyPeriodLabel,weeklyCoverFields,type WeeklyItem}from'../lib/weekly-reference-post.ts';
import{buildWeeklyPending}from'../tools/weekly-draft.ts';
import{buildFinalText,headline}from'../tools/approve-poll.ts';
import{buildCustomEmojiEntities,DELABS_EMOJI}from'../lib/custom-emoji-map.ts';
import{HTMLParser}from'telegram/extensions/html';
import{mdToUserbotHtml}from'../lib/telegram-format.ts';
import{CHANNEL_FOOTER,ensureChannelFooter}from'../lib/channel-footer.ts';
const from=new Date('2026-11-29T21:00:00Z'),to=new Date('2026-12-06T21:00:00Z'),period={from:from.toISOString(),to:to.toISOString()};
const items:WeeklyItem[]=['Alpha','Beta','Gamma'].map((title,i)=>({title,summary:'Открыта регистрация в опубликованную программу тестирования.',date:from.getTime()+86400000,guide:false,sourcePostId:100+i,url:'https://t.me/delabsru/'+(100+i)}));
test('one canonical reference structure surrounds actionable summaries with actual intro and closing',()=>{
 const text=formatWeeklyCaption(items,from,to);expect(referenceWeeklyCaption(items,from,to)).toBe(text);
 expect(text).toStartWith(`🧩 **${WEEKLY_HEADLINE} (${weeklyPeriodLabel(period)})**`);expect(text).toContain(WEEKLY_INTRO);
 expect(text.indexOf(WEEKLY_CLOSING)).toBeGreaterThan(text.indexOf('/102'));expect(text).toEndWith(WEEKLY_CLOSING+'\n\n'+CHANNEL_FOOTER);
 expect(()=>formatWeeklyCaption([{...items[0],sourcePostId:999},...items.slice(1)],from,to)).toThrow('source identity');
});
test('weekly pending cover identity retains the explicit report period across midnight; legacy text is exact',()=>{
 const text=formatWeeklyCaption(items,from,to),p=buildWeeklyPending({id:17},text,'2026-12-07T04:00:00Z',period)!;
 expect(p.formatPolicyVersion).toBe(3);expect(p.weeklyPeriod).toEqual(period);expect(headline(p)).toBe(WEEKLY_HEADLINE);expect(buildFinalText(p)).toBe(text);
 expect(weeklyCoverFields(p.weeklyPeriod!)).toEqual({title:WEEKLY_HEADLINE,subtitle:'Итоги недели',date:weeklyPeriodLabel(period),tag:'AI × Web3'});
 expect(()=>buildFinalText({...p,weeklyPeriod:{from:'2026-12-06T21:00:00Z',to:'2026-12-13T21:00:00Z'}})).toThrow('mismatch');
 expect(()=>buildFinalText({...p,weeklyPeriod:undefined})).toThrow('mismatch');expect(()=>buildFinalText({...p,formatPolicyVersion:99})).toThrow('Unsupported');
 expect(buildFinalText({...p,formatPolicyVersion:1,text:'Старый одобренный текст\n\n'})).toBe(ensureChannelFooter('Старый одобренный текст\n\n'+CHANNEL_FOOTER));
 expect(buildFinalText({...p,formatPolicyVersion:1,text:'Старый одобренный текст\n\n'+CHANNEL_FOOTER+'\n\n'})).toBe(ensureChannelFooter('Старый одобренный текст\n\n'+CHANNEL_FOOTER));
 const legacy='🧩 **Прежний заголовок**\n\n'+items.map(x=>`⏺️ **${x.title}**\n${x.summary}\n👉 [Пост в дайджесте](${x.url})`).join('\n\n')+'\n\n'+CHANNEL_FOOTER+'\n\n';
 expect(buildFinalText({...p,formatPolicyVersion:2,text:legacy})).toBe(legacy);
 for(const bad of [legacy.replace('https://t.me/delabsru/100','https://t.me/foreign/100'),legacy.replace('https://t.me/delabsru/100','https://delabs.space/digest/alpha'),legacy.replace('⏺️ **Alpha**','Alpha'),legacy.replace(/👉 \[Пост в дайджесте\]\([^\n]+\)\n/g,''),legacy+'x'.repeat(1901),'Malformed legacy caption'])expect(()=>buildFinalText({...p,formatPolicyVersion:2,text:bad})).toThrow();
 expect(()=>buildWeeklyPending({id:17},text,undefined,{from:period.from,to:'invalid'})).toThrow('period');
});
test('weekly custom emoji profile preserves real intro and closing documents without changing other formats',()=>{
 const[plain,entities]=HTMLParser.parse(mdToUserbotHtml(formatWeeklyCaption(items,from,to)));
 const weekly=buildCustomEmojiEntities(plain,entities,'weekly'),normal=buildCustomEmojiEntities(plain,entities);
 const id=(list:any[],glyph:string)=>String(list.find(e=>plain.slice(e.offset,e.offset+e.length)===glyph)?.documentId);
 expect(id(weekly,'🗓')).toBe(DELABS_EMOJI['🗓']!);expect(id(weekly,'👇')).toBe(DELABS_EMOJI['👇']!);expect(id(weekly,'🤗')).toBe('5348356945021519379');
 expect(id(normal,'🤗')).toBe(DELABS_EMOJI['🤗']!);expect(weekly.filter(e=>plain.slice(e.offset,e.offset+e.length)==='⏺️')).toHaveLength(3);
 expect(normal.filter(e=>plain.slice(e.offset,e.offset+e.length)!=='🤗')).toEqual(weekly.filter(e=>plain.slice(e.offset,e.offset+e.length)!=='🤗'));
 expect(id(weekly,'🧩')).toBe('undefined');
});
