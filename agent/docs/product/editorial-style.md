# Editorial quality policy

Source inspiration: [Wikipedia:Signs of AI writing, revision1382688615](https://en.wikipedia.org/w/index.php?title=Wikipedia:Signs_of_AI_writing&oldid=1382688615), consulted30October2026. This advice page describes tendencies; it is not an authorship detector or a Wikipedia policy. The implementation adapts quality problems to DeLabs rather than copying encyclopedia formatting rules.

`lib/editorial-style.ts` provides one pure guide to the site and daily writers, including their existing correction attempts. It checks title, summary, body and activity intro without changing text. Clear assistant residue, unfilled templates, internal citations and canned filler block publication; contextual attribution, significance, repetition and overemphasis produce private warnings. Quotes and code can discuss examples. Common words and punctuation alone do not establish a defect. The channel's required emoji, restrained bold, source links and cover remain.

Both proposal and final manual-overlay copy are checked; manual text is never automatically rewritten. Fact/source/freshness checks remain separate and mandatory. No AI probability, detector service, cosmetic synonym replacement or extra model retry is introduced. Archive records are not mass-edited or removed. Warnings require editorial judgment and do not silently become hard failures.

Model JSON extraction is shared by the site and daily tools in `lib/model-json.ts`;
this only decodes text. Schema, copy quality, source and freshness checks remain
separate. The site's former `extractJson` API is retained for existing callers.

## Reader interest and discovery

`READER_DISCOVERY_STYLE` is part of the shared writer guide: lead with a concrete,
supported event; rank by novelty, consequences and useful action, then include
project names and relevant search terms in readable prose. No keyword clouds,
fabricated urgency, promised rewards, invented audience metrics or claims about
Telegram recommendation ranking. The policy does not score AI authorship.

Weekly copy now receives this guide through `weekly-editorial.ts`; daily/site/guide
writers keep their existing format and factual gates. See `channel-publishing.md`
for the separate weekly generation/review boundary.

## Внутренняя проверка и читательский текст

В заголовке, лиде, статье, описании проекта и шагах не должно быть заданий редактору
(«материал следует исправить», «два утверждения мы снимаем») или диагностики
(«в предоставленных наблюдениях», «предыдущая заглушка»). Вместо команды изложи
подтверждённый факт; неподтверждённые условия назови прямо без обещания награды.
Ограничение доказательств сохраняется: неуспешная проверка не доказывает отсутствие события.
Технические понятия предмета статьи — валидатор, снапшот, API, пайплайн — сами по себе допустимы.
Цитата, объясняющая плохой текст, не является инструкцией редактора.

Reader language follows one shared policy for site articles, digests, guides and
weekly posts. Unfamiliar jargon is translated or briefly explained in context;
GitHub issue can mean a proposal, discussion or task. Exact interface labels,
project names, tickers and technical notation remain intact. Daily independent
reader review can return `unexplained_jargon` with a literal field-bound quote
of8–1200characters, including adjacent words for a short term. This is contextual
reader feedback, not a ban on English words or permission to change facts/risks.

News verification distinguishes an event day from the actual first-publication timestamp. A later report may cover an earlier event; compare source availability with known first publication, never invent a publication time from the event date. Guide first-publication semantics are unchanged.

Guide risk metadata uses the existing combined transaction/signature category. Research and bounded format-repair instructions explain that message signatures require transaction metadata without inventing an on-chain transaction or fee in reader copy. Validators and factual gates remain unchanged.
