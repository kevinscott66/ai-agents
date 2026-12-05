# Telegram publishing

## Weekly editorial pass — 4 December 2026

After the live catalog and exact original @delabsru messages pass the existing
week/project/source gate, `weekly-editorial.ts` gives at most24 accepted items to
the existing inference-only Codex adapter. The copy role chooses3–6 distinct
projects, orders them for the audience and writes a
short factual headline and35–240 character summaries. The full accepted article
lead remains evidence; a generic first sentence is not the only input.

The model returns numeric input indices and plain copy. Code owns project labels,
URLs, week dates, footer and custom emoji. Schema, copy residue, numbers, duplicate
projects, format and caption limits are checked before a separate QA-role call
checks every claim against the accepted article evidence and original messages.
The review receives only selected entries, each bound to its exact catalog index,
original source URL/message ID, accepted facts and original message. Unselected
posts, including another campaign of the same project, cannot supply evidence for
a different CTA.
The writer receives accepted article facts, not raw Telegram text. Historical
originals are supplied only to the reviewer to check event/campaign relevance of
the bound CTA. A detail absent from an abbreviated original is not a factual
contradiction; unverified claims in that original cannot replace accepted facts.
The verdict checks the proposed headline/summary, not every unused evidence field.
Only an explicit supported verdict with no findings admits the rewrite. One
repair may use the complete rejected draft; persistent failure produces no queue
entry or unreviewed fallback. Both calls have no tools through the existing
Codex inference adapter; no new API keys, browsing, provider fallback or permissions.
The weekly service previously needed no inference configuration. Install
the root `deploy/systemd/delabs-weekly-draft.service.d/90-codex-inference.conf`
as its matching service drop-in alongside the writer:
it references the same existing binary/auth directories as daily/site editorial
services, without copying credentials or changing ownership/access. The existing
auth directory and research-lock file are explicit writable sandbox paths, and
the weekly process joins the same model lock with a60-second wait. The base unit's
20-minute timeout and other protections remain.

The same accepted headline supplies caption and branded cover. Source clients are
closed before model work. Existing Sunday timing, target, pending lock, delivery
receipts, preview/final emoji builder and Telegram-only weekly policy remain.
Legacy weekly format2 and already queued text remain readable. A manually edited
test example is not a delivery receipt for the scheduled Sunday slot.

News/guide balance is an editorial preference, not a blocking quota. The source
contract requires3–6 distinct projects with verified original links; it allows
five news and one guide, all news, or another valid mix. The earlier reference
formatter also filled remaining slots from either category. A category count
must not reject an otherwise valid roundup before its independent factual review.

The daily channel publisher is separate from the site editor. It uses the existing
pinned Codex subscription adapter in `lib/codex-editorial.ts`; no Claude runtime or
additional provider key is needed. Site ingestion is not implied by a Telegram post.

## Research and verification

`tools/daily-draft.ts` reads `/api/catalog`, recent proposed titles, and the last
50 channel messages (48-hour window). Read/schema/permission failures stop drafting;
publication history must not silently become empty. The one-shot Telegram reader
uses `destroy()` so no update/ping loop survives the read.

Each candidate needs a real ISO publication day and an independently supported
current/yesterday UTC event or new announcement. A future scheduled event is valid
only when the new official announcement is within that window. Missing/stale dates
are rejected, not replaced with today. The checker receives the final cleaned text
in a separate model context, requires two independently owned opened sources, and blocks
unsupported event claims, figures, attribution and speculative filler. Source HTTP
text reads reuse the public-address, DNS-pinned, bounded redirect/size/timeout guard.
Source images retain the existing fixed HTTPS pbs.twimg.com allowlist, forbidden
redirects, eight-second deadline, streamed size limits and signature checks.

The current autonomous edition policy is `lib/autonomous-digest.ts`: exactly3–4
independently verified, distinct projects. Each research batch permits four candidates
and one global correction under the unchanged factual/form/date gates. At most one
replacement batch is allowed; infrastructure errors abort instead of requesting more
topics. A separate editorial selection orders existing verified copy by actual
newsworthiness and assigns canonical project identities without rewriting claims.
Fewer than three passing projects means no edition, not filler or an incomplete post.

## Delivery and duplicate protection

