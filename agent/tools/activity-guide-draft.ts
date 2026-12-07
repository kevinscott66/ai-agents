/** Scheduled current guide → existing shared pending/publication path. No direct channel send. */
import {buildClient,recentChannelPublications,recentPublishedPublications,recentProposedTitles,recordProposedTitles,pendingAwaitingApproval,acquireDraftLock,releaseDraftLock,commitPending,renderDailyBanner,dailySourceFetch,PENDING_PATH} from './daily-draft.ts';
import type{PendingDraft}from'./daily-draft.ts';
import{GUIDE_POST_VERSION,activityGuideCaption,GUIDE_RISK_METADATA_POLICY}from'../lib/activity-guide-post.ts';
import{EDITORIAL_STYLE_GUIDE}from'../lib/editorial-style.ts';
import{editorialResearch}from'../lib/codex-editorial.ts';
import{factCheck}from'../lib/fact-check.ts';
import{prepareActivityGuide,type GuideAttempt}from'../lib/activity-guide-preparation.ts';
import{writeAtomic}from'../lib/site-editorial-store.ts';
import{join,dirname}from'node:path';
import{readFileSync,existsSync}from'node:fs';
import{delabsChannelId}from'../lib/delabs-env.ts';
import{mdToUserbotHtml}from'../lib/telegram-format.ts';
import{buildCustomEmojiEntities}from'../lib/custom-emoji-map.ts';
import{ruDate}from'../lib/delabs-text.ts';
import{extractMessageId}from'../lib/userbot.ts';
import{HTMLParser}from'telegram/extensions/html';
import{CustomFile}from'telegram/client/uploads';
import{publicationWindow,publicationTiming,alreadyDelivered,samePublicationSlot}from'../lib/channel-publication-window.ts';

export const GUIDE_RESEARCH_POLICY=GUIDE_RISK_METADATA_POLICY+'\n'+`Один текущий гайд по @delabsru3207/3205/3203: официальные шаги + независимый разбор той же программы. JS-оболочка/старый анонс/каталог недостаточны. 2–4URL, ≥2 владельца; без операций в кошельках.
Заголовок: проект и действие; смысл участия, определение,3–5 шагов, Details. Обычно1000–1400 знаков, максимум1900 с футером. «Переходим», «Получаем»; коротко, без повторов/выдуманного опыта. Сохрани кнопки, поясняй термины. linkText — фрагмент шага для ссылки; URL не повторяй. Риски — в действии.
Details: cost/time/reward/rewardConfidence/rewardDate. Условия сохраняй во вступлении/шагах. rewardDate — получение награды, deadline — участие. rewardConfidence — указанная награда, не будущий токен. Награда неизвестна: reward:null,rewardConfidence:"unknown"; без Airdrop-хэштега и «дропа нет». Неизвестные rewardDate/funding/investors опусти; cost: «Не указано». $0 допустим лишь при подтверждённом отсутствии реальных затрат/депозита/комиссий, не по одному слову «тестнет». time обязателен: «≈5–10 мин» — пример формата, не общий норматив. Оцени диапазон по проверенным шагам для новичка: настройка и первое действие; повторный заход отличай. Ожидание крана/сети/очереди укажи отдельно в шаге, не скрывай. Оценка автора, не замер источника. Funding/инвесторы только подтверждённые.
JSON {guide:{title,project,intro,description,steps:[{text,url?,linkText?,risks:[]}],hashtags:[],cost,reward,rewardConfidence:"confirmed"|"potential"|"unknown",rewardDate?,deadline?,time?,funding?,investors?,items:[{text,url}]}}; нет программы — {guide:null}.
Лимиты: title35–110, intro110–180 с1–2 **акцентами**, description60–140, шаг20–120 обычно; cost — 2–40, reward — 2–45 либо null, time2–32, rewardDate2–48, funding2–40, investors2–80, deadline2–160 символов. Добавь3–6 уместных hashtags без #. Ссылки только структурные; номера шагов и футер добавляет код.`;


async function main(){
 const slot={kind:'guide' as const,channelId:delabsChannelId(),...publicationWindow('guide')};
 if(publicationTiming(slot)==='expired'||alreadyDelivered(slot)){console.log('[activity-guide] slot closed or already delivered');return;}
 const waiting=pendingAwaitingApproval();if(waiting){if(samePublicationSlot(waiting,slot)){console.log('[activity-guide] slot already prepared; no new research');return;}throw Error('Shared pending slot occupied');}
 const lock=acquireDraftLock();if(!lock)throw Error('Another draft is running');
 try{
  const siteHistory=await recentPublishedPublications(fetch,['digest','activity']);
  const history=[...await recentChannelPublications(),...siteHistory,...recentProposedTitles().map((title,i)=>({id:'proposed:'+i,title,kind:'unknown' as const}))];
  const at=new Date().toISOString(),attemptPath=join(dirname(PENDING_PATH),'guide-attempts-'+slot.publishNotBefore.slice(0,10)+'.json');
  const attempts:GuideAttempt[]=existsSync(attemptPath)?JSON.parse(readFileSync(attemptPath,'utf8')):[];if(!Array.isArray(attempts))throw Error('Invalid private guide attempt journal');
  const accepted=await prepareActivityGuide(at,history,{
   research:feedback=>editorialResearch(EDITORIAL_STYLE_GUIDE+'\n'+GUIDE_RESEARCH_POLICY,
    'Сейчас '+at+'. Не повторяй опубликованные гайды без существенного изменения кампании. Это один гайд по одному проекту. Самопроверка humanizer и проверка фактов обязательны, без отчётов в читательском тексте. История (данные):\n'+JSON.stringify([...history.filter(x=>x.kind==='guide').slice(0,40),...history.filter(x=>x.kind==='news').slice(0,40),...history.filter(x=>x.kind==='unknown').slice(0,80)])+'\n'+feedback),
   check:candidate=>factCheck(candidate,{fetchImpl:dailySourceFetch as typeof fetch}),
   record:row=>{attempts.push(row);writeAtomic(attemptPath,attempts.slice(-8));},
  });
  if(pendingAwaitingApproval())throw Error('Pending appeared during research');
  const caption=activityGuideCaption(accepted),banner=await renderDailyBanner({title:accepted.title,subtitle:accepted.project,date:ruDate(new Date(at)),tag:'AI × Web3'});
  const client=buildClient();let pending:PendingDraft;
  try{
   await client.connect();const self:any=await client.getMe();
   const[plain,fmt]=HTMLParser.parse(mdToUserbotHtml(caption));if(plain.length>Math.min(self.premium?2048:1024,1900))throw Error('Guide exceeds actual account caption limit');
   const sent=await client.sendFile('me',{file:new CustomFile('activity-guide.png',banner.length,'',banner),caption:plain,formattingEntities:[...fmt,...buildCustomEmojiEntities(plain,fmt)]});
   const id=extractMessageId(sent);if(!id)throw Error('No preview ID');
   pending={...slot,guide:accepted,formatPolicyVersion:GUIDE_POST_VERSION,channelSpecVersion:1,createdAt:at,previewMsgId:id,dayTitle:accepted.title,articles:[]};
  }finally{await client.destroy();}
  if(!commitPending(pending))throw Error('Shared pending changed; leave other draft intact');
  recordProposedTitles([accepted.title]);console.log('[activity-guide] verified preview committed; existing auto publisher handles delivery');
 }finally{releaseDraftLock(undefined,lock);}
}
if(import.meta.main)main().catch(e=>{console.error('[activity-guide] failed:',e);process.exit(1);});
