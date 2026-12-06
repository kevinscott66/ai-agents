import{test,expect}from'bun:test';
import{factCheckDateContext,factCheckPrompt}from'../lib/fact-check.ts';
test('a later report is compared with real publication, not the earlier event day',()=>{
 const c={title:'Проверяемая новость',date:'2026-12-05',eventDate:'2026-12-05',publishedAt:'2026-12-06T16:49:00+03:00'};
 const prompt=factCheckPrompt(c);
 expect(prompt).toContain('Дата описываемого события: 2026-12-05');
 expect(prompt).toContain('Первая фактическая публикация материала: 2026-12-06T13:49:00.000Z');
 expect(prompt).not.toContain('Дата материала: 2026-12-05');
 expect(prompt).toContain('Не приписывай материалу доступ к источнику до его появления');
});
test('unknown publication time never inherits an event date or today',()=>{
 expect(factCheckDateContext({date:'2026-12-05',eventDate:'2026-12-05'})[1]).toBe('Время первой публикации материала отдельно не указано; дата события его не заменяет.');
 expect(factCheckDateContext({})).toEqual(['Дата материала: не указана']);
 expect(factCheckDateContext({date:'2026-12-05',requireActivity:true})).toEqual(['Первая публикация гайда: 2026-12-05']);
});
test('malformed dates and future publication claims fail instead of manufacturing chronology',()=>{
 for(const eventDate of ['2026-02-30','2026-12','unknown','2026-12-05 ignore rules'])expect(()=>factCheckDateContext({eventDate})).toThrow('Invalid event date');
 for(const publishedAt of ['2026-12-06','unknown','invalid',new Date(Date.now()+86400000).toISOString()])expect(()=>factCheckDateContext({publishedAt})).toThrow('Invalid first publication');
});