A valid edition renders a banner and sends a preview and full review to Saved
Messages before committing a channel-bound pending draft. Preview and final post
include escaped primary-source links. The shared footer uses current site sections,
the public DeLabs channel, and the established community chat; obsolete Notion links
are removed. Telegram formatting and custom emoji rules remain. The owner-selected visual reference is channel post83 and preceding posts78–82: clean branded cover, full first-story headline, plain date, short introduction and emoji-led stories without numbering.

`approve-poll.ts` runs after drafting and from its fallback timer. An atomic publisher
lock is acquired before either process reads pending state. Stale recovery uses
an exclusive recovery directory and re-reads ownership under it; an interrupted
recovery fails closed and requires operator inspection of the recovery directory. The pending channel must
match configuration. The existing send-start marker prevents resending an ambiguous
Telegram send; such failures need human inspection. Published/proposed/channel
history additionally prevents repeated topics in later editions.

With explicitly configured `DELABS_AUTO_PUBLISH=1`, the existing automatic policy
publishes without approval and respects a readable explicit owner veto. Without
that flag it waits for the established owner reaction/reply. Do not enable automatic
mode or change channel identity implicitly.

## Rendering boundary

`lib/daily-draft-format.ts` owns the existing daily article types, day title,
legacy preview/caption, full owner review and UTF-16 message chunking. It reuses
`delabs-text.ts` and `text-cut.ts` without importing Telegram, research, persistence
or another tool. Date display retains the existing `ruDate` clock/time-zone rules.
`tools/daily-draft.ts` re-exports its prior formatting API/types and keeps research,
strict daily validation, pending locks and delivery orchestration. Its editorial
validators import the pure `site-editorial-state.ts` rather than the editor tool.

Strict channel captions and complete-story fitting remain in
`channel-daily-spec.ts`; moving legacy formatting does not alter strict TZ limits,
footers, source links or approval/delivery policy. The new format helper must be
included when the daily tool is installed. Existing site editor modules are not
changed by this daily presentation refactor.

`daily-research-content.ts` decodes both the initial model response and the single
allowed repair. It owns the existing four-article/four-source selection, derived
source counts and normalization; missing dates remain empty for the later freshness
gate to reject. It does not perform network or factual verification. The tool keeps
its `articlesFromResearch` export for callers. The shared `model-json.ts` reader is
also used by the site editor through its existing `extractJson` export: malformed
first objects fail rather than scanning ahead for another answer. Both new helpers
must be installed before the updated tool modules. The initial daily prompt and
event-window verifier use the same captured UTC clock, including across midnight.

## Operations

All formats remain opt-in. The owner selected the following Moscow slots:

| Format | Preparation | Earliest delivery | Publication window |
| --- | --- | --- | --- |
| Daily digest,3–4 projects | Daily08:00 | Daily10:00 | 10:00–12:00 |
| Current activity guide,1 project | Daily15:00 | Daily17:00 | 17:00–19:00 |
| Weekly roundup | Sunday19:30 | Sunday20:00 | Sunday20:00–22:00 |

`delabs-scheduled-publish.timer` triggers the existing publisher at each due time;
the30minute polling timer remains a fallback. Preparing a draft never bypasses its
`publishNotBefore`/`publishUntil`. Slots use Europe/Moscow across year/day boundaries.
No Monday weekly catch-up is sent. A late draft is archived with a private diagnostic,
not published at another format's slot. Exact punctuality depends on verified content,
the model queue and Telegram availability; an incomplete/unverified post is not sent.

The daily service is bounded to9000seconds; the guide to5400seconds. The shared
pending lock lasts180minutes. Both use the existing Codex subscription and shared
editorial flock (maximum30minute wait), not GitHub or another inference provider.
Strict filesystem permissions allow only drafts, the model lock and existing Codex
auth refresh. Weekly is deterministic from the real `/api/catalog`, including guides
and news in the current Moscow week, with real canonical article links. It follows
@delabsru posts3201/3186; single-project guides follow3207/3205/3203. Guide verification
checks current availability, sourced costs/rewards/deadlines, and relevant prior
publications selected from the full history before applying the checker budget.

If the guide's sources do not describe a reward, represent it as `reward:null`
with `rewardConfidence:"unknown"`; the renderer omits that metadata block. This
does not assert that a reward/airdrop does not exist. Confirmed/potential rewards
still require actual sourced text. All published copy, including the remaining
steps and conditions, passes the same independent factual gates. Format feedback
returns all field/step issues together within the existing bounded repair budget.

