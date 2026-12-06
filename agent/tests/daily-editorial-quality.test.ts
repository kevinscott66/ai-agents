import{test,expect}from'bun:test';
import{readerCopyIssues,parsedReaderCopyIssues,editorialSufficiencyErrors}from'../lib/daily-editorial-quality.ts';
import{dailyCopyIssues}from'../lib/channel-daily-spec.ts';
import{plainTelegramText,plainTelegramLength}from'../lib/telegram-format.ts';
import{dailyAdmissionErrors}from'../lib/daily-admission.ts';
import type{RepairEvidence}from'../lib/daily-repair-evidence.ts';
import padded from'./fixtures/editorial-quality/padded-release.json';
const facts=[{id:'event',text:'Команда выпустила приложение',event:true},{id:'cost',text:'Комиссия составляет один цент',event:false},{id:'risk',text:'Депозит может быть потерян',event:false}];
const e={facts}as RepairEvidence;
const suff=()=>({sufficient:true,reason:'Есть событие, конкретная стоимость и существенный риск.',fact_groups:facts.map(f=>({kind:f.event?'event':'detail',fact_ids:[f.id],reader_value:'Самостоятельная информация для решения читателя.'}))});
test('jargon feedback is bound to the actual reader field and cannot invent a rewriting reason',()=>{
 const a={title:'Предложение Monero',summary:'tevador открыл issue в Monero Research Lab.',body:'Предложен новый протокол.'};
 const issue={field:'summary',kind:'unexplained_jargon',quote:'открыл issue',reason:'Термин разработки не объясняет читателю, что опубликовано предложение.'};
 const review=parsedReaderCopyIssues({passed:false,issues:[issue]},a);
 expect(review).toEqual({valid:true,passed:false,issues:[{field:'summary',message:'unexplained_jargon: '+issue.reason}]});
 for(const change of [{...issue,field:'body'},{...issue,quote:'Несуществующий термин'},{...issue,quote:'issue'},{...issue,kind:'jargon_guess'}])expect(parsedReaderCopyIssues({passed:false,issues:[change]},a).valid).toBe(false);
 const fixed={...a,summary:'tevador опубликовал предложение в Monero Research Lab.'};
 expect(parsedReaderCopyIssues({passed:false,issues:[issue]},fixed).valid).toBe(false);
 expect(parsedReaderCopyIssues({passed:true,issues:[]},fixed)).toEqual({valid:true,passed:true,issues:[]});
});
test('actual padded release is rejected as reader metadata despite a factual receipt or enough characters',()=>{
 expect(readerCopyIssues(padded).map(i=>i.field)).toContain('body');expect(readerCopyIssues(padded).map(i=>i.field)).toContain('summary');
 const a={...padded,date:'2026-12-04',items:[{text:'Official',url:'https://example.com/a'},{text:'News',url:'https://example.net/b'}]};expect(dailyAdmissionErrors(a)).toContain('Reader copy narrates source verification instead of the event');
 expect(parsedReaderCopyIssues({passed:true,issues:[]},padded).passed).toBe(false);
});
test('independent attribution of a reader-relevant fact is preserved; headline/lead overlap is deliberate',()=>{
 const title='Компания продала оборудование на пять миллионов долларов';const a={title,summary:title,body:'По данным Reuters, компания продала оборудование на пять миллионов долларов. В заявлении компании указан покупатель — фонд Example.'};
 expect(readerCopyIssues(a)).toEqual([]);expect(parsedReaderCopyIssues({passed:true,issues:[]},a)).toEqual({valid:true,passed:true,issues:[]});
});
test('full-sentence repetition within a field fails independently of an affirmative model review',()=>{
 const sentence='Команда открыла регистрацию разработчиков и разрешила создание тестовых приложений.';const a={title:'Новости',summary:'Доступ для разработчиков',body:sentence+'\n\n'+sentence};
 expect(readerCopyIssues(a).some(i=>i.message.includes('repeats'))).toBe(true);expect(parsedReaderCopyIssues({passed:true,issues:[]},a).passed).toBe(false);
});
test('semantic copy review is field-bound, consistent and requires literal evidence rather than arbitrary rewrite authority',()=>{
 const a={title:'Заголовок новости',summary:'Короткое описание новости',body:'Компания выпустила приложение. Повторяется одна мысль без новых сведений.'};
 const valid={passed:false,issues:[{field:'body',kind:'repetition',quote:'Повторяется одна мысль без новых сведений.',reason:'Предложение не добавляет читателю новой информации.'}]};
 expect(parsedReaderCopyIssues(valid,a).issues[0].field).toBe('body');
 for(const value of [undefined,{passed:true},{...valid,passed:true},{passed:false,issues:[]},{...valid,issues:[{...valid.issues[0],quote:'Текст не из проверяемого поля'}]},{...valid,issues:[{...valid.issues[0],field:'source'}]}])expect(parsedReaderCopyIssues(value,a).passed).toBe(false);
});
test('useful fact groups cover every original claim exactly once with one event and two actual details',()=>{
 expect(editorialSufficiencyErrors(suff(),e)).toEqual([]);
 for(const change of [()=>({...suff(),sufficient:false}),()=>({...suff(),fact_groups:suff().fact_groups.slice(0,2)}),()=>({...suff(),fact_groups:[...suff().fact_groups,{kind:'detail',fact_ids:['foreign'],reader_value:'Чужой факт не является одобренной частью материала.'}]}),()=>({...suff(),fact_groups:suff().fact_groups.map((g,i)=>i===1?{...g,fact_ids:['event']}:g)}),()=>({...suff(),fact_groups:suff().fact_groups.map((g,i)=>i===1?{...g,kind:'background'}:g)})])expect(editorialSufficiencyErrors(change(),e).length).toBeGreaterThan(0);
});
test('three rows about release/weights/series are not a useful three-detail article',()=>{
 const weak={facts:[{id:'release',event:true},{id:'weights',event:false},{id:'series',event:false}]}as RepairEvidence;
 const grouping={sufficient:true,reason:'Релиз и доступность весов повторяют одно событие, серия — общий фон.',fact_groups:[{kind:'event',fact_ids:['release','weights'],reader_value:'Единственный конкретный информационный повод.'},{kind:'background',fact_ids:['series'],reader_value:'Название серии не раскрывает практических деталей.'}]};
 expect(editorialSufficiencyErrors(grouping,weak).length).toBeGreaterThan(0);
});
test('short factual news can be complete without six-hundred-character padding, with unchanged title/lead/source rules',()=>{
 const a={title:'Компания открыла регистрацию разработчиков для тестирования новых функций приложения',summary:'Разработчикам доступно **тестирование приложения** с регистрацией по почте. Команда опубликовала документацию и описание тестовой среды; необходимые условия доступа указаны в официальной инструкции проекта.',body:'Команда открыла регистрацию разработчиков для тестирования приложения. Вход доступен по почте, после регистрации участнику создают личный кабинет с тестовой средой и доступом к настройкам проекта.\n\nВ документации опубликованы условия доступа, примеры запросов и правила работы с данными. Она также объясняет, где посмотреть журнал операций и как отправить найденную ошибку команде.',date:'2026-12-05',items:[{text:'Official',url:'https://example.com/a'},{text:'News',url:'https://example.net/b'}]};
 expect(a.body.length).toBeGreaterThanOrEqual(350);expect(a.body.length).toBeLessThan(600);expect(dailyCopyIssues(a)).toEqual([]);expect(readerCopyIssues(a)).toEqual([]);
});

