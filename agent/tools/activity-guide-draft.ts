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

export const GUIDE_RESEARCH_POLICY=GUIDE_RISK_METADATA_POLICY+'\n'+`Подготовь ОДИН простой практический гайд для текущей доступной активности криптопроекта. Образец @delabsru: заголовок с проектом и конкретным действием, вводный абзац, «Что такое проект?», нумерованные шаги, детали награды/затрат/срока. Пиши компактно: обычно 1000–1400 видимых знаков с футером. Старый гайд сокращай на 10–15%, сохраняя нужные условия. Один факт сообщай один раз: стоимость тестовых активов — в «Тратах», свойства поинтов — в «Награде»; не повторяй одно предупреждение в определении, каждом шаге и деталях. Вступление даёт смысл участия, определение — что за продукт; они не пересказывают друг друга. Вместо тяжёлых конструкций пиши обычными словами: «опцион на BTC», а не «BTC-опционная позиция»; опцион не называй опцией. Убирай «далее», «на данный момент», «важно понимать» и общие оценки, если они ничего не добавляют. Сохраняй названия кнопок и нужные термины. Пиши шаги коротко от первого лица множественного числа: «Переходим», «Подключаем», «Получаем», «Выполняем», как в образцах; это приглашение действовать, а не утверждение, что автор уже участвовал. Не вставляй перед каждым шагом плашки «Подключение кошелька · Транзакция/подпись». Нужную подпись, транзакцию, депозит и существенные ограничения назови прямо в соответствующем шаге. Опасное действие нельзя спрятать за общей фразой. Одна ссылка на платформу в слове по смыслу, без повторного «Открыть» после каждого шага. Для ссылки укажи linkText — точный короткий фрагмент text. Добавь 3–6 релевантных hashtags без #; не добавляй Airdrop при неизвестной награде. Определение проекта не повторяет вводный абзац. Не копируй из образцов ошибки, N/A, абуз и гарантии дропа.
Выбирай программу после чтения действующих официальных шагов и независимого материала о той же программе. JS-оболочка, старый анонс и общий каталог не подтверждают доступность. Допуск к раздаче не обещает выплату. Тестовые активы, поинты, деньги и будущий токен различай. Если вознаграждение в источниках не описано, верни reward:null и rewardConfidence:"unknown"; не выдавай доступ к тестнету за награду, не утверждай отсутствие аирдропа вообще и не добавляй в текст предположений о вознаграждении. Неизвестные затраты не называй нулевыми. Funding/investors/time/deadline включай только если подтверждены; иначе опусти. Если нужны депозит, транзакция или кошелёк, пометь соответствующие шаги risks:["capital","transaction","wallet"]. Ничего сам в кошельках не выполняй.
Верни JSON {guide:{title,project,intro,description,steps:[{text,url?,linkText?,risks:[]}],hashtags:[],cost,reward,rewardConfidence:"confirmed"|"potential"|"unknown",deadline?,time?,funding?,investors?,items:[{text,url}]}}. Title 35–110 знаков, intro 110–180 с 1–2 короткими **жирными** акцентами, description 60–140, 3–5 полных шагов обычно по 20–120 знаков; зависимые действия можно объединять, сохраняя порядок и явную подпись/транзакцию/депозит. Значения cost — 2–140 символов, reward — 2–100 символов для описанной источником награды, иначе null; deadline/time/funding/investors — 2–160 символов каждое. Сформулируй кратко, полными предложениями; проверь эти пределы до ответа. Ссылки только структурными URL, не внутри text. До 4 источников, минимум 2 разных владельца. Весь гайд с футером должен поместиться в 1900 видимых символов. Если текущей подтверждённой программы нет — {guide:null}.`;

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
