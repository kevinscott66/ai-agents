import {expect,test}from'bun:test';
import {factCheckPrompt,verdictFrom,type Checkable}from'../lib/fact-check.ts';
const guide=():Checkable=>({title:'Подключаем тестовую сеть и проверяем баланс кошелька',verificationProfile:'guide',requireActivity:true,requireIndependentSources:true,body:'Действия по официальной инструкции; реальные деньги в тестовую сеть не отправляем.',items:[{text:'Условия',url:'https://official.example/program'},{text:'Независимый разбор',url:'https://independent.example/guide'}],priorPublications:[{id:'earlier',title:'Проект объявил запуск сети'}]});
const accepted=()=>({problems:[],sources_opened:guide().items!.map(x=>x.url),activity_supported:true,activity_source_official:true,activity_evidence_url:guide().items![0].url,guide_novel:true,guide_novelty_evidence_url:guide().items![0].url,primary_source_official:true,all_claims_cross_checked:true,independent_sources:guide().items!.map((x,i)=>({url:x.url,publisher:i?'Independent':'Official',owner:i?'Independent':'Project'}))});
test('guide has explicit operational and novelty rules; default news retains the two-source-per-claim rule',()=>{
 const p=factCheckPrompt(guide());expect(p).toContain('новому гайду не нужен новый новостной инфоповод');expect(p).toContain('второе издание не обязано повторять каждую кнопку');expect(p).toContain('Обещанные денежные награды');expect(p).toContain('без существенного изменения условий нельзя');expect(p).toContain('вид неизвестен');expect(p).toContain('верни guide_novel=false');
 const typed=factCheckPrompt({...guide(),priorPublications:[{id:'known',title:'Проект объявил запуск',kind:'news',url:'https://delabs.space/digest/known'}]});expect(typed).toContain('\"kind\":\"news\"');expect(typed).toContain('https://delabs.space/digest/known');
 const g=guide();delete g.verificationProfile;const news=factCheckPrompt(g);expect(news).toContain('каждое существенное утверждение');expect(news).toContain('Сравни именно инфоповод');expect(news).not.toContain('второе издание не обязано');
});
test('guide still fails closed on missing source owners, official activity, evidence bindings and duplicates',()=>{
 expect(verdictFrom(accepted(),[],guide()).problems).toEqual([]);
 for(const changed of [{activity_supported:false},{activity_source_official:false},{activity_evidence_url:'https://other.example/x'},{primary_source_official:false},{all_claims_cross_checked:false},{independent_sources:undefined},{independent_sources:accepted().independent_sources.map(x=>({...x,owner:'Same'}))},{sources_opened:[guide().items![0].url]},{guide_novel:false},{guide_novelty_evidence_url:'https://other.example/x'}])expect(verdictFrom({...accepted(),...changed},[],guide()).problems.some(p=>p.severity==='block')).toBe(true);
});
test('invalid guide profiles cannot disable required gates or conceal a news freshness constraint',()=>{
 for(const changed of [{requireActivity:false},{requireIndependentSources:false},{requireEvent:true},{eventWindow:{from:'2026-12-01',to:'2026-12-03'}},{verificationProfile:'unknown' as any}])expect(verdictFrom(accepted(),[],{...guide(),...changed}).problems.some(p=>p.severity==='block')).toBe(true);
});

test('guide novelty is distinct from news-event novelty and cannot fall back to a news flag',()=>{
 const p=factCheckPrompt(guide()),schema=JSON.parse(p.split('\n').at(-1)!);expect(schema).toHaveProperty('guide_novel');expect(schema).toHaveProperty('guide_novelty_evidence_url');expect(schema).not.toHaveProperty('event_novel');
 const bad={...accepted(),guide_novel:undefined,guide_novelty_evidence_url:undefined,event_novel:true,novelty_evidence_url:guide().items![0].url};expect(verdictFrom(bad,[],guide()).problems.some(p=>p.severity==='block')).toBe(true);
});

test('only guide editorial effort estimates get a scoped plausibility check, never a factual waiver',()=>{
 const p=factCheckPrompt({...guide(),body:'Время: ≈5–10 мин. Ожидание крана зависит от сети.'});
 expect(p).toContain('редакторская оценка активных действий');expect(p).toContain('Необоснованный диапазон');expect(p).toContain('пропуск обязательного ожидания');expect(p).toContain('суммы, комиссии, сроки кампании, награды и дата получения проверяются как прежде');
 const news=factCheckPrompt({...guide(),verificationProfile:'news'});expect(news).not.toContain('редакторская оценка активных действий');expect(news).toContain('каждое существенное утверждение');
});
