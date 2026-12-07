import{test,expect}from'bun:test';
import{buildFinalText}from'../tools/approve-poll.ts';
import{parseActivityGuidePost,activityGuideCaption,activityGuideCaptionForVersion,GUIDE_POST_VERSION,GuideValidationError}from'../lib/activity-guide-post.ts';
import{guideFormatRepair,guideFormatRepairIssues}from'../lib/activity-guide-format-repair.ts';
import{prepareActivityGuide,type GuideAttempt}from'../lib/activity-guide-preparation.ts';
const base=()=>({title:'Example приглашает проверить переводы в открытой тестовой сети',project:'Example',intro:'Example открыл **тестовую сеть** для проверки переводов. Подключаем кошелёк, получаем тестовые монеты и проверяем результат операции в обозревателе.',description:'Example разрабатывает сеть для приложений с тестовым окружением, где можно проверить отправку переводов.',steps:[{text:'Переходим на сайт и читаем инструкцию тестовой сети.',url:'https://example.com/program',risks:[] as string[]},{text:'Подключаем отдельный кошелёк для тестовых операций.',risks:['wallet']},{text:'Получаем тестовые монеты в кране и проверяем баланс.',risks:[]}],time:'≈5–10 мин',cost:'Тестовые монеты без денежной стоимости',reward:'Поинты; размер выплаты не объявлен',rewardConfidence:'potential',items:[{text:'Программа',url:'https://example.com/program'},{text:'Обзор',url:'https://other.example/review'}]});
const serialize=(g:ReturnType<typeof base>)=>JSON.stringify({guide:g});
const fail=(raw:string):GuideValidationError=>{try{parseActivityGuidePost(raw);throw Error('expected validation failure');}catch(error){expect(error).toBeInstanceOf(GuideValidationError);return error as GuideValidationError;}};
test('one repair sees inferred missing metadata and reader disclosures together',()=>{
 const g=base();g.steps[1]={text:'Подключаем MetaMask и подписываем setup message.',risks:[]};g.steps[2]={text:'Подтверждаем действие в интерфейсе программы.',risks:['transaction']};
 const issue=fail(serialize(g));expect(issue.message).toContain('step 2: missing risk label wallet');expect(issue.message).toContain('step 2: missing risk label transaction');expect(issue.message).toContain('step 3: describe transaction action explicitly');
 const rule=guideFormatRepair(serialize(g),issue.issues)!;expect(rule.editablePaths).toEqual(['steps.1.risks','steps.2.linkText','steps.2.risks','steps.2.text']);
 const repair=structuredClone(g);repair.steps[1].risks=['wallet','transaction'];repair.steps[2].risks=['wallet','transaction'];repair.steps[2].text='Подтверждаем транзакцию в кошельке для тестового перевода.';
 expect(guideFormatRepairIssues(rule,serialize(repair))).toEqual([]);expect(()=>parseActivityGuidePost(serialize(repair))).not.toThrow();
});
test('metadata-only repair cannot change reward status, sources, actor or program',()=>{
 const g=base();g.steps[1].risks=[];const error=fail(serialize(g)),rule=guideFormatRepair(serialize(g),error.issues)!;
 for(const field of ['project','cost','reward','rewardConfidence']as const){const next=structuredClone(g);next.steps[1].risks=['wallet'];next[field]=field==='rewardConfidence'?'confirmed':'Changed field';expect(guideFormatRepairIssues(rule,serialize(next))).not.toEqual([]);}
 const next=structuredClone(g);next.steps[1].risks=['wallet'];next.items[0].url='https://example.org/different';expect(guideFormatRepairIssues(rule,serialize(next))).not.toEqual([]);
 next.items=g.items;next.steps[1].text='Подключаем кошелёк и подписываем сообщение для оплаты.';expect(guideFormatRepairIssues(rule,serialize(next))).not.toEqual([]);
 expect(g.steps[1].risks).toEqual([]);
});
test('all render paths accept the same declared browser payment and test funding',()=>{
 const g=base();g.steps[1]={text:'Создаём тестовый кошелёк через Use a passkey.',risks:['wallet']};g.steps[2]={text:'Chat пополняет счёт test FLOP из крана; браузер подписывает платёж за запрос.',risks:['transaction']};
 const parsed=parseActivityGuidePost(serialize(g));expect(activityGuideCaption(parsed)).toContain('браузер подписывает платёж');expect(parsed.steps[2].risks).not.toContain('capital');
});
test('format-only restrictions and source refusal survive together, with full final QA',async()=>{
 const at='2026-12-06T14:00:00Z',first=base(),second=base(),fixed=base();second.steps[1].risks=[];
 const prompts:string[]=[],checks:any[]=[],records:GuideAttempt[]=[];let calls=0;
 const raw=[serialize(first),serialize(second),serialize(fixed)];
 const result=await prepareActivityGuide(at,[],{research:async f=>{prompts.push(f);return raw[calls++]!;},check:async c=>{checks.push(c);return{at,opened:2,problems:checks.length===1?[{claim:'reward',issue:'Условия будущего токена не подтверждены',severity:'block' as const,where:'body' as const}]:[]};},record:r=>records.push(r)});
 expect(result.rewardConfidence).toBe('potential');expect(prompts[2]).toContain('Условия будущего токена не подтверждены');expect(prompts[2]).toContain('Разрешено менять лишь поля steps.1.risks');expect(checks).toHaveLength(2);expect(checks[1]).toMatchObject({verificationProfile:'guide',requireActivity:true,requireIndependentSources:true});expect(records.at(-1)?.formatRepair).toBe(true);
});
test('a forbidden format fact upgrade never reaches factual approval or pending',async()=>{
 const at='2026-12-06T14:00:00Z',first=base(),bad=base(),upgrade=base();bad.steps[1].risks=[];upgrade.rewardConfidence='confirmed';
 const raws=[serialize(first),serialize(bad),serialize(upgrade)],records:GuideAttempt[]=[];let calls=0,checks=0;
 await expect(prepareActivityGuide(at,[],{research:async()=>raws[calls++]!,check:async()=>{checks++;return{at,opened:2,problems:[{claim:'reward',issue:'Награда не подтверждена',severity:'block',where:'body'}]};},record:r=>records.push(r)})).rejects.toThrow('protected facts');
 expect(calls).toBe(3);expect(checks).toBe(1);expect(records.at(-1)?.error).toContain('protected facts');
});

test('current guide source label is accurate for instructions and old pending captions stay exact',()=>{
 const g=parseActivityGuidePost(serialize(base()));const current=activityGuideCaption(g),v3=activityGuideCaptionForVersion(g,3),old=activityGuideCaptionForVersion(g,2);
 expect(GUIDE_POST_VERSION).toBe(5);expect(current).toContain('[Официальный источник](https://example.com/program)');expect(old).toBe(v3.replace('[Официальный источник]','[Анонс проекта]'));
 const pending={kind:'guide' as const,guide:g,formatPolicyVersion:2,createdAt:'2026-12-06T14:00:00Z',previewMsgId:1,dayTitle:g.title,articles:[]};
 expect(buildFinalText(pending)).toBe(old);expect(buildFinalText({...pending,formatPolicyVersion:3})).toBe(v3);expect(buildFinalText({...pending,formatPolicyVersion:4})).toBe(activityGuideCaptionForVersion(g,4));expect(buildFinalText({...pending,formatPolicyVersion:5})).toBe(current);
 expect(()=>buildFinalText({...pending,formatPolicyVersion:99})).toThrow('Unsupported');
 expect(()=>activityGuideCaptionForVersion(g,99)).toThrow('Unsupported');
});
