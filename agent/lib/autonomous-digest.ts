/** Daily autonomous editions. Legacy/weekly rendering and factual gates stay separate. */
import type {DraftArticle} from './daily-draft-format.ts';
import {dailyStoryErrors,channelDailyText} from './channel-daily-spec.ts';
import {siteArticleUrl} from './channel-site-links.ts';
import {plainTelegramLength} from './telegram-format.ts';
import {extractModelObject} from './model-json.ts';
import{BODY_MIN}from'./site-editorial-state.ts';

export const AUTONOMOUS_DIGEST_VERSION=2;
const DAILY_POLICY={
 audience:"Основная аудитория DeLabs — крипта; ИИ, вайбкодинг и сервисы для бизнеса добавляй по реальной пользе.",
 selection:"Готовый выпуск должен содержать3–4 РАЗНЫХ проекта (внутренний поиск может вернуть только часть пула), а не разные названия/продукты одной компании. Сначала сравни свежесть события, пользу аудитории, последствия, возможность действия, новизну и надёжность подтверждений. Самый сильный подтверждённый повод поставь первым: он задаёт заголовок и обложку. Не выдумывай тренды, просмотры, поисковую частотность или формулу рекомендаций Telegram.",
 keywords:"Для каждого сюжета выбери одну основную поисковую фразу и 2–3 подходящих термина. Название проекта и конкретное действие естественно поставь в заголовок или первое предложение. Ключевые слова должны быть в читаемом тексте, не только на картинке. Не вставляй ИИ, бизнес, маркетинг, чужие бренды, тикеры и синонимы без связи с фактом; без облака тегов и повторения ключа в каждом предложении.",
 headline:"Заголовок цепляет подтверждённым изменением, суммой, доступом или сроком. Одна мысль, разные естественные конструкции, тире не обязательно. Не превращай оборот в прибыль, пул в выплату каждому, поинты в токены, предварительный доступ в стабильный релиз. Не обещай заработок или охваты. Не пиши ИИ-клише, технические комментарии проверки и фразы вроде «это не просто», «меняет правила игры», «стоит отметить». Не имитируй личный опыт или крипторечь избытком сленга.",
 evidence:"До написания открой первоисточник и независимое подтверждение. В текст включай только общий подтверждённый набор фактов двух независимых владельцев. Дополнительная цифра, срок или условие только из одного источника не нужны ради длины. Сохраняй точность даты источника: квартал не превращай в конкретный день. Не добавляй отрицательные утверждения вроде «срок не раскрыт», «действий от владельцев не требуется» или «это не обновление кошелька», если оба источника прямо этого не подтверждают; молчание страницы не доказывает отсутствие. При конфликте источников найди надёжное подтверждение конкретной формулировки либо выбери другой свежий повод. Дата пересказа не заменяет дату события. Сохрани существенные условия, комиссии, ограничения и риски реальных средств.",
 format:`Соблюдай JSON и существующее ТЗ: title70–130знаков, summary200–230 видимых знаков с1–2короткими **жирными** акцентами, body${BODY_MIN}–1200 знаков в2–3абзацах и2–4реальныхисточника. Считай длину чистого текста до добавления Markdown; выбирай объём по содержанию. Проверь длины до ответа. Не добавляй воду ради объёма. Не выдумывай статьи сайта или URL. Неподтверждённое не публикуй ради количества.`
}as const;
export const DAILY_EDITORIAL_POLICY=Object.values(DAILY_POLICY).join("\n");
/** Prose role receives no discovery/web-search command; source verification already precedes it. */
export const DAILY_COPY_POLICY=[DAILY_POLICY.audience,DAILY_POLICY.keywords,DAILY_POLICY.headline,DAILY_POLICY.format].join("\n");

export class NoFreshDailyArticlesError extends Error {
 constructor(){super('No fresh, nonduplicate articles passed independent verification');}
}
export class IncompleteDailyEditionError extends Error {
 constructor(){super('Daily edition requires 3–4 independently verified, different projects');}
}
type Selection={title:string;projectKey:string;project:string};
export class InvalidDailySelectionError extends Error {
 constructor(message='Invalid editorial selection'){super(message);}
}
const key=(value:unknown)=>typeof value==='string'?value.normalize('NFKC').trim().toLowerCase():'';

