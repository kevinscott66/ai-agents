import{expect,test}from'bun:test';
import{createHash}from'node:crypto';
import{activityGuideCaption,activityGuideCaptionForVersion,parseActivityGuidePost,requireActivityGuidePost,type ActivityGuidePost}from'../lib/activity-guide-post.ts';
import{prepareActivityGuide}from'../lib/activity-guide-preparation.ts';
import{guideFormatRepair,guideFormatRepairIssues}from'../lib/activity-guide-format-repair.ts';
const guide=():ActivityGuidePost=>({title:'Example приглашает проверить переводы в открытой тестовой сети',project:'Example',intro:'Example открыл **тестовую сеть** для проверки переводов. Подключаем кошелёк, получаем тестовые монеты и проверяем результат операции в обозревателе.',description:'Example разрабатывает сеть для приложений с тестовым окружением, где можно проверить отправку переводов.',steps:[{text:'Переходим на сайт и читаем инструкцию тестовой сети.',url:'https://example.com/program',risks:[]},{text:'Подключаем отдельный кошелёк для тестовых операций.',risks:['wallet']},{text:'Получаем тестовые монеты в кране и проверяем баланс.',risks:[]}],cost:'Тестовые монеты без денежной стоимости',reward:'Поинты; размер выплаты не объявлен',rewardConfidence:'potential',items:[{text:'Программа',url:'https://example.com/program'},{text:'Обзор',url:'https://other.example/review'}]});
const raw=(g:ActivityGuidePost)=>JSON.stringify({guide:g});
test('v5 always renders five compact core details with neutral unknowns and separate participation deadline',()=>{
 const g=guide();g.reward=null;g.rewardConfidence='unknown';
 const caption=activityGuideCaption(g),details=caption.split('**Детали:**\n')[1]!.split('\n\n')[0]!;
 expect(details.split('\n')).toEqual(['🔥 Траты: '+g.cost,'⌚️ Время: Не указано','🎖 Тип награды: Не указан','✅ Статус: Неизвестен','📆 Дата получения: Не указана']);
 for(const absent of ['$0','минут','Собрано:','Фонды и инвесторы:','Не объявлена'])expect(caption).not.toContain(absent);
 g.reward='Ваучеры';g.rewardConfidence='confirmed';g.rewardDate='После расчёта';g.deadline='До 10 декабря';g.time='По инструкции';
 const known=activityGuideCaption(g);expect(known).toContain('Дата получения: После расчёта');expect(known).toContain('Участие до: До 10 декабря');expect(known).toContain('Статус: Подтверждено');
});
test('only current guides enforce each short single-line value; legacy caps remain usable',()=>{
 for(const[field,max]of Object.entries({cost:40,reward:45,time:32,rewardDate:48,funding:40,investors:80})){
  const g=guide();(g as any)[field]='а'.repeat(max);expect(()=>parseActivityGuidePost(raw(g))).not.toThrow();
  (g as any)[field]='а'.repeat(max+1);expect(()=>parseActivityGuidePost(raw(g))).toThrow(field);
  for(const version of [1,2,3,4])expect(()=>activityGuideCaptionForVersion(g,version)).not.toThrow();
  (g as any)[field]='строка\nвторая';expect(()=>requireActivityGuidePost(g)).toThrow(field);
 }
});
test('legacy1–4 captions retain exact pre-v5 bytes',()=>{
 const hashes=['862e66712e40e179d69313f6cb632c1c57b77a6f7cab2f645049ccbac30f774b','d17b3872b10d08c651c84af2d7c1a79b5ed6d49f1c73534333eed9366630de43','ca794f5787039a32fd18ab593ae508b698498c5fd8246566e022e95e0f7d7b0d','0484ec0505f1b63f3b77a68f7031c7b7af452982469bf63024a690ef7b9a66a7'];
 for(const[i,hash]of hashes.entries())expect(createHash('sha256').update(activityGuideCaptionForVersion(guide(),i+1)).digest('hex')).toBe(hash);
});
test('new current detail fields cannot leak editorial audit residue; legacy validation stays exact',()=>{
 for(const field of ['time','rewardDate','funding','investors']as const){
  const g=guide();g[field]='[HUMANIZER_REPORT]';expect(()=>requireActivityGuidePost(g)).toThrow();
  for(const version of [1,2,3,4])expect(()=>activityGuideCaptionForVersion(g,version)).not.toThrow();
 }
});
test('reward receipt date is protected during unrelated format repair and reaches full source QA',async()=>{
 const g=guide();g.time='≈5–10 мин';g.rewardDate='После расчёта';const rule=guideFormatRepair(raw(g),[{path:'steps.1.risks',message:'risk',code:'risk-missing'}])!;
 const altered=structuredClone(g);altered.rewardDate='Сегодня';expect(guideFormatRepairIssues(rule,raw(altered))).toHaveLength(1);
 const dateRule=guideFormatRepair(raw(g),[{path:'rewardDate',message:'too long',code:'field'}])!;expect(dateRule.editablePaths).toEqual(['rewardDate']);
 let writes=0,checks=0;
 await expect(prepareActivityGuide('2026-12-07T10:00:00Z',[],{research:async()=>{writes++;return raw(g);},record:()=>{},check:async c=>{
  checks++;expect(c.body).toContain('Дата получения: После расчёта');expect(c).toMatchObject({verificationProfile:'guide',requireActivity:true,requireIndependentSources:true});
  return{at:'2026-12-07T10:00:00Z',opened:2,problems:[{claim:'rewardDate',issue:'Дата выплаты не подтверждена',where:'body',severity:'block'}]};
 }})).rejects.toThrow('No verified current guide');expect(writes).toBe(2);expect(checks).toBe(2);
});