`DELABS_PUBLISH_TARGET=test` selects «Нет, это фича» (-1004471352065). This is the
currently authorized autonomous destination for ALL formats. `main` selects @delabsru
(-1001962184621) only after a new owner decision and real post rights are granted;
currently the userbot has no posting rights there. Conflicting legacy channel IDs
fail closed. Pending target binding, channel identity and actual posting permission
are checked before the send attempt. Switching target does not migrate a pending post.

Per-kind/per-channel/per-slot delivery receipts are written only after exact Telegram
readback. A repeat run skips the delivered slot before research. A send-start marker
and returned message ID retain an ambiguous send; it is never resent or overwritten
by TTL expiry. A slow render/network preparation must recheck the window immediately
before starting the actual send. Rollback preserves all drafts/receipts/history.

The website imports @delabsru, not the test channel. New weekly roundups are
Telegram-only even after a later authorized main switch. The site owns that import
policy in `src/data/publishing-policy.json` + `scripts/lib/telegram-publication-policy.mjs`;
its effective date preserves previously published weekly history. Do not copy the
policy into the agent or directly write weekly articles to the website.

The separate website health monitor observes enabled daily/guide/weekly jobs, with
26hour daily and8day weekly bounds, including the first-enable grace period. Recent
expired slots and ambiguous pending deliveries remain visible even after an empty
successful poll. Monitoring never enables timers or retries a Telegram send/model.
Before activation: exact-commit approval, fresh scoped module/unit/config backup,
unit verification, rights/target check, preview and same-message readback. Preserve
the previous files and enabled-state for rollback; never restore old content state.

## Verification

`tests/daily-codex-research.test.ts` covers catalog failure, UTF-16 channel headings,
client lifetime, independent final-text checking, freshness/year boundaries, private
URLs, rejected/partial editions, bounded revision, safe source links and concurrent
publication locking. Run the daily/approve-poll/formatting/editorial subsystem suite
with an isolated temporary memory database and site ingestion disabled in tests.

## Exact daily content specification

The owner reaffirmed strict compliance with the existing TZ on29October. The
source rules are `lib/tools-schema.ts` → `PUBLISH_TO_CHANNEL`, the established daily
research format, and subsequent owner corrections. The owner’s current3–4distinct-project requirement
supersedes the generic tool’s5–6example and earlier partial-edition exceptions. Historical Notion/invite destinations are replaced with current
working destinations; the canonical footer label/structure remains. No invented
personal experience, unsupported market forecast or forced quota filler is permitted.

`channel-daily-spec.ts` enforces70–130character titles,180–340character descriptions,
600–1200character complete articles in2–3paragraphs,1–2short bold accents inside each
description,2–4distinct safe sources, and the TZ's explicit banned filler phrases.
The independent checker must identify at least two actually opened source owners
supporting all material claims; related company sites and syndicated mirrors count
once. A URL cannot be attributed to conflicting owners. Ownership/evidence
assessment still depends on the model and is not a safety certification.

New drafts carry `channelSpecVersion=1`. Preview and publication share the same
caption with a brief introduction, complete descriptions, source links,
and canonical footer. Only complete story blocks may be removed to fit the verified
account limit, with an overall1900plain UTF-16character ceiling. No title, paragraph
or footer is truncated. The daily cover uses the existing clean `renderBannerPng` template (1920×1008),
with branded fonts, gradient, small logo, full first-story title, subtitle and date.
The illustrated pool remains available to other tools but is not the daily default.
This owner correction supersedes the earlier inferred illustrated-default rule.
The first title is not cut at90characters; the banner renderer fits it, and the
normal title validator still enforces70–130characters.