export function requireAutonomousEdition(articles:DraftArticle[]):void {
 if(!Array.isArray(articles)||articles.length<3||articles.length>4)throw new IncompleteDailyEditionError();
 const keys=articles.map(a=>key(a.projectKey));
 if(keys.some(k=>!(/^[a-z0-9][a-z0-9-]{0,79}$/).test(k))||new Set(keys).size!==keys.length)throw new IncompleteDailyEditionError();
 for(const a of articles){const errors=dailyStoryErrors(a);if(errors.length)throw Error(errors.join('; '));}
}

/** Review selects and orders existing verified copy; no rewritten facts enter the edition. */
export function selectAutonomousEdition(pool:DraftArticle[],raw:string):DraftArticle[] {
 let parsed:{selections?:Selection[]};
 try{parsed=extractModelObject(raw) as typeof parsed;}catch{throw new InvalidDailySelectionError();}
 if(!Array.isArray(parsed.selections))throw new InvalidDailySelectionError();
 if(parsed.selections.length<3)throw new IncompleteDailyEditionError();
 if(parsed.selections.length>4)throw new InvalidDailySelectionError('Invalid editorial selection: too many stories');
 const titles=new Set<string>();
 const selected=parsed.selections.map(s=>{
  if(!s||typeof s.title!=='string'||titles.has(s.title)||typeof s.project!=='string'||!s.project.trim()||s.project.length>100)
   throw new InvalidDailySelectionError('Invalid editorial story identity');
  const matches=pool.filter(article=>article.title===s.title);
  if(matches.length!==1)throw new InvalidDailySelectionError('Invalid editorial story title: copy one exact verified title');
  const project=s.project.normalize('NFKC').trim();
  const literal=project.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const text=(matches[0].title+' '+matches[0].summary).normalize('NFKC');
  if(!new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`,'iu').test(text))
   throw new InvalidDailySelectionError('Invalid editorial project: its label must occur in that story title or lead');
  titles.add(s.title);return {...matches[0],projectKey:key(s.projectKey),project};
 });
 requireAutonomousEdition(selected);return selected;
}

/** One replacement batch, never an unbounded “try until published” model loop. */
export async function researchAutonomousEdition(published:string[],deps:{
 batch:(excluded:string[])=>Promise<DraftArticle[]>;
 review:(pool:DraftArticle[],feedback?:string)=>Promise<string>;
 duplicate:(title:string,history:string[])=>boolean;
 /** Already freshly reverified by the controller, never model supplied. */
 initial?:DraftArticle[];
}):Promise<DraftArticle[]> {
 const pool:DraftArticle[]=[];let selectionRepaired=false;
 for(const a of (deps.initial??[]).slice(0,12))if(!deps.duplicate(a.title,[...published,...pool.map(x=>x.title)]))pool.push(a);
 for(let round=-1;round<2;round++){
  let batch:DraftArticle[]=[];
  try{if(round>=0)batch=await deps.batch([...published,...pool.map(a=>a.title)]);}
  catch(e){if(!(e instanceof NoFreshDailyArticlesError))throw e;}
  for(const a of batch.slice(0,4))if(!deps.duplicate(a.title,[...published,...pool.map(p=>p.title)]))pool.push(a);
  if(pool.length>=3)try{
   const raw=await deps.review(pool);
   try{return selectAutonomousEdition(pool,raw);}
   catch(error){
    if(!(error instanceof InvalidDailySelectionError)||selectionRepaired)throw error;
    selectionRepaired=true;
    const feedback=JSON.stringify({error:error.message,previousResponse:raw.length<=6000?raw:'Oversized response omitted'});
    return selectAutonomousEdition(pool,await deps.review(pool,feedback));
   }
  }
  catch(e){if(!(e instanceof IncompleteDailyEditionError))throw e;}
 }
 throw new IncompleteDailyEditionError();
}

export function legacyAutonomousEditionText(title:string,at:string,articles:DraftArticle[]):string {
 requireAutonomousEdition(articles);
 return channelDailyText(title,at,articles).replaceAll('[Подробнее →](','[Первоисточник](');
}
export function autonomousEditionText(title:string,at:string,articles:DraftArticle[]):string {
 requireAutonomousEdition(articles);
 return channelDailyText(title,at,articles,a=>'[Подробнее →]('+siteArticleUrl((a as DraftArticle).siteId!)+')');
}
export function fitAutonomousEdition(title:string,at:string,articles:DraftArticle[],limit:number):DraftArticle[]{
 requireAutonomousEdition(articles);
 const chosen=articles.slice(0,4);
 while(chosen.length>=3&&plainTelegramLength(autonomousEditionText(title,at,chosen))>limit)chosen.pop();
 requireAutonomousEdition(chosen);return chosen;
}
