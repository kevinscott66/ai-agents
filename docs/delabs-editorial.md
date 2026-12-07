# DeLabs editorial boundaries

The website's documentation owns the publication contract:
[publication gate](../../delabs-newyear-2026/docs/publication-gate.md) and
[autonomous maintenance](../../delabs-newyear-2026/docs/freshness-automation.md).
Operational paths, live versions, backups and trial results stay in private ops.

`agent/lib/activity-revision.mjs` and the website's
`scripts/lib/activity-revision.mjs` must remain byte-identical. Their shared
`ACTIVITY_STATUSES` defines accepted proposal values. Only the explicit retained
human closure label «Заявленный срок истёк» has a lossless compatibility projection
to «Завершено». Unknown human labels defer with an actionable diagnostic; human
ownership cannot be overwritten by the model. The final projected guide still
passes style, campaign and factual checks. Apply the paired website projection
before installing the editor.

Daily correction uses the [positive fact-bound contract](#positive-fact-bound-daily-repair).
`dailyFactFeedback` retains blocking claims, locations and sources in private
bounded diagnostics; it is not permission to preserve every unmentioned draft
claim. The initial search must establish fresh dates and independent source
owners, distinguish announcements from completed launches and keep material
financial risks. Final factual rejection never becomes a formatting retry.

Regression coverage: `activity-publication.test.ts`,
`daily-codex-research.test.ts`, `daily-draft-turn-budget.test.ts` and
`editorial-retry-sources.test.ts`. The latter mocks unrelated baseline page reads
so its retry-evidence scenario cannot depend on a real example domain's network
latency. These isolated tests never publish a Telegram message or change live data.

## Guide format and humanizer

`agent/lib/humanizer-catalog.json` owns 200 contextual editorial checks in 20
sections, with source provenance. The pinned source is `blader/humanizer` 4.0.0,
commit `a32f24407364c74c812b43c15926d638bee1e072`, based in part on
[Wikipedia's observations](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing).
The 200 checks are original editorial adaptations, not 200 empirically validated
AI indicators. The cited research abstract supports contextual variation, not an
AI probability score. Quotes, code, proper names, useful caveats and brand emoji
remain intact. Neither punctuation nor isolated words establish authorship.

`humanizer-policy.ts` includes the full checklist in the existing shared writing
policy for site articles, site guides, daily digests and Telegram guide research.
The writer returns only the final structured draft; no separate model pass or
public audit report is added. Normal independent factual verification still runs
on the rendered text after editing. Only unambiguous internal report tokens are
new hard failures; contextual advice is not a blanket regex ban.

Guide research uses its own genre policy, not the daily-news length/project rules.
Its format follows @delabsru posts 3207/3205/3203: short invitation, project
explanation, numbered actions in the first-person plural and concise details.
`steps[].linkText` is an optional exact substring for a guarded inline link;
`hashtags` holds up to six unique Unicode tags without `#`. Repeated destinations
are linked once. Unknown reward/funding/time/deadline fields stay omitted rather
than becoming zero, N/A or a guarantee. Transaction, signature, wallet and capital
requirements remain in the instructions and structured risk metadata.

Guide format version 2 renders this structure. The publisher explicitly retains
version 1 rendering for pending previews created before the upgrade; preview and
published caption must match. Unknown format versions fail closed. Telegram custom
emoji conversion and the canonical footer are unchanged. Weekly posts remain
Telegram-only and assemble verified content without another prose-rewrite pass.

Regression coverage: `humanizer-policy.test.ts`, `editorial-style.test.ts`,
`scheduled-channel-formats.test.ts` and `channel-publication-window.test.ts`.

Guide risk validation distinguishes performing a transaction from inspecting its
hash or preparing nonce data before a later transaction. Wallet signatures,
transaction submission and real-capital funding still require explicit metadata;
Russian forms of account funding are recognized consistently. The existing final
source/risk checks and fail-closed publication gates are unchanged.

An isolated format-repair attempt receives its previous full draft as untrusted
data (up to 6000 characters), together with the actual errors. Oversized drafts
are omitted rather than truncated into malformed JSON. This prevents a step-number
error without context from causing an unrelated new search. The normal research
budget remains two attempts, and no new publication slot or inference pass is added.

## Explicit verification genre

`Checkable.verificationProfile` defaults to `news`. The Telegram guide caller opts
into `guide` alongside `requireActivity` and `requireIndependentSources`. A guide
profile without either gate, or combined with a news event/freshness window, fails
closed. News checks retain the existing per-claim two-owner and fresh-event rules.

For guides, two opened independent owners corroborate the project and its actual
participation program/network. Promised monetary rewards and prize amounts still
need independent corroboration. Current operational steps, network parameters,
fees and eligibility are checked against the program's or service's authoritative
current conditions; another publication need not repeat every button. Author safety
advice is not falsely treated as an attributed news claim. Contradictions, unsupported
actions and missing material restrictions still block publication.

Guide novelty compares actual programs/instructions rather than requiring a news
launch. A prior news article does not itself constitute a prior guide. Untyped
history cannot be guessed to be news or discarded: if novelty depends on that guess,
it must fail. Optional prior-publication kind/URL metadata preserves evidence from
the actual catalog. Guide novelty uses separate `guide_novel` / `guide_novelty_evidence_url` fields;
news retains `event_novel` / `novelty_evidence_url`. There is no fallback between
them. The exact opened-owner, official-author, activity and novelty URL bindings
remain mandatory. The model still must return all required booleans;
no success is inferred from silence. Regression: `guide-verification-profile.test.ts`.


## Concise guides and bounded preparation recovery

The guide writer aims for roughly 1000–1400 visible characters including the
footer, with three to five complete steps. Existing guides are shortened lightly
(about 10–15%), rather than reduced to teasers. A condition is stated once where
it helps the reader: test-asset value in costs, point properties in rewards.
Wallet connections, signatures, transactions and real-capital risks remain explicit.
These are writing targets; the existing renderer/schema limits and version-1
pending compatibility and the preview/publication cover label are unchanged.

News writing preserves the source's date precision and avoids unsupported negative
claims inferred from silence. Optional single-source numbers are omitted instead
of expanded into claims that cannot pass the unchanged news verifier. Writing
length targets have margin above the existing minimum; factual gates are not relaxed.

Preparation timers have one bounded recovery run before the unchanged Moscow
publication times: digest 08:00/09:00 → 10:00, guide 15:00/16:00 → 17:00,
Sunday roundup 19:30/19:45 → 20:00. They invoke the same service and existing
shared locks, not parallel workers. Ready pending work is reused and delivered
slots are not regenerated. Guide reuse requires the exact format, target channel
and complete publication window; another pending slot remains protected. Recovery
can retry a failed preparation, but cannot guarantee enough verifiable material
or bypass expiry, duplicates or factual checks. Weekly content remains Telegram-only.

Regression: `publication-recovery.test.ts` invokes the actual guide CLI with a
fixed clock, no model credentials and a fixture pending file; it verifies a ready
slot performs no research/write and another slot is not overwritten. Window,
receipt, concurrency and scheduled-format tests cover the existing publication gates.


## Verified story selection identity

Daily edition review returns an exact verified `title`, not a mutable array index.
Each title resolves to exactly one candidate; duplicate or unknown titles fail closed.
The project label must occur literally as a bounded name in that candidate's title
or lead. Label matching is an integrity guard, not proof of canonical ownership;
the independent source verification and distinct-project gate still apply.
Selection only orders existing checked text and never replaces its factual claims.

One malformed or mismatched selection can receive one bounded format-only repair
for the whole edition, against the same verified pool. There are still at most two
research batches. Authentication, quota and transport failures do not become retry
loops; invalid second selections stop publication. Oversized prior outputs are omitted
from feedback. Regression: `agent/tests/autonomous-digest.test.ts` reproduces the
Solana/Coinbase/Metaplanet position-label mismatch and checks punctuation, exact title
uniqueness, project boundaries, unchanged claims and the repair budget.


## Website links in autonomous digest policy2

New daily editions publish their full independently checked articles to the website
before sending a Telegram preview. The shared store contract is owned by
`../../delabs-newyear-2026/scripts/lib/channel-articles.mjs`; the agent copy must be
byte-identical to the installed website validator before writing. The model decoder
ignores supplied site IDs/receipts. Only the normal independent, fresh-event checker
can produce the bound `siteReview`; 3–4 projects, novelty and factual gates remain.

The agent atomically appends immutable records in the dedicated channel-publication
store while holding the existing daily draft/research locks. It cannot change the
root-owned reader or human journal. A paired root path/oneshot performs only the
normal index build, with no external provider fetches. Retries reuse stable content
IDs and the first publication time. Corruption does not become an empty archive.

Each Telegram item renders one «Подробнее →» URL on delabs.space. Primary source
links remain in the full article. There is no generic-section, external-source or
invented-page fallback. Readiness requires a200 HTML page, matching H1 and canonical
without redirects, with bounded response size and timeout. The edition-wide700-second
wait accounts for the shared index lock and is clamped to the original slot deadline.
The publisher checks pages again before its ambiguous-send marker. Failed readiness
therefore remains safely retryable, while a possibly delivered post is not repeated.

Policy1 previews remain readable unchanged but cannot publish autonomously under
policy2; unknown policy versions fail closed. Guide and weekly rendering, original
emoji/footer, independent checks and Moscow10/17/Sunday20 schedules are unchanged.
Unit tests cannot activate the live site writer. Paired activation/rollback is recorded
in private ops and requires new exact-commit authorization.


### Bounded guide preparation and typed history

Guide preparation retains publication kind and original URL in its novelty context;
recognized guide captions remain guides, unsupported message shapes stay unknown.
An exact earlier title, then related guides/unknown records, receive priority before
news within the twelve-row checker budget. This does not exempt known guides from
novelty checks or treat current availability as a new launch.

Two factual candidates and at most one edition-wide formatting repair have separate
budgets (maximum three writer calls and two independent verdicts). Formatting repair
cannot publish a guide without the normal activity/source/reward/novelty checks.
Writer/checker service failures stop rather than becoming content-repair prompts.
Bounded draft and verdict diagnostics remain in the private drafts directory,
`guide-attempts-YYYY-MM-DD.json`, capped at eight records. They never enter reader copy.
The shared `reader-copy.mjs` rejects objective drafting residue; ordinary uncertainty,
source attribution, quoted examples and URLs remain valid. Prompt advice also removes
redundant narration of the editorial process without dropping source links or facts.

## Weekly Telegram originals (policy2)

Weekly recap CTAs point to the exact original @delabsru message, independently of the test/main publication destination. The public catalog carries optional original `sourceUrl` and primary `project`, while `href` remains the site route. Items without a canonical Telegram message reference are omitted; there is no website fallback or generated message ID. Multiple projects from one real digest may share its message URL, but one project occupies at most one recap slot.

Before preparing a recap, the userbot resolves the public username and verifies its fixed source-channel ID, then reads the actual messages. Deleted/empty posts, mismatched projects and messages outside the Moscow week are excluded. API/Telegram failures stop preparation without replacing pending work. Existing Sunday19:30/19:45 preparation,20:00 delivery, expiry, locks, target switch and receipts are unchanged. Weekly policy2 validates its3–6 Telegram CTAs before publication; legacy policy1 remains readable.

The formatter uses short project blocks without the generic reminder. Custom `⏺️`/`⏺` source markers share the original animated document ID, and the same emoji builder runs for preview and final publication. Existing source CTA/footer entities are retained, including the original static custom footer emoji; preserving animated markers is not a claim that every source emoji is animated. These changes do not switch daily digest article links or create weekly articles on the site.

## Actionable daily source and format recovery

Independence failures retain their exact admission predicate. Private factual
feedback identifies missing official-author or cross-checked-claims flags,
insufficient normalized owners, unread or mismatched source URLs and malformed
source records. At most four record-level details plus four aggregate reasons
are emitted. A false/missing/string boolean is never promoted to success; an
invalid extra record still rejects even when two other valid owners exist.

The checker copies exact input source URLs into its evidence records after
reading any redirect destination and explains false flags with a concrete claim
or missing authorship chain. The news writer starts from facts corroborated by
both independent owners, omits optional unsupported details and retains material
participation restrictions. Format feedback carries measured title/summary/body
lengths and paragraph count, including visible lengths without Markdown. None of
these diagnostics enters reader copy. Existing event/freshness/novelty checks,
the bounded correction stages below, two-batch ceiling and three-to-four-project
publication contract are unchanged. Regression: `daily-source-recovery.test.ts`.

Daily editorial service opts into the live-catalog-verified Codex subscription
model `gpt-5.6-sol` with `CODEX_EDITORIAL_EFFORT=high`, through its scoped service
drop-in. The adapter verifies the requested effort against that selected model's
bundled capabilities; unsupported settings stop with a sanitized model failure.
No explicit effort preserves the existing model default for other services.
The CLI keeps the same source-only tools, read-only sandbox, version pin, auth
path and bounded timeout. Writer and checker still use separate contexts and
all existing factual and format gates. This is a quality configuration, not a
promise that every news day has enough eligible stories. Regression:
`editorial-model-quality.test.ts` exercises the actual CLI argument boundary.

A surplus-URL-only checker response has its own recovery lane. When the initial
verdict asserts official authorship and complete corroboration, already binds two
opened independent owners including the first item, and its sole blocking issue
is extra `independent_sources` URLs outside the article's items, `factCheck` can
request one fresh full verdict for the unchanged article. It does not discard the
extra records and accept the old verdict. The checker must reassess all claims
using the listed items; if extra sources were essential, corroboration must fail.
The second response goes through every normal gate and cannot trigger another
retry. Conflicting owners or malformed records for item-bound URLs, missing evidence, actual unsupported claims, false
approval flags and provider errors do not enter this lane. Prior checker JSON is
untrusted and omitted above16,000characters. Surplus non-item record metadata is not admitted as evidence; it can only trigger this fresh check. The writer's one content repair and
the two-batch ceiling stay unchanged. Regression:
`editorial-source-table-repair.test.ts`.


## Positive fact-bound daily repair

A rejected news draft is no longer the factual input to its repair writer. The
initial independent checker may return a separate positive set of3–12 facts for
the same event. Each fact requires at least two opened, item-bound independent
owners, with official primary authorship, a confirmed in-window event date and
explicit coverage of material conditions. A rejected original stays rejected.
No positive set means no free-form rewrite; guide verification does not use this
news repair contract.

`daily-repair-evidence.ts` assigns fact IDs and binds the set to the original
article, ordered sources, date window, verification profile and prior-publication
context. Only approved facts, their IDs and code-selected sources/date reach the
repair writer. The response has exact keys and may neither replace provenance
nor introduce source URLs or numeric tokens absent from its selected facts.
Unknown IDs, duplicate IDs and missing mandatory IDs stop the rewrite. The code
adds date and sources before the ordinary independent final factual, format,
freshness and duplicate checks; a final factual rejection cannot request another
content repair.

These are structural guarantees, not semantic proof: declaring a mandatory ID
alone does not demonstrate that its condition survived in the prose, and numeric
membership does not establish a number's subject, unit or meaning. The final
checker must still read and assess the complete rendered article. The controller
also passes the required fact texts as an explicitly untrusted coverage checklist
to that final check. It requires re-reading sources and checking modality, scope
and omitted conditions; the earlier fact set is never source authority. The writer's
private positive set is never published as text, nor does it relax source gates.
There remains one batched factual rewrite and at most two research batches for a3–4
project digest. Format-invalid candidates with otherwise valid security/date
inputs now receive an initial factual check so they can earn a safe fact set;
this intentionally increases work on that path. Regression coverage lives in
`daily-repair-evidence.test.ts`, including unsupported protocol-version leakage,
subject/date/source binding, mandatory-ID rejection and independent final checks.


Daily format validation now returns field-addressed diagnostics from the same
`dailyCopyIssues` used by normal admission. After a structurally valid bound
rewrite, format-invalid fields receive at most one separate batched correction.
The model may return only the named title/summary/body fields for the matching
repair key; it cannot change valid fields, sources, date or selected fact IDs.
The complete patched article is revalidated against the original sealed fact
set and all normal format/style/source/freshness/novelty gates, then independently
fact-checked. A factual rejection cannot trigger this format lane. Invalid or
still-malformed patches stop; there is no recursive retry. Other candidate stories
remain intact. This adds at most one writer call per research batch (maximum
three including initial research and factual rewrite); the two-batch ceiling
and minimum three distinct projects remain unchanged. Format-invalid intermediate
copy does not consume an unnecessary final source check before being repaired.


## Durable verified news candidates and atomic support

The daily preparation keeps up to12unpublished verified candidates in a private,
versioned derived cache next to the pending file. The existing main draft lock
and shared research lock serialize normal writers. Entries have a bound copy
hash and prior verification timestamp; they are not delivery receipts. Only
controller-approved articles enter through the successful verification callback,
immediately rather than after the entire edition succeeds. An incomplete edition
or later Codex outage therefore retains earlier checked work. No partial set is
written as pending/delivered.

Every next preparation removes expired/published/changed-policy copies and
independently rechecks the remaining articles against current source/history/date
gates before seeding the normal selection pool. A material factual failure removes
the copy; a zero-observation outage does not authorize use and preserves it for a
later recheck. Corrupt derived JSON is quarantined, writes are file-synced and
atomically renamed, and only whitelisted article/receipt fields are serialized.
The current/yesterday UTC event window and48hour cache-age bound are separate
from the shorter website-publication receipt window. The newest checked copy of
one primary source event replaces earlier copies. Fully rechecked3–4project
seeds can go directly to the existing editorial selection; otherwise the same
maximum two research batches fill the pool. Each normal research call requests two candidates, so its independent search and
authoring can finish inside the unchanged per-call runtime budget. The maximum
two research batches therefore collect up to four requested candidates; final
selection starts only at three verified stories. A partial batch persists its
accepted articles for the next preparation. Standalone legacy research defaults
to four; the normal daily controller explicitly chooses two. No timeout or final
3–4project/novelty requirement is relaxed.

A daily repair fact now carries one literal30–600character supporting quote per
item URL, drawn from the bounded observations actually fetched by the controller.
Code verifies quote membership after NFKC/whitespace normalization and binds each
observation's content hash and retrieval time. Default page observations remain
two; opted-in daily fact collection/audit can fetch at most four through the same
restricted transport and preserve the original item URL identity. Browser-only
reads without a supplied observation cannot fabricate a quote.

Facts must be atomic, keeping each material modifier, modality and loss condition
explicit. Literal quote membership is not proof of semantic support. A separate
independent check of the complete positive fact set therefore runs before the
repair writer. If either source fails to support a condition, or coverage omits
an irreversible-loss restriction, the story is rejected before authoring; a soft
warning cannot substitute for the consequence. The audit must return a complete
fact×source matrix bound to the exact fact IDs, bundle key and source snapshots.
A global true verdict or an empty complaint list cannot replace missing cells.
Changed source ownership or an unavailable original quote blocks admission.

One audit may propose removing exact optional-detail fragments from a partially
supported fact. Code permits only literal deletion of those fragments and whitespace normalization,
never new words, numbers, URLs, source identities or dates. Required non-event
conditions cannot be shortened. A missing event core or material condition cannot
be relabeled optional to pass. The narrowed bundle receives new IDs/seal and a
parent key bound to the original subject; one fresh independent matrix check must
pass before writing. That check receives the original facts to inspect lost
conditions and cannot propose a third revision. These judgments remain model
assessments, not a mathematical guarantee of semantic entailment.

The full final rendered-copy check still runs; its refusal cannot trigger another
writer attempt. The ordinary pre-authoring audit may add one narrowed-set recheck;
source-table rechecks remain separately bounded. No source requirement or
publication count is waived, and no existing failed proof file is manually seeded
into the production cache.

## Source-first daily preparation

Normal daily preparation uses `daily-source-first.ts`; the old article-first
`researchArticles` export remains for compatibility and isolated legacy tests.
Discovery returns at most two short event/source proposals, never full prose.
The existing two-batch and final three-to-four-project boundaries remain.

The controller captures bounded source records through the existing restricted
transport. Platform records take precedence over a duplicate page representation.
A runtime-branded, immutable `SourceCapture` keeps the original primary URL,
retrieval time, complete supplied records and bounded overlapping passages.
The collector selects passage IDs instead of retyping quotations or supplying
new source URLs/hashes. Code resolves them to literal text and source identities;
unknown, duplicate or wrong-source references fail closed. JSON cannot restore
capture trust. This does not establish authorship or semantic entailment by itself.

Before the first article, an independent model context checks every fact/source
cell and essential condition. It examines the same controller-captured snapshot,
with the original primary/subset binding and a twenty-minute maximum age. This
is independent reasoning on one actual capture, not a claim that two separate
network reads produced identical bytes. No changed snapshot is silently rebound.
The existing one exact optional-fragment narrowing and fresh independent audit
remain bounded. A partial set cannot reach the first writer.

The writer receives only admitted fact IDs/text, uses the shared copy policy
without discovery commands, and has one field-only formatting correction. A final
full rendered-article check retrieves current sources WITHOUT the capture; a
factual failure cannot trigger another writer. Only that successful final check
can create the site-review receipt and immediately persist the verified article.
Source captures/diagnostics stay private and are never article fields or delivery
receipts. Failed collections expose reason codes and actual bounded observations
for diagnosis; insufficient sources do not become an empty successful result.

Current extraction bounds remain; JS-only, unavailable or insufficient primary
text can still be refused. There is no unrestricted browser fallback, project
exception or policy exemption for dynamic pages. Source availability and actual
three-to-four-project production still require real acceptance evidence.

A complete collector response with invalid passage references or source-table URL
binding may receive one full collection recheck on the same captured records.
The response must reassess the complete fact set and original source identities;
it cannot repair only a table, invent a reference or inherit old approval flags.
A second invalid result stops. This shares the one-verdict-correction boundary:
there is no subsequent source-table retry, no semantic waiver and no author
retry after final factual rejection. Coverage-incomplete collections are not
upgraded by this structural correction.

Collected sources also receive controller-owned, capture-scoped source IDs. Owner,
event and novelty rows resolve these IDs to the exact original observed URL before
verdict validation; canonical redirects do not grant an alias or new authority.
Unknown IDs, copied captures and conflicting ID/URL pairs fail closed. Only actual
records in the bound subset receive IDs, so unavailable primary text cannot be
manufactured. Source identity remains separate from authorship and independence.

The first fact collector has its own research role, rather than the legacy
already-written-article checker role. Discovery wording is an untrusted hint: a
narrower supported angle of the same event may exclude an unconfirmed optional
modifier. Essential access/payment/reward conditions and risks remain mandatory.

## Typed source assessments and reader usefulness

Source-first collection and its captured positive audit use constrained JSON
output via the pinned Codex CLI's `--output-schema`. The ephemeral schema contains
only controller-created source/passage/fact choices. Runtime validation checks it
again: schema compliance is not evidence of authorship, independence or entailment.
Every actually captured source receives an explicit assessment, including the
original official source. `other` rows cannot contribute confirmations. Unknown,
duplicate or missing assessments and mixed legacy URL/hash fields fail closed.
The model references audit cells by source ID; code supplies the corresponding
bound URL/hash before the unchanged seal, snapshot, owner and full-matrix checks.
Final article checks still retrieve current sources without reusing the capture.

The independent pre-author audit also groups all admitted claims by reader value.
One event and at least two distinct useful details are required; paraphrases share
a group and generic background does not count as a detail. Release, availability
and membership in a product series cannot masquerade as three substantive claims.
If the captured material is too thin, another source proposal is needed. It cannot
be padded or expanded with invented implications.

Daily full-copy minimum now reuses the site's canonical `BODY_MIN` (350) while
retaining the 1,200 maximum, two-to-three paragraphs, title/lead bounds and all
factual conditions. The shared writer system policy uses that same floor. Length
is a bound, not a writing target. Reader-copy checks reject verification narration
and full-sentence repetition within a field; normal headline/lead/body overlap and
attribution of a concrete fact remain valid. The final fresh checker also returns
a field-bound semantic copy review. Its quotation must be an exact substring of
the same raw field or its canonical visible Markdown projection; wrong-field and
changed-word quotations fail. This does not change literal factual source quotes.
This is editorial assessment, not an authorship
detector or a promise to detect every generated-text pattern.

There is one shared field-only correction for initial formatting/deterministic
copy errors or a valid copy-only refusal after facts passed. Any factual refusal
stops the article; malformed review metadata cannot trigger an author rewrite.
Changed copy must pass the complete current-source and reader checks again, with
no second correction. Only a successful final result can be cached or published.
Cached articles receive the same fresh reader check before selection; an invalid
review protocol preserves a private candidate for a later check without approving
it, while a valid negative reader review removes it from the usable pool.

A structurally valid negative pre-author audit may return controller-only
recollection eligibility when the original event still has two fully supporting
owners including the official source. This is permission to research again, never
fact or copy approval. Owner, hash, observation, schema, unofficial-source, date,
unknown/contradicted event, novelty and media failures cannot open this path.
One full fact recompilation uses the same original unexpired capture, its original
catalogue and the concrete independent objections. It neither re-fetches nor renews
observations. Its remaining lifetime must cover two normal request timeouts plus
one minute; the normal request timeout itself is unchanged.

This shares the source-recovery budget with collection binding correction and
literal fact refinement. A revised collection cannot perform another internal
binding correction, and its independent audit cannot request more refinement.
Before the first writer, the complete new matrix and usefulness assessment must
pass, as must an explicit mapping of every rejected parent claim to known revised
facts. Required non-event conditions cannot be replaced by the event. An independent
assessment must confirm that corrected wording preserves the actual material
conditions; the old rejected phrasing is context, not truth. Missing mapping,
dropped conditions, another refusal or a service error stops the candidate. A
factual failure after prose remains terminal and cannot start another author.


## Verified owner references and bounded source-pool capacity

Captured independent audits use controller-created owner-reference IDs rather
than retyping an organization name as an identity key. Each capture-scoped entry
contains the previously claimed owner and its source IDs; these remain assertions
to independently verify. Audit rows explicitly return owner_verified and an
ownership reason. Display-name differences cannot change the binding, but missing,
false, unknown or foreign identity references cannot count as confirmation. A
shared owner is still one owner. The unchanged positive matrix compares the
resolved owner with the original sealed evidence and validates every quote/hash.
Source identity, publisher display, owner identity and factual entailment remain
separate. No fuzzy corporate-name matching or source-specific alias is used.

Source discovery now proposes up to four candidates per search batch, with the
same two-batch outer bound. Each candidate completes capture, fact audit, writing,
fresh full reader/factual verification and atomic candidate preservation before
the next candidate begins. A batch stops after three ready articles; an unavailable
spare candidate cannot waste another request after that goal. The final selector
still requires three-to-four different projects. Captured observations are not
aged behind other candidates, and a later collector/provider failure cannot lose
an earlier fully checked article. No failed check becomes approval.

Per-fact supporting sources may differ: select only two-to-four genuinely complete
supports for that fact; an incomplete third source is not required merely because
it was read. A reported announcement must retain its attribution and cannot become
an independently tested outcome. All original material-condition, ownership,
freshness and source-matrix gates still apply.

The request timeout, capture lifetime, shared lock and service hard budget are
unchanged. The larger bounded pool is not a guarantee of completing before a
budget limit or finding enough fresh substantive news. Actual run duration and
model calls must be measured, and incomplete editions remain unpublished.


When a supplied page identifies a publishing subsidiary but not its claimed
controlling owner, the captured independent auditor must use its allowed public
web lookup to check the official corporate chain. It must not infer ownership
from memory or reject solely because a subsidiary footer does not name its
parent. Its ownership reason identifies the actual official page and relationship;
if this cannot be established, verification remains false. These additional reads
are for authorship/ownership only: they cannot enter the event source IDs,
passages, fact matrix, freshness evidence or article facts. No event-source or
factual approval is inherited from verifying a publisher's corporate owner.

### Partial event attribution before prose

A complete negative pre-author matrix can spend the existing single recompilation
slot when its official event cell is full, an independently owned event cell is
partial with exact non-material unsupported fragments, every non-event cell is
full, and material completeness is true. Unsupported/contradicted/unknown event
cells, whole-event fragments, missing/changed ownership or observations do not
qualify. This only authorizes research: the rejected event never reaches a writer.
The same immutable capture and date are retained. The complete new fact set needs
two full owners per claim, a full official event anchor, usefulness, and explicit
independent `event_identity_preserved` plus every original condition mapping. A
second refusal stops the candidate; no additional correction or final factual
prose retry is introduced. This fixes unsupported internal-team specificity without
a company-specific rewrite or weakening the published-claim acceptance policy.

### Authorship-page observations and the first author contract

Daily discovery may provide up to four untrusted `{sourceUrl,url}` authorship-page
hints bound to its actual story URLs. The controller reads at most four unique
public HTTPS pages through the existing guarded transport. In this mode only200
responses contribute evidence, and external DOM anchors are prioritised over
navigation within the same32-link limit. Scripts, hidden templates and data-href
attributes do not create observed links. No JavaScript runs.

These observations occupy a separate immutable `authorityRecords` namespace in
the short-lived source capture. They do not enter story records, passages, source
IDs, event dates or independent-source counts. The source observation timestamp is
fixed before the additional reads so they cannot renew the story lifetime. Raw
requested URLs are private hints retained in the unpublished candidate cache,
validated again and freshly read by the final checker. They are never ownership
approval and are excluded from published site records and channel copy.

The first author response uses a closed per-bundle schema with exact repair-key
and known fact-ID enums. Canonical evidence validation happens before schema use;
the schema cannot replace duplicate/required-ID, source, numeric or semantic
checks. Both the first author and field-only correction disable hosted web search
and reject a web-search event. The independent factual reviewer retains research
capability and must still approve the final current copy.

The initial discovery response also uses a closed bounded schema matching the
local parser, including the200-character source-label limit. Labels are
transport metadata, not article copy or factual approval. Local URL/source
association/date and all later factual checks remain authoritative.

Editorial research requests use an isolated process group for the CLI launcher and
its native child. The existing four-minute request timeout, invalid event, or
output limit terminates that request's entire group and rejects promptly without
waiting for a descendant to close inherited pipes. The shared inference runtime
and provider/model/time budgets remain unchanged. Descendant-process regression
checks cover a launcher that exits while its child retains stdout/stderr.

## Guide validation and constrained format correction

The current-guide parser aggregates bounded schema, inferred action metadata, reader disclosures and caption-size issues before its single formatting retry. Schema-only validation remains available for legacy version1 pending text. Unsafe shapes and URLs are never rendered to collect cosmetic errors. Step analysis is shared by metadata and disclosure checks; it recognizes named wallets and message/payment signatures without converting browser/service actions into manual wallet steps. Capital is evaluated per clause: explicit test-faucet funds are distinguished from real deposits, fees and mainnet-balance eligibility. This heuristic never approves facts or fees.

A format retry receives exact editable field paths. All unaffected values, including project, sources, reward confidence, costs and deadlines, remain fixed. A text-disclosure/length issue permits the implicated prose and dependent risk/link-label metadata to be corrected; metadata-only errors do not permit rewriting the action. Every accepted correction still passes the full independent current-guide/activity/reward/novelty check. A previous factual refusal is retained privately as rejected context through formatting errors, never treated as a fact to preserve. Provider/journal failures still stop; bounds remain two factual candidates and one format retry. No pending guide or delivery receipt is created by a failed validation.

Current guide caption policy5 keeps five short core Details lines: cost, time, reward type, reward confidence and reward receipt date. Unknown core values get neutral explicit labels, never an invented zero, duration or announcement claim. Funding and investors remain optional. Each value has a short single-line bound; material eligibility, payment and risk conditions belong in the intro or steps and still require full factual approval. Version4 pending captions retain their previous variable-length Details; versions1–3 also retain their exact prior rendering. Italic spoiler hashtags are preserved from policy4. The current policy labels its primary reference “Официальный источник”, which covers a project instruction as well as an announcement. Version2 pending captions retain their original “Анонс проекта” text, version1 retains its legacy format, and unknown versions remain blocked. Preparation creates only the current version; source/novelty checks remain mandatory.


## Reader language and weekly reference structure

The shared writer policy translates generic terms into understandable Russian while preserving project names, tickers and exact interface labels. Unfamiliar controls receive a short Russian explanation. This is editorial clarity, not a test of machine authorship. Confirmed guide reward details describe the actual reward (for example test activity vouchers), independently of any unannounced token. Funding and deadlines require source support. New guide preparation requires an explicit approximate active-duration range (≈5–10 мин or ≈1–2 ч), estimated from verified novice setup and first-action steps rather than copied as a universal duration. Material faucet/network/queue waiting must be disclosed separately in the action; recurring effort is not initial setup. The guide reviewer checks plausibility and waiting conditions without requiring sources to repeat an explicitly editorial estimate. This exception never applies to costs, rewards, campaign deadlines or receipt dates. Legacy pending captions are unchanged; missing/invalid new duration uses the existing bounded format repair and still receives full source QA.

Weekly policy3 uses the canonical “Подборка активностей за неделю” structure with the original channel introduction, 3–6 distinct source-supported participation programs, direct links to original @delabsru messages, and the morning-digest reminder before the footer. The shared formatter is used by native and reference paths. Independent review must still confirm each action and material condition against its own evidence; a news label alone does not establish an activity.

The pending draft stores its explicit seven-day report interval. Preview and final cover use the same validated interval and heading even if approval occurs after midnight. Unknown versions fail closed. Version2 retains exact admitted stored text with its original Telegram-CTA, marker-count and size gates; version1 keeps legacy footer handling. The optional weekly emoji profile changes only the closing emoji document to the channel reference; other post types keep their existing map. The original source has a plain puzzle header and animated calendar/down-arrow/project/chat markers; static documents are not described as animated.


Guide `rewardDate` describes receipt of the named reward and is distinct from participation `deadline`; the latter is rendered separately. Both reach the final source-check caption. A formatting retry protects rewardDate unless its exact field is implicated. A voucher receipt after eligible settlement is not a promised future token payout. Zero dollars requires evidence that the actual route uses no real-money deposit or fees; a testnet label alone is insufficient. Unsupported minutes and funding figures must not be manufactured to fill the layout. Optional details also pass current reader-copy checks; legacy pending validation remains unchanged.