test('actual cached-copy review remains field-bound when the checker quotes rendered Markdown link text',async()=>{
 const fixture=await import('./fixtures/editorial-quality/cached-link-quote.json');const a=fixture.article;
 expect(a.body.includes(fixture.copy_review.issues[1].quote)).toBe(false);
 const review=parsedReaderCopyIssues(fixture.copy_review,a);expect(review.valid).toBe(true);expect(review.passed).toBe(false);expect(review.issues).toHaveLength(2);expect(review.issues.every(i=>i.field==='body')).toBe(true);
 const bad={...fixture.copy_review,issues:[{...fixture.copy_review.issues[1],field:'summary'}]};expect(parsedReaderCopyIssues(bad,a).valid).toBe(false);
 const foreign={...fixture.copy_review,issues:[{...fixture.copy_review.issues[1],quote:fixture.copy_review.issues[1].quote.replace('WEEX','Unrelated')} ]};expect(parsedReaderCopyIssues(foreign,a).valid).toBe(false);
 expect(a.body).toContain('[материале WEEX Crypto News]');
});

test('visible quote projection uses the same rendering and UTF-16 count as the publication formatter',()=>{
 const raw='Команда открыла **доступ** через [кабинет](https://example.com/a?x=1&y=2) & документацию.';
 const visible='Команда открыла доступ через кабинет & документацию.';expect(plainTelegramText(raw)).toBe(visible);expect(plainTelegramLength(raw)).toBe(visible.length);
 const a={title:'Анонс',summary:'Условия',body:raw};const review={passed:false,issues:[{field:'body',kind:'filler',quote:visible,reason:'Строка не содержит самостоятельного нового условия доступа.'}]};expect(parsedReaderCopyIssues(review,a).valid).toBe(true);
});
