/** Historical roundup with links to real original @delabsru posts. */
import{plainInline,ruDateRange}from'./delabs-text.ts';
import{DAY_MS}from'./time-constants.ts';
import{CHANNEL_FOOTER}from'./channel-footer.ts';
import{plainTelegramLength}from'./telegram-format.ts';
export const WEEKLY_POST_VERSION=3;
export const WEEKLY_HEADLINE='Подборка активностей за неделю';
export const WEEKLY_INTRO='🗓 За эту неделю вышло много интересного — если что-то пропустил, самое время нагнать. Собрал в одном месте ключевые активности и гайды 👇';
export const WEEKLY_CLOSING='🤗 Всё самое актуальное ты найдёшь в утренних дайджестах — не забывай заглядывать!';
export interface WeeklyPeriod {from:string;to:string;}
export function weeklyPeriodBounds(period:WeeklyPeriod):{from:Date;to:Date}{
 const from=new Date(period?.from),to=new Date(period?.to);
 if(!Number.isFinite(from.getTime())||!Number.isFinite(to.getTime())||to.getTime()-from.getTime()!==7*DAY_MS)throw Error('Invalid weekly reporting period');return{from,to};
}
export const weeklyPeriodLabel=(period:WeeklyPeriod)=>{const{from,to}=weeklyPeriodBounds(period);return ruDateRange(from,new Date(to.getTime()-1));};
export const weeklyCoverFields=(period:WeeklyPeriod)=>({title:WEEKLY_HEADLINE,subtitle:'Итоги недели',date:weeklyPeriodLabel(period),tag:'AI × Web3'});
export function formatWeeklyCaption(chosen:WeeklyItem[],from:Date,to:Date):string{
 const period={from:from.toISOString(),to:to.toISOString()},range=weeklyPeriodLabel(period);
 if(chosen.length<3||chosen.length>6||new Set(chosen.map(x=>words(x.title))).size!==chosen.length)throw Error('Weekly requires3–6 distinct projects');
 if(chosen.some(x=>weeklySourcePostId(x.url)!==x.sourcePostId))throw Error('Weekly source identity mismatch');
 const lines=[`🧩 **${WEEKLY_HEADLINE} (${range})**`,'',WEEKLY_INTRO,''];
 for(const x of chosen)lines.push(`⏺️ **${plainInline(x.title)}:**`,plainInline(x.summary),`👉 [${x.guide?'Гайд':'Пост в дайджесте'}](${x.url})`,'');
 lines.push(WEEKLY_CLOSING,'',CHANNEL_FOOTER);const text=lines.join('\n');requireWeeklyPost(text);return text;
}
export interface WeeklyItem {title:string;summary:string;url:string;guide:boolean;date:number;sourcePostId:number;evidence?:string;}
export interface WeeklySourcePost {id:number;date:number;message?:string;}
const words=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
/** Never invent a message ID from a project, article slug or selected week. */
export function weeklySourcePostId(value:unknown):number|null {
 if(typeof value!=='string')return null;
 const m=/^https:\/\/t\.me\/delabsru\/([1-9]\d*)$/i.exec(value);if(!m)return null;
 const id=Number(m[1]);return Number.isSafeInteger(id)?id:null;
}
export function weeklyCatalogItems(raw:unknown,base:string,from:Date,to:Date,now=Date.now()):WeeklyItem[]{
 if(!Array.isArray(raw))throw Error('Weekly catalog must be an array');
 const items:WeeklyItem[]=[],seen=new Set<string>();
 for(const r of raw){
  if(!r||!['digest','activity'].includes(r.kind)||r.listingHidden)continue;
  if(typeof r.title!=='string'||typeof r.href!=='string'||typeof r.date!=='string')throw Error('Invalid weekly publication row');
  const date=Date.parse(r.date);if(!Number.isFinite(date)||date<from.getTime()||date>=Math.min(to.getTime(),now+1))continue;
  const u=new URL(r.href,base);if(u.origin!==new URL(base).origin||/[()\s]/.test(u.href)||u.search||u.hash||!u.pathname.startsWith(r.kind==='digest'?'/digest/':'/activities/'))throw Error('Invalid weekly publication URL');
  const sourcePostId=weeklySourcePostId(r.sourceUrl);if(sourcePostId===null||typeof r.project!=='string'||!words(r.project))continue;
  const identity=words(r.project)+':'+sourcePostId+':'+words(r.title);if(seen.has(identity))continue;seen.add(identity);
  const sentences=typeof r.summary==='string'?r.summary.split(/(?<=[.!?])\s/).map((s:string)=>s.trim()).filter(Boolean):[];
  // A factual guide title is more useful than a generic platform introduction.
  const summary=r.kind==='activity'&&/[—-].*(?:платформ|проект|инструмент|сервис)/iu.test(sentences[0]??'')?r.title:sentences[0]??'';
  items.push({title:r.project,summary:summary.length<=260?summary:'',url:'https://t.me/delabsru/'+sourcePostId,guide:r.kind==='activity',date,sourcePostId,evidence:[r.title,typeof r.summary==='string'?r.summary:''].join('\n').slice(0,2400)});
 }
 return items.sort((a,b)=>b.date-a.date);
}
/** An article's provenance is not enough: the actual original message must still exist. */
export function verifiedWeeklyItems(items:WeeklyItem[],posts:WeeklySourcePost[],from:Date,to:Date,now=Date.now()):WeeklyItem[]{
 const byId=new Map(posts.map(post=>[post.id,post]));
 return items.flatMap(item=>{
  const post=byId.get(item.sourcePostId),date=post?.date!*1000;
  if(!post||!Number.isSafeInteger(post.id)||typeof post.message!=='string'||!post.message.trim()||!Number.isFinite(date)||date<from.getTime()||date>=Math.min(to.getTime(),now+1))return [];
  if(!(' '+words(post.message)+' ').includes(' '+words(item.title)+' '))return [];
  return [{...item,date}];
 }).sort((a,b)=>b.date-a.date);
}
export async function readWeeklySourcePosts(client:{resolveUsername:(username:string)=>Promise<any>;getMessages:(peer:any,args:{ids:number[]})=>Promise<any>},items:WeeklyItem[],sourceChannel:number):Promise<WeeklySourcePost[]>{
 const ids=[...new Set(items.map(item=>item.sourcePostId))];if(ids.length>100)throw Error('Weekly source batch exceeds100 posts');if(!ids.length)return [];
 const resolved=await client.resolveUsername('delabsru');
 const peer=resolved.chats?.find((row:any)=>String(row.id)===String(resolved.peer?.channelId));
 if(peer?.className!=='Channel'||'-100'+String(peer.id)!==String(sourceChannel))throw Error('Wrong weekly source channel');
 return Array.from(await client.getMessages(peer,{ids}))as WeeklySourcePost[];
}
/** Current captions retain original Telegram CTAs and the fixed reference structure. */
export function requireWeeklyPost(text:string):void {
 if(!text.startsWith(`🧩 **${WEEKLY_HEADLINE} (`)||!text.includes('\n'+WEEKLY_INTRO+'\n')||!text.includes('\n'+WEEKLY_CLOSING+'\n\n'+CHANNEL_FOOTER))throw Error('Weekly reference structure required');
 requireLegacyWeeklyPost(text);
}
/** Preserve the version-2 admission gates without imposing the new v3 layout. */
export function requireLegacyWeeklyPost(text:string):void {
 const links=[...text.matchAll(/\[(Гайд|Пост в дайджесте)\]\(([^)]+)\)/g)];
 if(links.length<3||links.length>6||links.some(m=>weeklySourcePostId(m[2])===null))throw Error('Weekly CTAs require3–6 original Telegram posts');
 if((text.match(/⏺️ \*\*/g)??[]).length!==links.length)throw Error('Weekly project/CTA mismatch');
 if(plainTelegramLength(text)>1900)throw Error('Weekly caption exceeds1900 characters');
}
export function referenceWeeklyCaption(items:WeeklyItem[],from:Date,to:Date,limit=1800):string {
 const chosen:WeeklyItem[]=[],seen=new Set<string>();
 const add=(rows:WeeklyItem[],count:number)=>{for(const x of rows){const key=words(x.title);if(!seen.has(key)&&count>0){chosen.push(x);seen.add(key);count--;}}};
 add(items.filter(x=>x.guide),2);add(items.filter(x=>!x.guide),4);add(items,6-chosen.length);
 if(chosen.length<3)return '';
 for(;;){
  let text:string;try{text=formatWeeklyCaption(chosen,from,to);}catch(error){if(chosen.length===3)throw error;chosen.pop();continue;}
  if(plainTelegramLength(text)<=limit)return text;
  if(chosen.length===3)throw Error('Three complete weekly items do not fit');chosen.pop();
 }
}
