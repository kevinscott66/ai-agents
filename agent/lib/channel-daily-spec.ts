/** Daily-channel contract, separate from article and legacy weekly formats. */
import {plainInline,itemEmoji,ruDate,primarySourceLink} from './delabs-text.ts';
import {CHANNEL_FOOTER} from './channel-footer.ts';
import {plainTelegramLength} from './telegram-format.ts';
import {editorialStyleErrors} from './editorial-style.ts';
import{BODY_MIN}from'./site-editorial-state.ts';
export const CHANNEL_SPEC_VERSION=1;
export const CHANNEL_MAX_PLAIN=1900;
export interface DailyStory {title:string;date:string;summary:string;body:string;items:{text:string;url:string}[];emoji?:string;}
const accents=(s:string)=>[...s.matchAll(/\*\*([^*\n]+)\*\*/g)];
export interface DailyCopyIssue {field:'title'|'summary'|'body';message:string;}
/** Shared format diagnostics for validation and the one bounded field-only repair. */
export function dailyCopyIssues(a:DailyStory):DailyCopyIssue[]{
 const bad:DailyCopyIssue[]=[];const lead=plainInline(a.summary).trim();
 if(plainInline(a.title).trim().length<70||plainInline(a.title).trim().length>130)bad.push({field:'title',message:'ТЗ: заголовок должен содержать70–130знаков'});
 if(lead.length<180||lead.length>340)bad.push({field:'summary',message:'ТЗ: описание пункта должно содержать180–340знаков'});
 if(a.body.length<BODY_MIN||a.body.length>1200||a.body.trim().split(/\n\s*\n/).length<2||a.body.trim().split(/\n\s*\n/).length>3)bad.push({field:'body',message:`ТЗ: полный материал${BODY_MIN}–1200знаков,2–3абзаца`});
 const unsafe=/https?:\/\/|(?:javascript|data|vbscript):|<[^>]*>|\[[^\]]+\]\(/iu;
 if(unsafe.test(a.title+' '+a.summary)){
  const fields=(['title','summary']as const).filter(field=>unsafe.test(a[field]));
  // Preserve the previous combined-field rejection, including split markup.
  for(const field of fields.length?fields:['title','summary']as const)bad.push({field,message:'ТЗ: ссылки добавляются из проверенных источников, HTML запрещён'});
 }
 const highlighted=accents(a.summary);
 if(highlighted.length<1||highlighted.length>2||highlighted.some(m=>m[1].length>120)||highlighted.reduce((n,m)=>n+m[1].length,0)>lead.length/2)bad.push({field:'summary',message:'ТЗ:1–2коротких жирных акцента внутри описания'});
 if(a.summary.replace(/\*\*[^*\n]+\*\*/g,'').includes('*'))bad.push({field:'summary',message:'ТЗ: некорректная жирная разметка описания'});
 return bad;
}
export function dailyStoryErrors(a:DailyStory):string[]{
 const bad=[...new Set(dailyCopyIssues(a).map(x=>x.message))];
 if(a.items.length<2||a.items.length>4||new Set(a.items.map(x=>x.url)).size!==a.items.length||a.items.some(x=>!primarySourceLink([x])))bad.push('ТЗ:2–4различных безопасных источника, первым официальный');
 bad.push(...editorialStyleErrors(a));return bad;
}
/** Keep only audited bold spans; injected links and block/HTML markup remain text. */
export function highlightedLead(raw:string):string {
 let last=0;const out:string[]=[];
 for(const m of accents(raw)) {
  out.push(plainInline(raw.slice(last,m.index)));out.push('**'+plainInline(m[1])+'**');last=m.index!+m[0].length;
 }
 out.push(plainInline(raw.slice(last)));return out.join('').replace(/[\r\n]+/g,' ');
}
export function channelDailyText(title:string,createdAt:string,articles:DailyStory[],details?:(article:DailyStory)=>string):string {
 if(!articles.length||articles.length>4)throw Error('ТЗ: выпуск должен содержать1–4подтверждённых события');
 const errors=articles.flatMap(dailyStoryErrors);if(errors.length)throw Error(errors.join('; '));
 // Reference posts 78–83: full headline, plain date, short intro, emoji-led stories.
 // Sources stay real: do not promise article pages that have not been published.
 const lines=[`📰 **${plainInline(title)}**`,`🗓️ ${ruDate(new Date(createdAt))}`,'','Коротко о главном — детали по ссылкам.',''];
 articles.forEach(a=>{
  const first=primarySourceLink(a.items).replace('[Первоисточник]','[Подробнее →]');
  const second=primarySourceLink(a.items.slice(1)).replace('[Первоисточник]','[Источник]');
  lines.push(`${itemEmoji(a.emoji)} **${plainInline(a.title)}**`,`${highlightedLead(a.summary)} ${details?details(a):first+' · '+second}`,'');
 });
 lines.push(CHANNEL_FOOTER);return lines.join('\n');
}
/** Drop only complete stories; never cut a title, paragraph or footer to fit. */
export function fitDailyStories<T extends DailyStory>(title:string,createdAt:string,articles:T[],limit=CHANNEL_MAX_PLAIN):T[]{
 const selected=articles.slice(0,4);
 while(selected.length&&plainTelegramLength(channelDailyText(title,createdAt,selected))>Math.min(limit,CHANNEL_MAX_PLAIN))selected.pop();
 if(!selected.length)throw Error('ТЗ: ни один полный пункт не помещается в подпись');
 return selected;
}
/** Telegram splits formatting at links/hashtags; compare exact character coverage. */
export function sameChannelEntities(expected:any[],actual:any[]):boolean {
 for(const type of ['MessageEntityBold','MessageEntityItalic','MessageEntitySpoiler','MessageEntityTextUrl','MessageEntityCustomEmoji']) {
  if([...expected,...actual].some(e=>!Number.isInteger(e.offset)||!Number.isInteger(e.length)||e.offset<0||e.length<1||e.offset+e.length>4096))return false;
  const rows=(xs:any[])=>xs.filter(x=>x.className===type);
  if(['MessageEntityBold','MessageEntityItalic','MessageEntitySpoiler'].includes(type)) {
   const coverage=(xs:any[])=>new Set(rows(xs).flatMap(e=>Array.from({length:e.length},(_,i)=>e.offset+i)));
   const a=coverage(expected),b=coverage(actual);if(a.size!==b.size||[...a].some(i=>!b.has(i)))return false;
  }else{
   const keys=(xs:any[])=>rows(xs).map(e=>`${e.offset}:${e.length}:${e.url??e.documentId??''}`).sort();
   if(JSON.stringify(keys(expected))!==JSON.stringify(keys(actual)))return false;
  }
 }
 return true;
}
