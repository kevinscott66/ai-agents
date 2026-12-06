/** Reader usefulness is separate from factual entailment and does not identify authorship. */
import{plainTelegramText}from'./telegram-format.ts';
import type{RepairEvidence}from'./daily-repair-evidence.ts';
import type{DailyStory,DailyCopyIssue}from'./channel-daily-spec.ts';
import{READER_LANGUAGE_POLICY}from'./editorial-style.ts';
const exact=(v:unknown,keys:string[])=>!!v&&typeof v==='object'&&!Array.isArray(v)&&JSON.stringify(Object.keys(v).sort())===JSON.stringify([...keys].sort());
export const FACT_USEFULNESS_POLICY='До автора оцени содержательность набора. Объедини перефразировки одного утверждения в одну группу; факт выпуска и повтор «веса выпущены» не являются двумя деталями. Название/принадлежность к серии и общий фон — background. Нужны событие и минимум две самостоятельные полезные детали: срок, механизм, доступ, конкретный результат, стоимость или ограничение. Не придумывай детали ради числа групп. Каждый факт включи ровно в одну группу; существенные условия сохраняй даже если они не добавляют новизны. sufficient=true только если из такого набора получается полезная короткая статья без повторов и рассказа о верификации.';
export const READER_COPY_ISSUE_KINDS=['repetition','verification_narration','filler','unsupported_emphasis','generic_advice','unexplained_jargon']as const;
export const READER_COPY_POLICY='Проверь читательский текст как редактор по принципам humanizer: каждое предложение внутри одного поля должно добавлять информацию. Обычное пересечение заголовка, описания и полного текста допустимо; повтор одного тезиса внутри body, растягивание объёма, рассказ о сопоставлении источников и дежурные итоги — нет. Сохрани модальность, факты, ограничения и риски. Атрибуция конкретного утверждения («по данным Reuters, компания продала…») допустима; рассказ «второе издание независимо подтвердило событие» вместо новости — служебный комментарий. Не определяй авторство текста и не требуй новых обещаний или советов. '+READER_LANGUAGE_POLICY+' Замечание unexplained_jargon требует конкретного необъяснённого термина в читательском контексте; точное название кнопки, проекта, тикер или технология с понятной ролью сами по себе не ошибка. Верни copy_review:{passed,issues:[{field:title|summary|body,kind:'+READER_COPY_ISSUE_KINDS.join('|')+',quote,reason}]}; quote копируй буквально из указанного поля или его видимого текста без Markdown-разметки: 8–1200 знаков, короткий термин цитируй вместе с соседними словами. При passed=true issues пуст.';
const string=(min:number,max:number)=>({type:'string',minLength:min,maxLength:max});
export const editorialSufficiencySchema={type:'object',additionalProperties:false,required:['sufficient','reason','fact_groups'],properties:{sufficient:{type:'boolean'},reason:string(15,600),fact_groups:{type:'array',minItems:0,maxItems:12,items:{type:'object',additionalProperties:false,required:['kind','fact_ids','reader_value'],properties:{kind:{type:'string',enum:['event','detail','background']},fact_ids:{type:'array',minItems:1,maxItems:12,items:string(1,80)},reader_value:string(15,600)}}}}};
export function editorialSufficiencyErrors(value:unknown,e:RepairEvidence):string[]{
 if(!exact(value,['sufficient','reason','fact_groups']))return['Missing editorial sufficiency assessment'];const v=value as any;
 if(v.sufficient!==true||typeof v.reason!=='string'||v.reason.trim().length<15||v.reason.length>600||!Array.isArray(v.fact_groups)||v.fact_groups.length<3||v.fact_groups.length>e.facts.length)return['Insufficient distinct useful facts before authoring'];
 const ids=new Set(e.facts.map(f=>f.id)),seen=new Set<string>();let events=0,details=0;
 for(const row of v.fact_groups){
  if(!exact(row,['kind','fact_ids','reader_value'])||!['event','detail','background'].includes(row.kind)||typeof row.reader_value!=='string'||row.reader_value.trim().length<15||row.reader_value.length>600||!Array.isArray(row.fact_ids)||!row.fact_ids.length)return['Invalid usefulness fact group'];
  for(const id of row.fact_ids){if(typeof id!=='string'||!ids.has(id)||seen.has(id))return['Missing, foreign or repeated usefulness fact'];seen.add(id);}
  const hasEvent=row.fact_ids.some((id:string)=>e.facts.find(f=>f.id===id)!.event);
  if((row.kind==='event')!==hasEvent)return['Event identity changed in usefulness groups'];
  if(row.kind==='event')events++;if(row.kind==='detail')details++;
 }
 return seen.size===ids.size&&events===1&&details>=2?[]:['Missing useful details or incomplete fact grouping'];
}
export function readerCopyIssues(a:Pick<DailyStory,'title'|'summary'|'body'>):DailyCopyIssue[]{
 const issues:DailyCopyIssue[]=[];
 for(const field of ['title','summary','body']as const){
  const text=plainTelegramText(a[field]);
  const meta=[/(?:втор(?:ой|ое)|об[ае]|два)\s+(?:независим[а-яё]*\s+)?(?:источник[а-яё]*|издани[а-яё]*)[^.!?\n]{0,80}(?:подтвержд|подтверд|свер|сопостав)/iu,/(?:независим[а-яё]*\s+подтверждени[а-яё]*|независимо\s+подтвержд[а-яё]*)[^.!?\n]{0,70}(?:релиз|событи|публикаци|издани|источник)/iu,/(?:релиз|событи)[^.!?\n]{0,70}независимо\s+подтвержд/iu,/(?:официальный\s+репозиторий|первоисточник)[^.!?\n]{0,90}(?:а\s+(?:второе|другое)\s+издание|независим[а-яё]*\s+подтвержд)/iu];
  if(meta.some(re=>re.test(text)))issues.push({field,message:'Reader copy narrates source verification instead of the event'});
  // Cross-field headline/lead overlap is deliberate; only full repeated sentences within a field count.
  const sentences=text.split(/(?<=[.!?])\s+|\n+/u).map(s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()).filter(s=>s.length>=50);
  if(new Set(sentences).size!==sentences.length)issues.push({field,message:'Reader copy repeats a full sentence within the same field'});
 }
 return issues;
}
export function parsedReaderCopyIssues(value:unknown,a:Pick<DailyStory,'title'|'summary'|'body'>):{valid:boolean;passed:boolean;issues:DailyCopyIssue[]}{
 const deterministic=readerCopyIssues(a);const invalid=()=>({valid:false,passed:false,issues:[...deterministic,{field:'body' as const,message:'Missing or malformed independent reader-copy review'}]});
 if(!exact(value,['passed','issues']))return invalid();const v=value as any;
 if(typeof v.passed!=='boolean'||!Array.isArray(v.issues)||v.issues.length>12||v.passed!==(v.issues.length===0))return invalid();
 const issues:DailyCopyIssue[]=[...deterministic];
 for(const row of v.issues){
  if(!exact(row,['field','kind','quote','reason'])||!['title','summary','body'].includes(row.field)||!READER_COPY_ISSUE_KINDS.includes(row.kind)||typeof row.quote!=='string'||row.quote.trim().length<8||row.quote.length>1200||!a[row.field as keyof typeof a].includes(row.quote)&&!plainTelegramText(a[row.field as keyof typeof a]).includes(row.quote)||typeof row.reason!=='string'||row.reason.trim().length<15||row.reason.length>600)return invalid();
  issues.push({field:row.field,message:row.kind+': '+row.reason});
 }
 return{valid:true,passed:v.passed&&!issues.length,issues};
}
