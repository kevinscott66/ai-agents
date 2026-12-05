import{researchWithEvidence}from'./helpers/fact-repair-fixture.ts';
import {expect,test} from 'bun:test';
import {verdictFrom,blocking,type Checkable} from '../lib/fact-check.ts';
import {researchArticles,dailyFactFeedback,type DraftArticle} from '../tools/daily-draft.ts';

const urls=['https://official.example/announcement','https://independent.example/news'];
const article:DraftArticle={
 title:'Example открыла тестирование нового продукта для разработчиков в публичной программе',date:'2026-12-05',
 summary:'Команда опубликовала **условия тестирования** нового продукта для разработчиков. Участникам доступна документация с описанием возможностей, поддерживаемых сценариев работы и ограничений текущей версии.',
 body:Array.from({length:2},()=>('Команда открыла тестирование продукта и опубликовала документацию. Разработчики могут изучить возможности и условия доступа. ').repeat(3).trim()).join('\n\n'),
 items:urls.map((url,i)=>({text:i?'Издание':'Официальный анонс',url})),sourceCount:2,
};
const valid=()=>({problems:[],sources_opened:urls,primary_source_official:true,all_claims_cross_checked:true,
 independent_sources:urls.map((url,i)=>({url,publisher:i?'Издание':'Команда',owner:i?'Independent':'Example'})),
 event_supported:true,event_evidence_url:urls[0],event_date:'2026-12-05',event_novel:true,novelty_evidence_url:urls[0]});
const checkable:Checkable={...article,requireIndependentSources:true};
const blocks=(raw:Record<string,unknown>,c=checkable)=>blocking(verdictFrom(raw,[],c).problems);

test('silent independence refusals identify the actual missing flag despite two opened owners',()=>{
 for(const field of ['primary_source_official','all_claims_cross_checked'] as const){
  const errors=blocks({...valid(),[field]:false});
  expect(errors).toHaveLength(1);expect(errors[0].issue).toContain(field+' не true');
  expect(errors[0].issue).not.toContain('владельцев 1');
  // Missing booleans and string booleans remain refusals, never inferred success.
  for(const value of [undefined,'true',null])expect(blocks({...valid(),[field]:value})).toHaveLength(1);
 }
 expect(blocks(valid())).toEqual([]);
});

test('source records retain exact URL, authorship, ownership and opened-page gates',()=>{
 const raw=valid();
 const cases:[Record<string,unknown>,string][]=[
  [{...raw,independent_sources:raw.independent_sources.map(r=>({...r,owner:'Example'}))},'владельцев 1'],
  [{...raw,independent_sources:[raw.independent_sources[1]]},'первый URL'],
  [{...raw,sources_opened:[urls[0]]},'источник не был прочитан'],
  [{...raw,independent_sources:[raw.independent_sources[0],{...raw.independent_sources[1],url:urls[1]+'/redirected'}]},'URL не совпадает с items'],
  [{...raw,independent_sources:[...raw.independent_sources,{...raw.independent_sources[0],owner:'Other'}]},'одному URL назначены разные владельцы'],
  [{...raw,independent_sources:[...raw.independent_sources,{url:urls[0],owner:'Example',publisher:''}]},'нет publisher или owner'],
  [{...raw,independent_sources:[]},'владельцев 0'],
 ];
 for(const [input,reason]of cases){const errors=blocks(input);expect(errors.length).toBeGreaterThan(0);expect(errors[0].issue).toContain(reason);}
 // Cosmetic owner spellings must still collapse to one actual owner.
 expect(blocks({...raw,independent_sources:raw.independent_sources.map((r,i)=>({...r,owner:i?'EX-AM PLE':'Example'}))})[0].issue).toContain('владельцев 1');
 // The guide profile retains the same structural independence gates.
 const guide={...checkable,verificationProfile:'guide' as const,requireActivity:true};
 expect(blocks({...raw,activity_supported:true,activity_source_official:true,activity_evidence_url:urls[0],primary_source_official:false},guide)[0].issue).toContain('primary_source_official');
});

test('a missing positive author chain does not authorize an unbound rewrite',async()=>{
 let writes=0,checks=0;
 await expect(researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async()=>{writes++;return JSON.stringify({articles:[article]});},verify:async c=>{checks++;return verdictFrom({...valid(),primary_source_official:false},[],c);}})).rejects.toThrow('No fresh');
 expect(writes).toBe(1);expect(checks).toBe(1);
});

test('actionable diagnostics do not grant more repairs or admit an unsupported revised story',async()=>{
 let writes=0,checks=0;
 await expect(researchArticles([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async()=>{
  writes++;return JSON.stringify({articles:[article]});
 },verify:async c=>{checks++;return verdictFrom({...valid(),all_claims_cross_checked:false},[],c);}})).rejects.toThrow('No fresh');
 expect(writes).toBe(1);expect(checks).toBe(1);
 const feedback=dailyFactFeedback(verdictFrom({...valid(),all_claims_cross_checked:false},[],checkable));
 expect(feedback).toContain('all_claims_cross_checked не true');
});

test('format repair uses checked facts and rechecks the corrected article',async()=>{
 let writes=0,checks=0;const short={...article,summary:'**Условия** опубликованы.'};
 const result=await researchWithEvidence([],{now:Date.parse('2026-12-05T07:00:00Z'),ask:async(_s,prompt)=>{
  writes++;if(writes===1)return JSON.stringify({articles:[short]});
  expect(prompt).toContain('repairKey');expect(prompt).toContain('required');
  expect(prompt).not.toContain('Материалы и замечания');return JSON.stringify({articles:[article]});
 },verify:async c=>{checks++;return verdictFrom(valid(),[],c);}});
 expect(writes).toBe(2);expect(checks).toBe(2);expect(result).toHaveLength(1);
});