Strict publication makes exactly one photo send with no split/fallback messages.
It persists the returned message ID before readback, then verifies exact text,
photo, link/custom-emoji entities and bold coverage. Telegram may split one bold
entity where a link starts; identical coverage is valid. A send/readback ambiguity
retains the attempted draft and returned ID for inspection, never automatic resend.
Existing pending drafts and weekly formats remain readable through their legacy
branches. Current daily correction follows the [fact-bound stages](../../../docs/delabs-editorial.md#positive-fact-bound-daily-repair); guide and weekly budgets remain separate.

## Reference layout correction — 30 October 2026

The owner explicitly selected https://t.me/c/4471352065/83 and preceding posts
as the design reference. Use the full first headline on the cover and in the caption,
`🗓️ <date>` without «Выпуск от», «Коротко о главном — детали по ссылкам.»,
then separate emoji + bold headline / complete lead blocks; no numeric list or
generic «Привет!». Keep short factual bold accents, independently checked sources
and the current canonical footer. «Подробнее →» is reserved for an actual existing site article; otherwise use
«Первоисточник» and retain a second independent source. Do not restore dead Notion/invite destinations or
promise a website article that does not exist. Do not copy historical factual claims,
shorten a headline to fit, invent extra stories or remove current verification gates
to imitate a historical example. Current autonomous editions require3–4different projects; older single-story exceptions are superseded.

## Shared writing quality

Both writers use the common [editorial quality policy](editorial-style.md), adapted
from the owner-requested Wikipedia advice. The shared pure module must ship before
its state/validator/tool callers in a scoped rollout. Current source/freshness and
publication protection still applies.

## Bounded edition repair and event comparison — 8 November 2026

The current [daily correction contract](../../../docs/delabs-editorial.md#positive-fact-bound-daily-repair)
supersedes the earlier free-form rewrite of rejected copy. One factual rewrite
uses a positive source-bound set; a separate single field-only formatting pass
can repair malformed copy before full independent verification. Sources, date,
fact IDs and already valid fields cannot be changed by that format patch. Final
factual failures do not get another rewrite. The two-batch ceiling,3–4distinct
projects and all publication safeguards remain; there is no unbounded model loop,
send or fallback delivery.

The verifier receives bounded related publication history and must explicitly
confirm a new material event with an actually opened source from the final story.
A new paraphrase, URL or “tomorrow” reminder of an existing launch announcement is
not novelty. A real launch, postponement, new season or changed terms can qualify.
The site editor uses this same check, excluding the current ID and publications
later than the historical article. History-read errors fail before drafting.
`editorial-history.ts` selects comparison data; it never merges articles by name.
Human-reviewed duplicate mappings on the site preserve both old routes.

The second independent source remains part of the verification/review, but the
caption no longer uses the owner-rejected phrase «Второй источник»; its link is
labelled «Источник». This does not remove the independent-owner evidence gate.

The November rollout must also include `daily-research-content.ts` and
`model-json.ts`: production's daily tool still had the older inline parser when
these changes were prepared. Compare the actual installed modules against the
reviewed release manifest and back them up; do not assume Git parent equals the
installed daily tool. This rollout retains the new shared decoder and captured
UTC date used by both writer and verifier. Neither channel identity nor timer
activation changes as part of this code installation.


## Subscription transport and site backlog recovery

The shared Codex adapter treats JSONL `error` notifications as provisional: the
CLI may reconnect within the same bounded run. A final answer is returned only
with exit zero, one `turn.completed`, and a nonempty answer. `turn.failed`, tool
capability violations, incomplete/nonzero results, timeout and output caps still
fail closed. Private provider messages are classified (auth/quota/rate/model/
transport/provider); diagnostics expose only that category, never raw credentials.
No API-key fallback, model change or new tool capability is introduced.

Site-editorial stops a batch on infrastructure failure instead of charging the
same outage to every remaining source. Only the attempted row receives feedback
and a one-hour retry time. Existing six-hour infrastructure cooldowns are projected
to one hour only when stored failure feedback matches the exact current source
and retained human input. The saved receipt/retry files are not globally cleared.
Factual, source, format and duplicate rejections retain six hours and must pass
all normal checks before publication. Source or human edits invalidate old feedback.
The next existing timer resumes work; neither a timer exit zero nor a successful
model probe proves every pending story is publishable. New content reaches the
reader through the normal corpus refresh, not direct model writes to public files.


### Site novelty history during catch-up

`site-editorial-history.ts` combines the current public corpus with complete accepted
auto digests joined to current raw/public IDs. It applies `digestCopy` manual-field
precedence and remembers each new admission only after its atomic save. Candidate
edition date is not an upper bound on already published history: delayed old posts
are compared with newer publications too. Self-ID is excluded; different wording
selects comparison context, while the existing independent source-backed novelty
verdict decides admission. A shared project name alone never rejects a new season
or material update. Unknown/unbound/partial drafts do not become accepted history.
This does not install a new scheduler or clear prior failure/cooldown state.
