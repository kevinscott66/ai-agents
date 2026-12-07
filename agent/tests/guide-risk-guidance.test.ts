import{expect,test}from'bun:test';
import{activityGuideCaption,activityGuideRepairFeedback,type ActivityGuidePost}from'../lib/activity-guide-post.ts';
import{GUIDE_RESEARCH_POLICY}from'../tools/activity-guide-draft.ts';
import{prepareActivityGuide}from'../lib/activity-guide-preparation.ts';
const guide=():ActivityGuidePost=>({title:'CypherOS: проверяем перевод тестовых активов в приватном режиме',project:'CypherOS',intro:'В тестовой сети доступны **приватные переводы** для знакомства с интерфейсом. Порядок действий и условия участия проверяем по документации проекта.',description:'CypherOS — тестовая платформа для знакомства с приватными переводами и проверки интерфейса.',steps:[{text:'Получаем тестовые активы на странице программы.',risks:[]},{text:'Переходим в CypherOS, подключаем EVM-кошелёк и подписываем сообщение настройки.',risks:['wallet']},{text:'Проверяем результат настройки и читаем инструкцию проекта.',risks:[]}],time:'≈5–10 мин',cost:'Стоимость не опубликована',reward:null,rewardConfidence:'unknown',items:[{text:'Условия',url:'https://example.com/program'},{text:'Обзор',url:'https://example.net/review'}]});
test('message signature keeps the existing combined risk category without inventing a blockchain transaction',()=>{
 const g=guide();expect(()=>activityGuideCaption(g)).toThrow('step 2: missing risk label transaction');
 const feedback=activityGuideRepairFeedback(JSON.stringify({guide:g}),Error('Guide step 2: missing risk label transaction'));
 for(const prompt of [GUIDE_RESEARCH_POLICY,feedback]){expect(prompt).toContain('подпись сообщения/запроса');expect(prompt).toContain('["wallet","transaction"]');expect(prompt).toContain('Не добавляй транзакцию или комиссию');}
 g.steps[1].risks=['wallet','transaction'];const caption=activityGuideCaption(g);expect(caption).toContain(g.steps[1].text);expect(caption).not.toContain('подтверждаем транзакцию');
});
test('the bounded repair receives risk mapping and preserves real signature wording before independent facts are checked',async()=>{
 const g=guide(),raw=JSON.stringify({guide:g}),repaired=structuredClone(g);repaired.steps[1].risks=['wallet','transaction'];let calls=0,checks=0;
 const result=await prepareActivityGuide('2026-12-06T13:10:02Z',[],{research:async feedback=>{calls++;if(calls===1)return raw;expect(feedback).toContain(raw);expect(feedback).toContain('даже если ончейн-транзакции и газа нет');return JSON.stringify({guide:repaired});},check:async c=>{checks++;expect(c.body).toContain(g.steps[1].text);return{opened:2,problems:[],at:'2026-12-06T13:11:00Z'};},record:()=>{}});
 expect(calls).toBe(2);expect(checks).toBe(1);expect(result.steps[1].text).toBe(g.steps[1].text);expect(result.steps[1].risks).toEqual(['wallet','transaction']);
});
