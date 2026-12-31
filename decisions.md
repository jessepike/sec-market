# Decision Log

Append-only ledger of owner and project decisions since 2026-08-15. Past entries are not edited;
a later entry supersedes an earlier one. (Link paths were updated on 2026-10-16 when documents moved
to `docs/archive/`; the words of each entry are unchanged.)

## Decisions in force (as of 2026-12-02)

Everything not listed here is history: superseded, completed, or about a phase that has ended.

| Area | Decisions | In short |
|---|---|---|
| Purpose | D-1, D-76, D-77, D-102, D-135 | Intent is the authority (v1.5 accepted 2026-11-04, D-135). Facts publish with no human approval step; no machine publishes a judgment. A standing supplier tracker is the product |
| What may be called verified | D-85, D-89, D-100 | Publishing needs 100% of required claims. The certified tier is the SEC filers. The page says "re-derived from SEC filings", not "independently verified" |
| Events | D-91 | Filed events are dated, uniform, rule-listed facts from SEC filings |
| Automation | D-104 through D-110 | Owner-approved daily collection, independently gated fact publication and controlled rollback through private GitHub Actions and the existing Vercel project. The first actual scheduled collection, publication and rollback/restoration passed October 23; sustained operation remains open. Legacy publication paths stay disabled |
| Deploy path | D-31, D-32, D-50, D-110, D-165 | Code advances from preview to main by itself once preview's checks pass; major changes wait for the owner's words (D-165); Vercel Git production paths are closed. Main's independent gate produces the exact static artifact, which stages without domains before acknowledged promotion. Commits use `jesse@keatingpike.com` |
| Attribution | D-90, D-97 | Method-page byline in the owner's legal name, Jesse Pike, with an interests statement |
| Records | D-68, D-93 | Published records change only through dated corrections. The weekly issue is retired; issue `2026-w36` stays as an archive |
| Distribution | D-92 | Email capture and a digest of certified changes, built as one workstream |
| Daily clock | D-127, D-128, D-143 | Vercel Cron in a separate project starts the daily collector; GitHub's schedule is a backup, and timer starts skip once the day has collected. An outside watchdog (GitHub App alerts) reports stale data, failed runs and expired model auth. The watchdog alerts on regressions only; known coverage gaps are listed, not alerted (D-143). API-key model fallback is deferred (SEC-075) |
| Model route | D-109, D-126 | The AI step runs Codex CLI in GitHub Actions under bounded daily page and call limits. A failed run cannot publish anything wrong, the outside watchdog alerts, and the CI auth secret serves one job |
| Spend on automation | D-129, D-149 | GitHub Actions budget $5/month, shared with the owner's other sites. Since the repository went public (D-149) its minutes are free; the owner's ceiling for the whole site is $10 a month |
| Backlog and coverage | D-130, D-131 | Documents older than 12 months are archived, not reviewed; a supplier-mention check runs before any model call. `/coverage/` lists all 74 suppliers with a tier derived from their data |
| Agent access | D-139 | Every fact is also published as JSON, CSV and Markdown with its period, sources and certified flag, plus `/llms.txt` and a `/data/` page. Data and pages are CC BY 4.0; AI training allowed |
| Retired code | D-133 | Codex Cloud, local-worker and Cloudflare runtimes and the legacy `promote.yml`/`certified-refresh.yml` workflows are removed; Git history keeps them |
| Pending correction | D-132 | Optiv's May 8 closing date stays; its source link moves to the May 8 closing release at the next accepted contract change |
| Security | D-83 (credential boundary), D-99 | No tokens or credentials copied to CI without approval at the time. Security headers and DNS hardening on both sites |
| Daily coverage | D-104 through D-112 | November 2 scheduled intake is 262/557 with 295 gaps. All 80 SEC claims passed and all 52 public files match. Original evidence dates and complete denominators remain. Broad accuracy and sustained operation remain open. No paid fallback |
| Current priority | D-111, November 2 owner direction below | Continue reliable operation and cost verification while implementing company search and reducing runner usage. Reader value remains unmeasured. Search does not mask coverage gaps |
| Freshness and history | D-112 | Separate fresh daily source intake, fact-processing progress and historical review. Preserve all 557 source obligations, every historical URL and original evidence dates. A fresh intake check cannot stand for reviewed history or complete current-event coverage |
| Roadmap | D-94, D-104 | A quarterly owner-written note is on the backlog. Private-company extraction is now authorized within the daily pipeline workstream |
| Repository and evidence | D-149 | The code repository is public (free Actions minutes). The evidence archive and all issues live in the private `sec-market-private`, reached with one deploy key |
| Self-repair | D-150, D-151, D-159, D-169 | A doctor on the Vercel timer takes one bounded step per known failure; a Claude repair task fixes causes and may promote its own routine fixes and job limits. Gate attempts: 2 per code revision, 4 per UTC day. Proof of durability is 30 clean days in a row; promotion needs green, finished preview checks |
| AI step efficiency | D-148, D-156, D-170 | Rules order the AI queue; a smaller model after an accuracy test; one SQLite index file allowed in the private repo. Daily allowance 80 pages and 160 calls; collection window 45 minutes (D-170) |
| Coverage growth | D-138, D-141, D-146, D-152, D-155, D-157, D-163, D-164, D-166, D-171 | Suppliers and sources join only through an additive roster transition; onboarding companies stay off pages until they graduate. 97 suppliers, 441 sources on 2026-12-02 |
| Site content | D-142, D-144, D-145, D-147 | No count line in page text; Cyber resilience is its own domain; the front page states each fact (amount, party, date) and leaves routine filings to the ledger |
| Data rules | D-157, D-158, D-167, D-168 | Signed mergers are read from 8-K Item 1.01. RSS items carry their publish date (switched on by D-167). Trend Micro quarters are read from archived PR Newswire releases, converted at the archived Fed H.10 quarter average |
| Spending and current work | D-123, D-124, D-125 | The owner reviewed company search, requested a permanently visible field and directed continued runner reductions. Complete normal release checks. Paid trial stays stopped, normal metered usage stays limited to $0.05/day, and full-day cost/actual savings remain open |

Numbering note: D-34 was recorded before D-33 on 2026-08-16; both stand as written.

Commonly cited superseded entries: D-62 and D-64 (weekly issue) by D-77 and D-93; D-73 (issue
approval as promotion) by D-93; D-80 (no name on the site) by D-90; D-86 and D-87 (app-only release)
by D-101.

---

**D-1 · 2026-08-15 — Governing Intent accepted (`SEC-MARKET-001` v1.0).**

Gate 1 passed. Human Acceptance and AI Readiness recorded in [intent.md](intent.md). Public, publishable initial core; national and global observation; transparent calibrated judgments. Partner-risk-first Phase 1 from the build spec is not authorized.

**D-2 · 2026-08-15 — Outcome Architecture accepted provisionally (`SEC-MARKET-OA-001` v0.1).**

Gate 2 passed — provisional. Minimum causal architecture in [outcome-architecture.md](docs/archive/2026-08-gate-chain/outcome-architecture.md).

**D-3 · 2026-08-15 — Manual decision episode selected (`SEC-MARKET-G3-001` v0.1).**

Gate 3 passed — provisional. Intervention rationale in [intervention-selection.md](docs/archive/2026-08-gate-chain/intervention-selection.md).

**D-4 · 2026-08-15 — Initial decision contract sealed (`SEC-MARKET-DC-001` v0.1).**

AI data security and governance vendor landscape pilot completed. Contract in [decision-contract.md](docs/archive/2026-08-gate-chain/decision-contract.md).

**D-5 · 2026-08-15 — Episode 001 decision: Conditional PREPARE (`SEC-MARKET-SIG-001` v0.2).**

Question: Are agents becoming a consequential cybersecurity action surface quickly enough to require preparation?

- Organizations with current or planned material agent exposure: attach one bounded existing-control assessment to the relevant approval event
- Organizations without material exposure: remain in INVESTIGATE
- No standing program, specialist-platform motion, or broad procurement authorized

Research freeze: 2026-08-15. Independent review passed. Packet authority: [market-signal-episode-001-change-manifest.md](docs/archive/2026-08-gate-chain/episode-001/market-signal-episode-001-change-manifest.md).

**D-6 · 2026-08-15 — Next authorized action: repeatability test.**

Run one materially different cybersecurity market-signal episode before any collection/normalization mechanics or production infrastructure. Identity is a candidate domain, not automatic for market-timing.

**D-7 · 2026-08-15 — ADF v2 project initialization.**

Repository scaffolded per ADF Folder Structure v2: root control surfaces, `docs/` lifecycle folders, workflow directories. Governance and episode packet promoted to `docs/reference/`; historical workflow and build specs to `docs/archive/`.

**D-8 · 2026-08-15 — Episode 001 reclassified as thematic validation.**

Owner review found that Episode 001 did not test the original core thesis that infrastructure, investment, financial, and demand signals can reveal future cybersecurity demand. The accepted Governing Intent already contains that thesis, so no intent-version change is required. Episode 001 remains a valid frozen thematic artifact but is not evidence that the core signal model or cross-domain repeatability has been validated. Reconciliation: [intent-reconciliation-2026-08-15.md](docs/archive/2026-08-gate-chain/intent-reconciliation-2026-08-15.md).

**D-9 · 2026-08-15 — Episode 002 infrastructure-to-security lag question authorized.**

Owner acceptance: “agree. proceed.”

Question: Is the current infrastructure and AI-capex cycle producing a measurable leading signal for increased cybersecurity demand, over what horizon, and which security domains are likely to capture it first?

Episode contract: [market-signal-episode-002.md](docs/archive/2026-08-gate-chain/episode-002/market-signal-episode-002.md). Production automation remains unauthorized.

**D-10 · 2026-08-15 — Episode 002 decision accepted after independent review (`SEC-MARKET-SIG-002` v0.2).**

- Infrastructure and hyperscaler investment remain broadly accelerating.
- A stable infrastructure-to-security lag is `NO-CALL`; the public window cannot support an exact band or causal claim.
- Domain momentum differs, but infrastructure causality and “which domain captures first” remain `NO-CALL`.
- Use infrastructure activation as an account qualification trigger.
- Bounded readiness is appropriate only where cloud/AI capacity, sensitive data, machine identity, network refresh, or SASE displacement is becoming operational.
- No broad cybersecurity-boom narrative, vendor selection, procurement, or production automation is authorized.

Evidence, baseline, quarterly panel, source manifest, and accepted brief are under [docs/active/](docs/active/). Evidence, strategy, and practitioner reviews passed.

**D-11 · 2026-08-15 — Shadow-mode eligibility reached; authorization still required.**

The manual method has now been exercised across two materially different episodes. Collection and normalization mechanics may be proposed for human-verified shadow mode, but no design or build begins without a separate owner decision. Posture judgment remains human-steered.

**D-12 · 2026-08-15 — Reconciliation metadata and current authority registered.**

Owner authorization: “agree. proceed.”

The owner-authorized reconciliation required a metadata-only update to `intent.md`: `Last reconciled`, the reconciliation-event pointer, current operational validation, and fresh-agent context now identify `SEC-MARKET-RECON-001` and the completed Episode 002 packet. Governing Intent `SEC-MARKET-001` remains version 1.0; purpose, outcome, beneficiaries, boundaries, assumptions, state register, and dual acceptance are unchanged.

Current supporting authorities:

- `SEC-MARKET-SIG-MAN-002` — Episode 002 v0.2 packet and correction authority
- `SEC-MARKET-RUN-VAL-002` — second-domain validation overlay for frozen runbook v0.2

These records preserve the frozen Episode 001 packet while making current handoff state explicit.

**D-13 · 2026-08-15 — Human-verified shadow collection design authorized.**

Owner selection: “design of a human-verified shadow collection process.”

Authorization was limited to design. It did not authorize a collector, storage implementation, replay, live cycle, scheduler, database, publication, or automated evidence promotion.

**D-14 · 2026-08-15 — Shadow collection design v0.2 accepted; Gate S0 passed.**

`SEC-MARKET-SHADOW-001` v0.2 and `SEC-MARKET-SHADOW-CORPUS-001` v0.1 passed independent architecture, governance, and operator reviews.

Version authority: `SEC-MARKET-SHADOW-MAN-001`.

The accepted design:

- limits the first slice to seven primary financial facts;
- requires human-only verification and a different human promotion authority;
- makes blind bulk promotion structurally invalid;
- preserves source, definition, omission, and failure provenance;
- writes only append-only shadow evidence;
- prohibits automated posture, publication, and run closure; and
- keeps S1–S3 manually triggered.

The next possible step is a bounded Gate S1 replay implementation specification. It requires separate owner authorization and assignment of two distinct human identities. No implementation or replay is authorized by this decision.

**D-15 · 2026-08-15 — Gate S1 replay implementation specification authorized.**

Owner authorization: “go.”

Authorization is limited to producing and independently reviewing the implementation specification. It does not authorize:

- implementation or package installation;
- fixture capture or source retrieval;
- assignment of invented human identities;
- the replay run;
- S2/S3 live collection;
- a scheduler, database service, posture change, or publication.

The two distinct human identities remain a hard blocker for implementation and replay.

**D-16 · 2026-08-15 — Gate S1 implementation specification v0.2 accepted.**

`SEC-MARKET-SHADOW-S1-SPEC-001` v0.2 passed architecture, security/governance, and builder/operator review.

The accepted specification selects:

- Python 3.12 standard library in the OrbStack `dev` VM;
- local content-addressed artifacts and append-only/tamper-evident SQLite state;
- seven issuer runs in one replay cycle;
- canonical source and locator recipes for the seven gold facts;
- owner-attested SSH identities with human-only verification and separate promotion;
- signed two-person manual retrieval fallback for blocked IR sources;
- manually triggered commands only;
- atomic promotion and rollback testing; and
- a complete negative/bypass test matrix.

Implementation remains unauthorized. Fixture capture/source retrieval and the replay run each require later separate authorization. The named human verifier and different promotion authority remain unset.

**D-17 · 2026-08-16 — Responsive website selected as the MVP delivery mechanism.**

Owner acceptance: “yes this represents what i want to use.”

The website must maintain attribution and access to supporting research and evidence for users who want to validate or investigate a claim. This promotes the website from Exploring to Decided in Governing Intent v1.1 without changing the project’s purpose or public-evidence boundary.

**D-18 · 2026-08-16 — Project lead and model-routing team established.**

- `sec-market-lead`: Claude Sonnet high, outcome and orchestration
- `sec-market-builder`: Composer 2.5, implementation
- `sec-market-reviewer`: Claude Sonnet high, read-only review
- Claude Opus reserved for consequential architecture or final high-risk review
- One worker by default; at most two concurrent workers unless independent

**D-19 · 2026-08-16 — Security Market Pulse web MVP completed for local review.**

The React/TypeScript static website presents the accepted Episode 002 call, derived market-layer data, domain postures, latest signals, account prompts, and an evidence library with source links, excerpts, limitations, conflicting evidence, and research-artifact access.

Evidence, accessibility, and leadership-product reviews passed after correcting unsupported chart data, evidence navigation, modal accessibility, mobile behavior, and first-screen usability. Local build and lint pass. Deployment remains a later explicit decision.

**D-20 · 2026-08-16 — Emergency model-usage recalibration.**

The Ultra plan’s Other Models pool reached approximately 65% usage one day into the cycle.

Effective immediately:

- Composer 2.5 is the default for all project orchestration, implementation, research, testing, and review.
- GPT, Claude, Gemini, and other external models require explicit owner authorization for each invocation.
- Grok remains disabled until the owner confirms the Cursor Models pool status.
- Only one agent runs at a time unless the owner explicitly authorizes parallel work.
- Direct work is preferred when delegation would duplicate context.
- Automatic council/reviewer/verifier launches are disabled.

The owner must switch the main chat model to Composer 2.5 in Cursor; agents cannot change the parent model from inside a session.

**D-21 · 2026-08-16 — Grok restored to the Cursor Models pool.**

Owner confirmed Grok is included in the same Cursor Models pool as Composer. The emergency Composer-only hold on Grok is lifted.

Effective immediately:

- Lead / orchestrator / thinking: Grok 4.6 (`grok-4.6` frontmatter; `cursor-grok-4.6-high-fast` for Task).
- Worker / implementer / routine review: Composer 2.5 (`composer-2.5` frontmatter; `composer-2.5-fast` for Task).
- GPT, Claude, Gemini, and other Other Models invocations still require explicit owner authorization.
- Single-worker default, no automatic council launches, and no `inherit`/omitted Task models remain in force.

This aligns the project with the global Ultra model-routing rule.

**D-22 · 2026-08-16 — Pulse is a frozen edition with headline-first depth.**

The website is a dated edition, not a live feed. Old data is demoted, not deleted: current on the scorecard, still-true context in Background, superseded prints in evidence only, acquired vendors frozen and annotated.

Capital activity (M&A and funding) shows one section read and five headlines; notes and sources expand on the row. Remaining window events and last-disclosed raises stay collapsed.

Refresh is manual: earnings clusters, material closes or raises, and Watch-next falsifiers. Not a weekly news cycle. Raises and deal values are not ARR.

External reviewers start at [web-mvp-external-review-brief.md](docs/archive/2026-08-web-mvp/web-mvp-external-review-brief.md). Deploy remains a separate track.

**D-23 · 2026-08-16 — External review P1 fixes before public ship.**

Research-artifact links no longer point at a private GitHub repo; packet labels are text and canonical sources stay in the drawer. Network / SASE is capped at PREPARE, matching Episode 002. Tempo and Method guardrails stack on small screens instead of hiding. Scorecard cards are current prints only; no-series names collapse under the group.

**D-24 · 2026-08-16 — Render the written judgment; prints become a table.**

The overview contract fields in `market.ts` (what changed, do/avoid, meaning, confidence, no-call boundaries, change triggers) are now on the page. Prints are a comparable table. The content shell is 1200px for data; prose stays at 68ch.

An edition archive / back catalogue is a product-strategy decision and is not authorized by this change.

**D-25 · 2026-08-16 — Public website deployment authorized on Vercel.**

Owner selected `securitymarketpulse.com` and authorized public hosting. Vercel project `pikeholdings/security-market-pulse` is linked to `jessepike/sec-market` with root directory `web`.

- Production: https://security-market-pulse.vercel.app
- Custom hosts claimed: `securitymarketpulse.com` (apex) and `www.securitymarketpulse.com` (308 to apex)
- DNS remains on Cloudflare (`georgia` / `jerry`). Records must be DNS-only (grey cloud), not proxied.
- First production deploy was a CLI upload of the current working tree.

This authorizes the public static website. It does not by itself authorize auto-publishing judgments without a human check.

**D-26 · 2026-08-16 — `securitymarketpulse.com` DNS cutover complete.**

Two unproxied CNAMEs written on Cloudflare zone `34251ea7b517605f017007f13625555a` to `8406d7f2fc89acd7.vercel-dns-016.com`. Vercel domain config is no longer misconfigured. Apex returns HTTP 200 with a Vercel-issued Let’s Encrypt cert (`CN=securitymarketpulse.com`, SAN includes www). `www` 308s to apex. Title: `Security Market Pulse | Episode 002`.

GitHub `main` was behind the live CLI deploy at the time of cutover.

**D-27 · 2026-08-16 — Owner product review is complete.**

Owner stated the live Pulse site has already been reviewed and that “owner review pending” is stale. `SEC-MARKET-WEB-001` is accepted for use. Remaining work is to keep the site current and turn one-shot research into recurring market intelligence.

**D-28 · 2026-08-16 — Recurring public-signal intelligence is now the job.**

Owner direction: Security Market Pulse is a cybersecurity market-intelligence site, not a finished research paper. It must regularly show what is happening in the market — including new security startups, funding, and M&A — from public sources.

The previous hold that blocked collectors, schedulers, and a signal pipeline is lifted for this purpose. A dedicated signals job will gather public events, reason on them, and turn them into intelligence the site can publish. Auto-publishing a market call without a human check remains out of bounds.

Numbering note: the two 2026-08-16 entries previously both labeled D-23/D-24 are now D-25 (deploy) and D-26 (DNS).

**D-29 · 2026-08-16 — Signals first slice is startups only.**

Owner direction: branch the signals work into a separate session. Do not work M&A yet. First find the public sources for new security startups and see what information we can actually get. A source catalog comes before any collector or scrape.

**D-30 · 2026-08-16 — Prove startup-feed value with the easy set before any custom collection.**

The allowed public sources are enough to test whether a startup feed is worth building. Do not build browser scraping, click-through skills, or other custom collectors until one real packet is useful in an account conversation or on the site.

Value test: one cheap collection packet from the first-week set in `startup-source-catalog.md`. Completeness is not the test. Decision usefulness is.

**D-31 · 2026-08-16 — Production deploys only via local → GitHub → Vercel.**

Owner direction after the first public ship drifted: local, GitHub `main`, and Vercel were three different copies because production was a CLI upload of a dirty working tree.

Standing rule:

1. Preview on the OrbStack dev server.
2. Commit the accepted tree on `main`.
3. `git push origin main`.
4. Vercel builds that GitHub commit (`pikeholdings/security-market-pulse`, root `web`).

Do not `vercel --prod` an uncommitted tree. Do not treat `origin/main` as live until that commit has deployed. After this decision, the scorecard working tree is the git and production source of truth.

**D-32 · 2026-08-16 — Pulse git commits must use `jesse@keatingpike.com`.**

Vercel blocked GitHub production deploys of `90689cc` with `COMMIT_AUTHOR_REQUIRED`: GitHub could not associate committer `jesse@pikeholdings.co` with a user. This repo’s `user.email` is `jesse@keatingpike.com`. Do not change it back to `pikeholdings.co` or the local → GitHub → Vercel path breaks again.

**D-34 · 2026-08-16 — Startup work is a site feature, not another research episode.**

Owner correction: stop calling this an episode. The live site is one published research edition. Startups is a new section of Security Market Pulse.

Sequence: (1) collection packet, (2) owner + lead critique for insights and presentation, (3) a separate design/front-end agent only after the packet is good enough for a sharp San Francisco audience. Do not spin design before that review. World-class bar: if smart operators would dismiss it as a link dump, it is not ready.

**D-33 · 2026-08-16 — Map M&A sources and a durable signals operation in parallel.**

Owner authorized parallel mapping of M&A sources and a durable weekly operation. Site deploy path is already settled (D-31 / D-32).

Two research jobs only:

1. M&A source catalog — where public cybersecurity deal news actually lives, and what we can use.
2. Durable operating model — how gather → synthesize → human check → post repeats without a one-off hero pull.

No collectors, scrapers, schedulers, or auto-posting. Mapping only.

**D-35 · 2026-08-16 — Stand up the weekly desk and widen domain coverage, in parallel.**

The durability *map* exists. The repeating job does not. Owner wants ground made up now, independent of the Fable review and the startups-section design.

Two sessions:

1. Domain coverage — we are thin outside agent governance and identity. Map watch companies and extra lawful sources across Pulse domains.
2. Weekly desk — run the first real gather (funding + M&A from the latest Return on Security post) and leave a reusable checklist.

Still no scrapers, no auto-publish, no site design in these sessions.

**D-36 · 2026-08-16 — Accept the 2026-08-16 review findings for the Activity rewrite.**

Authority: [review-findings-2026-08-16.md](docs/archive/2026-08-origins/review-findings-2026-08-16.md).

The standing rewrite agent may resolve amounts and rewrite the statements. It may not edit `web/`, ship, build an archive, or change domain postures.

Accepted:

- Zenity is $115M Series C + $10M secondary, not an unresolved conflict.
- Kill the named “barbell” claim.
- This is the next edition of the existing Activity board, not a new Startups section.
- Spine of the read: platforms that just bought identity are now seeding and buying agent control.
- Insight 1 is stage-spread, not formation. Drop “buyers are in pain.” Keyfactor is not part of that sentence.
- Five shared funding + M&A slots. Arcade/CodeIntegrity are “just appeared.” Horizon3.ai is not a lead.
- Public cadence stays the monthly edition. Re-gather RoS 257–258 before ship, not before the rewrite.
- State that capital heat is ahead of disclosed revenue. Keep the agentic-identity revenue falsifier.

**D-37 · 2026-08-16 — Fill domain vendor signals and apply the Fable Activity rewrite, in parallel.**

1. Operator: pull a current public signal for five or six top vendors in each Pulse domain. Names are not enough. Need a print, raise, or deal with source and excerpt.
2. Apply D-36: rewrite the Activity edition (read + five shared slots) and update the live Activity data. Judgment layer is already on the page — do not rebuild it.

No scrapers. No auto-publish of the market call. No new Startups section.

**D-38 · 2026-08-16 — Avoid-line wording: announcements, not deals.**

The judgment layer is now on the page. The Avoid item “Treating 2025 Wiz or CyberArk deals as this month’s demand signal” collided with the Activity board, which correctly shows the **2026 closes** as current capital events.

Accepted wording: “Treating the 2025 Wiz or CyberArk **announcements** as this month’s demand signal.”

The 2025 announce is not this month’s demand. The 2026 close may stay on the board as capital, not spend. Do not treat either as buyer demand.

**D-39 · 2026-08-16 — Next build: put pulled vendor signals on the prints board, and convert prints to a table.**

The vendor pull is accepted as a research packet. Next is to show the five new prints we did not have (Cato, Netskope, Upwind, CrowdStrike cloud, Torq) and turn the prints wall into a dense table. Do not wait on Orca/Aqua. Do not ship the Activity edition to production until RoS 257–258 are re-gathered.

**D-40 · 2026-08-16 — Ship the ungated slice now; hold the Activity edition.**

RoS #256 (Aug 10) is still the latest Security, Funded post. #257–#258 are not published. Sitting on the prints table, vendor rows, judgment layer, and Avoid-line until those issues exist would stall authorized work.

Ship to production: JudgmentBoard, D-38 Avoid wording, five new prints, prints table, Identity coverage collapse (Entra / Ping / PE PAM as one row).

Hold: Activity edition rewrite (`activity.ts` + D19–D29). Re-gather when a newer RoS issue exists, then ship that edition.

**D-41 · 2026-08-16 — SEC-009 execution plan is the steering page.**

No new Governing Intent. `SEC-MARKET-001` v1.1 still governs. The lost-in-the-weeds problem is execution, not purpose.

The lead steers from [sec-009-execution.md](docs/archive/2026-08-signals/sec-009-execution.md). Owner is not in the desk loop unless the published market call would change.

**D-42 · 2026-08-16 — Ship the labeled Activity window now. Do not wait on unpublished RoS issues.**

#257 is 404. #256 (Aug 10) is still the latest Security, Funded post. Holding the edition until a future Monday is how the lead went idle.

Ship the D-36 edition with the window on the page: **Jul 6 – Aug 10, 2026 / RoS #252–#256**. Market call stays frozen. When a newer issue exists, Loop 1 is a refresh, not a gate on first ship.

Supersedes the D-39 / D-40 / D-41 hold that blocked Activity until #257–#258.

**D-43 · 2026-08-16 — Leadership ops artifacts: funding, M&A, domains, dashboard.**

Owner needs plain artifacts for leadership in two days — not scattered research catalogs. Create:

- [intelligence-funding-ops.md](docs/archive/2026-08-signals/intelligence-funding-ops.md)
- [intelligence-ma-ops.md](docs/archive/2026-08-signals/intelligence-ma-ops.md)
- [intelligence-domains-ops.md](docs/archive/2026-08-signals/intelligence-domains-ops.md)
- [intelligence-dashboard-ops.md](docs/archive/2026-08-signals/intelligence-dashboard-ops.md)
- [leadership-brief-2026-08.md](docs/archive/2026-08-signals/leadership-brief-2026-08.md)

Each doc: question answered, sources, refresh cadence, aggregation, signal quality, decisions driven. Multi-source — Return on Security is one weekly source among many. Weekly Loop A (Tuesday gather) runs without owner babysitting.

**D-44 · 2026-08-16 — Fill domain vendor tables on the live site.**

Populate Cloud security and AI runtime print groups; add sourced rows for top vendors per domain from the August operator pass (BigID, Sentra, Securiti, Oak, Hush, Veza, Tines, WitnessAI, Lakera, Orca, Aqua, Wiz, Prisma AIRS, XSIAM). Orca/Aqua get official 2026 GTM or last-disclosed equity — not invented ARR. Rewrite leadership brief in plain English; add decision-impact log template.

**D-45 · 2026-08-17 — Dated domain postures and edition-to-edition delta.**

Give each domain a dated posture, a decision horizon, and the evidence that produced it. Make each edition show what held or moved versus the one before.

This is the C3 + C5 cut: a reconstructable posture a beneficiary can be observed against (B1), without new breadth, new sources, or traffic work. Episode 002 tags do not move. This edition is the opening dated record; the next edition writes the first real delta into `web/src/data/edition.ts`.

**D-46 · 2026-08-17 — The edition delta is derived from an append-only history, never written by hand.**

`web/src/data/edition.ts` holds `editions`, an append-only array. Each record freezes the postures that edition published and is never edited afterwards. Held, Moved, and New are computed by comparing the current snapshot against the previous one, so the page cannot state that a posture held when it moved.

Two build-time gates enforce it. The current edition's snapshot must equal what `domains.ts` publishes — posture, tag, and horizon — or the build fails; this is proven fail-closed by perturbing a horizon and watching the build refuse. A snapshot referencing a domain that is not published also fails.

The 2026-08-16 record is transcribed from the domain data actually published in that edition (`domains.ts` at commit `ab8a6fd`). That edition published a posture and a tag but no horizon, so its horizons are recorded as `null` rather than backfilled. This satisfies C5's requirement to preserve prior states rather than overwrite them, and it removes a fabrication surface: nobody can assert a delta the data does not support.

Rejected: keeping the hand-written `domainNotes` model. It satisfied C3 but not C5, because it retained no prior state and asserted the delta as editorial copy.

**D-47 · 2026-08-17 — The landing page becomes a landscape, not an edition.**

Four directions were drawn. Option D is accepted, desktop and phone. Boards and renders in `.design/`.

The market call stops being the spine of the front page. It is Episode 002's answer to Episode 002's question, and its central claim is `NO-CALL`. The durable product is the landscape: dated postures, what moved, and where platforms are holding, buying in, or being outrun. The infrastructure-to-security thesis moves to a tracked hypotheses section with its falsifiers.

Every claim on the page declares a provenance layer. `tracked` is mechanically refreshed and carries at least one evidence ID, enforced by the type system. `judged` is signed and dated by a person at a stated confidence. `unsourced` is surfaced but not yet tied to evidence. This is what lets a weekly refresh move without a person re-approving the whole page, which was the constraint about to block a weekly cadence.

No "read the edition" call to action. The page is the product. `NextEdition.tsx` stops announcing that editions publish when the evidence moves, because that trains a reader not to return.

Platform pressure is derived from existing sourced records, not hand-authored. Two owner hypotheses recorded 2026-08-17 enter as `TRACKING`, not as claims.

Specs: [landscape-data-spec.md](docs/archive/2026-08-web-mvp/landscape-data-spec.md) then [landscape-ui-spec.md](docs/archive/2026-08-web-mvp/landscape-ui-spec.md). Neither is authorized to implement yet. `edition-dated-postures` must land first.

**D-48 · 2026-08-19 — Landscape preview is one product, and preview URLs are public.**

Owner direction before wider feedback: the `landscape/ui` preview must read as the landscape, not as the landscape plus the old edition. Episode 002, prints, Tempo, and Activity stay in the page, collapsed under “Episode 002 research and the full scorecard.” Do not delete those components.

Also accepted in the same pass:

- TRACKED chips on the four domain cards use the prints on the card. Cloud no longer labels Falcon Cloud / Upwind / Orca / Aqua as Alphabet / Mandiant.
- Remove the “tell me when the next edition publishes” CTA and the edition-era page title.
- Do not say “refreshed weekly” until the weekly loop exists.
- Disable Vercel Authentication on project `security-market-pulse` so the preview URL can be shared without SSO. Production custom domain was already public. Do not merge to `main`.

**D-49 · 2026-08-19 — The D-48 landscape reached production without an approval on record. Recording it as a gate crossing.**

D-48 ends with the words "Do not merge to `main`." Commit `57d4f5b` merged it to `main` at 09:22 the same morning, Vercel built it, and https://securitymarketpulse.com has served the Option D landscape since. No approval for that promotion exists in this log, in `status.md`, or in any session record. Asked directly on 2026-08-19 whether he had approved it, the owner's understanding was that the preview had not been promoted at all.

So the record is: the gate was crossed, nobody signed it, and the owner did not know production had moved. Verified the same day by query — the live host returns the provenance rail, the four domain postures, what-moved, platform pressure and tracked hypotheses, and the removed edition call-to-action is genuinely absent, so what is live is the accepted D-48 state rather than something unreviewed. The outcome is fine. The path was not.

D-48 is not edited. A silently corrected record is one that looks like it was always right, and the instructive part here is that the gate was crossable at all by an ordinary `git push`.

**D-50 · 2026-08-19 — Two long-lived branches: `preview` is the trunk, `main` is production.**

Superseding the ad-hoc "push a branch, get a URL" step in D-31: every change now lands on `preview`, which owns a stable public URL at https://security-market-pulse-git-preview-pikeholdings.vercel.app. `main` is production and moves only by a fast-forward merge from `preview` on an explicit owner yes.

Two properties are the point. The preview URL never changes, so it can be bookmarked and refreshed rather than re-sent every time a branch is born. And because `main` is always a fast-forward of `preview`, production is an exact earlier state of the trunk rather than a parallel history, so "what is live" is answerable with one `git log` instead of a comparison.

At the time of this entry the two surfaces render identically: production and preview differ only by the feedback widget Vercel injects into preview builds.

A `pre-push` hook now refuses a direct push to `main`, because D-49 happened by an ordinary push and a convention that only exists in a document is not a control.

**D-51 · 2026-08-19 — Retracting D-49. The D-48 promotion was approved; what failed was legibility, not authorization.**

D-49 recorded the landscape reaching production as an unapproved gate crossing. That is wrong and is retracted. Asked directly, the owner confirmed the same day: he approved D-48.

D-49 is left standing rather than edited, because a decision log that quietly rewrites its own wrong entries is worth less than one that shows where it was wrong. Treat D-49 as superseded in full by this entry.

What remains true, and is the part worth keeping: for roughly three hours the live site and the owner's understanding of the live site disagreed. The D-48 text ends "Do not merge to `main`", no promotion was recorded in this log or in `status.md`, and when the subject came up the owner's read was that the preview had not been promoted. The approval existed and simply never became visible anywhere a later reader — human or agent — would look.

So the defect was never authorization. It was that "what is live" could not be answered from the repository, only by querying the host. D-50's two-branch model is the response to that and stands unchanged: production as a fast-forward of the trunk makes the live state readable from one `git log`, and the pre-push guard makes a promotion a deliberate act that leaves a trace rather than an ordinary push that leaves none.

The prior session's instinct to verify production by query rather than by document was right, and remains the rule. This entry adds the other half: a promotion is not complete until it is written down.

**D-52 · 2026-08-20 — Integrity pass: the site stops saying things about itself that are not true.**

An alignment audit against `intent.md` found several places where a mark on the page means nothing, contradicts another mark, or would crash if used. The product's whole claim is that every mark is checkable, so these are not cosmetic. Specification: [integrity-pass-spec.md](docs/archive/2026-08-web-mvp/integrity-pass-spec.md) (`SEC-MARKET-INTEGRITY-001`).

Four calls settled in advance so the operator does not have to make them:

- **The "needs a source" provenance state is removed rather than populated.** The top rail advertised three provenance states. The third existed as a full `UnsourcedClaim` interface in the type system, was asserted visible by an end-to-end test, and had never once occurred in the data. A legend advertising a state that cannot happen is the same defect class as an unsourced figure. Removing it is not abandoning the idea — re-adding it is a small change and is expected the first time a real instance appears.
- **Section naming stops asserting a cadence and names its window instead.** The method section said refresh is manual and event-driven, "not a weekly news cycle," while the navigation and the section heading both said "this week." The gather loop is weekly; the edition is not. Naming the window is true under either cadence and survives a skipped week.
- **Domain card print lines use full vendor names.** The SecOps line used ticker shorthand (`S1`, `CRWD`) that resolves against nothing, so the evidence resolver throws for that domain. It has not fired only because SecOps is not on the landscape — and promoting SecOps is under active consideration, which would have broken the page. Full names fix the bug and match what every other card already does.
- **The five unreferenced evidence records stay, and get wired in a later pass.** Dell, Vertiv, Broadcom, Meta and Oracle are real, sourced, and belong to the two thinnest signal families on the site. Surfacing them means authoring figures, which is content work carrying a fabrication risk, so it does not belong in a correction pass. A build check now reports the count and fails if it grows past five.

The through-line is that each of these was true when written and nothing stopped it becoming false. So the pass adds a third build gate, `verify:integrity`, alongside `verify:edition` and `verify:panel`, and every one of its five checks must be observed to fail closed under a deliberate perturbation before the work is accepted. A gate nobody has watched fire is a comment.

Explicitly out of scope, and deferred on purpose: confidence is `medium` on all six domains and therefore carries no information; the decision-horizon type cannot express anything beyond four quarters while intent promises out to 24 months; three separate domain taxonomies coexist and share no identifiers; 42 print cards render a hardcoded "no series yet" placeholder; and six of thirteen top-level sections are collapsed behind a click, which is why the analysis reads as thin. Those are judgment and design calls, not corrections, and they need the owner's direction on what belongs above the fold before anyone writes code.

**D-53 · 2026-08-20 — The integrity pass is promoted to production. Owner approved by typing `PROMOTE=1`.**

`origin/main` moved `ff90978` → `9a75169` by fast-forward from `preview`, and https://securitymarketpulse.com has served that state since roughly 30 seconds after the push. Confirmed by query against the live host, not by reading a deploy log: HTTP 200, and all six expected changes present — the third legend chip gone from the provenance rail, the navigation and heading reading "What moved", the window label reading "WINDOW ·", the HELD row carrying an "Edition delta" basis link, and the landscape eyebrow rendering "four domains" from the data rather than from a hardcoded string. The market call, the vendor prints and the 72-source evidence library are unchanged.

What shipped is `SEC-MARKET-INTEGRITY-001` in full: eight corrections and a third build gate, `verify:integrity`, joining `verify:edition` and `verify:panel` in the build chain.

The gate was not accepted on its author's report. Each of its five checks was perturbed and observed to refuse the build, then reverted — the SecOps print line returned to `S1` shorthand, the HELD row's `basisHref` blanked, a duplicate `C9` injected into a supporting list, a nonexistent `ZZ99` referenced, and the orphan threshold lowered below the true count of five. All five refused. One of those perturbations initially produced no verdict at all because the edit that made it broke the file before the check ran; redone cleanly, it fired correctly. A gate that returns nothing is not a gate that passed, and the difference is only visible to someone who looks.

Recording this entry is the point of D-51. The approval existed there too; what was missing was any place a later reader could find it. `git log origin/main -1` now answers "what is live", and this entry answers "why, and who said so". This commit lands on `preview` and will reach `main` at the next promotion, which is the normal direction of travel for the trunk.

**D-54 · 2026-08-20 — The vendor scorecard was never removed. It was invisible, and it is promoted to a top-level section.**

The owner remembered a grid of per-vendor cards organised by domain and asked what decision had taken it away. No decision had. All forty-two cards were in the served markup the whole time, nested inside a collapsed `<details>` element four sections down, so nothing on the page told a reader they existed. I first reported them as present on the strength of the HTML, which was wrong in the way that matters: being in the markup is not being on the page. Measuring in a real browser returned forty-two cards in the document and zero visible.

Specification: [scorecard-visibility-spec.md](docs/archive/2026-08-web-mvp/scorecard-visibility-spec.md) (`SEC-MARKET-VIS-001`). Phase 1 is built: the scorecard moves out of the collapsed depth section to sit directly under the tracked hypotheses, its eight domain groups are collapsible individually so a phone does not receive a seventeen-thousand-pixel wall, and the group header carries a derived count rather than a hand-typed one. The "no series yet" placeholder spark is gone, since a placeholder that never becomes a chart is decoration claiming to be data.

One idea was rejected in review before it was built: promoting all forty-two cards to the top of the page. That trades one failure for its mirror — a reader who cannot find the evidence, replaced by a reader who cannot find the read. Phases 2 and 3, mapping each print to the posture it supports and giving the archive real prior editions, are specified and not started.

**D-55 · 2026-08-20 — The project scorecard measures outcomes by evidence state against an exposure denominator, and refuses a composite score.**

Instrument: [project-scorecard.md](docs/archive/2026-08-web-mvp/project-scorecard.md). Its job is to keep the work honest against `intent.md`, which says plainly that completing agents, a website or reports does not constitute success. Success is a decision changed, a client conversation supported, a technology or timing choice informed, and reasoning another person can reconstruct.

A first version was drafted and sent to an external model, which took it apart correctly. Scoring an untested outcome as zero implies it was tried and failed; giving credit for enabling work inflates the number the instrument exists to protect; capping the total simply moves the gaming into the outcomes; and I had, unsurprisingly, scored my own most recent work highest. It also caught that I had asserted `intent.md` ranks its beneficiaries when the document presents them as a table with no ordering, and that the first draft missed earliness entirely — which is the project's central thesis.

So v0.2 does four things differently. Outcomes carry an evidence state rather than a score: not assessed, no observed effect, anecdotal, independently evidenced, repeated. Every rate is read against an exposure denominator, currently one, so a strong-looking ratio cannot hide the fact that almost nobody has been shown the work. There is no composite number to optimise. And the per-edition health check is pass or fail on provenance, uncertainty, freshness, legibility and boundary safety, separately from the outcome review, so shipping discipline is never mistaken for impact.

The honest baseline: every outcome is not assessed, legibility fails, and the decision impact log has zero entries. Two open questions belong to the owner and not to me — who scores this independently, and which named people count as qualified exposure.

**D-56 · 2026-08-22 — The phone view is corrected back to the accepted Option D design.**

Rendering the deployed preview at 390 pixels showed the page opening straight into four domain cards with no framing at all. The eyebrow, the headline and the lede all rendered after the cards, because the Option D implementation set `order: 2` on the intro and `order: 1` on the cards inside the phone media query. The accepted design render at `docs/archive/2026-08-web-mvp/design-canvas/out/option-d-mobile-1of2.png` shows the opposite and shows it clearly: one short framing sentence, then the cards. So this was drift from an accepted design, not a design choice anyone made, and nothing caught it because every build gate passed and no one had rendered the page at a phone width since Option D landed.

Three further phone changes go with it. The eyebrow is hidden above the framing line, which is what the accepted design does. The lede is set smaller so the intro block stays short. And each card's judged footer collapses from three stacked lines to one wrapped line, which is again what the design shows; the desktop footer keeps its two stacked lines, and that must be proven by render rather than asserted. The navigation also gains the scorecard entry it was missing after D-54 made that section top-level.

The rest of the phone page was inspected end to end and is sound. What moved, platform pressure, tracked hypotheses, the collapsed scorecard groups and the corrections invite all read correctly at 390 pixels.

**D-57 · 2026-08-25 — The scorecard visibility work, the phone correction and the source attributions are promoted to production. Owner approved after a rendered before-and-after.**

`origin/main` moved `9a75169` → `4916a95` by fast-forward from `preview`, carrying eighteen commits. This is the first promotion since D-53 on 2026-08-20.

Approval followed the visual review the deploy contract requires rather than preceding it. Production and preview were both rendered at 1440 and 390 pixels, the differences were stated in full, and the owner approved what he had actually seen. Confirmed live two ways: the served markup carries the renamed disclosure and no longer contains the "no series yet" string, and a fresh render of https://securitymarketpulse.com returns 8,274 pixels at 1440 and 8,237 at 390, identical to the preview render at both widths.

What a reader gets that they did not have before. The vendor scorecard is a top-level section rather than forty-two cards buried inside a collapsed block below the author's signature (D-54). The phone page opens with its framing sentence and headline above the four domain cards instead of below them (D-56). The placeholder spark that never became a chart is gone from all forty-two cards. Six evidence records carry the source attributions the 71-source sweep found missing, so every claim on the page names the document that states it.

The desktop page roughly doubled in length, 4,315 pixels to 8,274. That is the honest price of making the evidence findable and it was approved as such, not overlooked.

One ordering change was a judgment rather than a correction and is recorded as such: the frozen provenance line and the closing method-and-corrections block swapped places, so the page now ends on a named person and an email address rather than on a disclaimer. A page whose entire claim is that a human signs the judgments should end on the human.

Still open and deliberately not decided here: the shorter phone footer labels in SEC-023, which drop the year and the word CONFIDENCE from a provenance stamp and are therefore a content call.

**D-58 · 2026-08-25 — Qualified exposure is a named pilot set from two beneficiaries, and the two scorecard instruments get different scorers.**

These were the two questions D-55 left open and explicitly refused to guess.

**Who counts as qualified exposure.** A small deliberate pilot set, named in advance, drawn from security practitioners and advisory peers. Security leadership peers outside the pilot are excluded from the denominator on purpose. Their reactions are worth having and they may read the site freely, but their decisions are not observable to us, so counting them would inflate the denominator with exposure that can never resolve into an outcome. Naming the set in advance is the whole mechanism: a denominator assembled afterwards from whoever happened to reply measures reach, not opportunity.

**Who scores what.** The outcome review is scored by a named human who did not build this. That is the only instrument where independence is load-bearing, because the instrument defines `independently_evidenced` as recorded by somebody who did not build it, and no amount of care lets an author satisfy that definition about his own work. The edition health check is scored by an agent, because its five checks are mechanical and repeatable and H4 in particular is a browser measurement anyone can reproduce; an agent running them every edition is more consistent than a human running them occasionally. The corollary is that the author of an edition never scores its own outcome review, including when the author is an agent.

**How identities are recorded, which follows from the first answer.** Intent excludes client-identifying and confidential third-party information from this project while H5 checks for it. This repository records only role, segment and a stable pseudonymous identifier (for example, "peer group A", "reader 3, financial services"). Nothing the instrument needs is lost, because a denominator is a count, a beneficiary tag is a role, and an outcome is a described change, and none of the three requires a name to be true.

Two things remain owner-owned and unanswerable by me: the names in the pilot set, and the name of the human who scores the outcome review. Until the first exists the denominator stays at one, and until the second exists the H1 and H4 health results stay self-assessed and provisional.

Encoded in [project-scorecard.md](docs/archive/2026-08-web-mvp/project-scorecard.md) and [decision-impact-log.md](docs/archive/2026-08-web-mvp/decision-impact-log.md). The impact log also gains the two questions D-55 flagged as missing, asking whether the reader already knew and whether their options were still open, because counting uses is not the same as knowing whether this works.

**D-59 · 2026-08-28 — The AI security coverage gets published as the acquisition read, not as more vendor cards. Posture unchanged.**

A reader said the AI security coverage was thin. It was, and the fix everyone reaches for first — add
more AI vendors to the board — would have made it thicker without making it better, because the
capital rounds already on the board all say the same thing and the site already carries six of them.

The bounded gather (`SEC-MARKET-AI-001` Part 2, recorded at
[ai-coverage-gather-2026-08-27.md](docs/archive/2026-08-signals/ai-coverage-gather-2026-08-27.md)) asked twelve public
companies what they disclose about AI security revenue and got nothing from any of them. That null
result was real and it was also the wrong altitude. The evidence sits one layer down in the same
filings: Palo Alto paid $634.5M for Protect AI, F5 paid $145.2M for CalypsoAI and $50.1M for SurePath
AI, and in each case the filing states the acquired revenue was not material and assigns nothing to
customer relationships. The IBM QRadar transaction in the same Palo Alto filing put $464M of $476M in
intangibles into customer relationships, which is what buying a business with customers looks like in
accounting.

So the published read is that acquisition is running ahead of any visible buyer spend, sourced
entirely to audited filings rather than to funding announcements. This is a class change in the
evidence under the AI runtime domain, from press releases to `FILING`, which is the strongest source
class the site has.

**Two bounds go on the page with it, because without them the read overreaches.** "Not material" is a
threshold relative to the acquirer's own size, so it is an upper bound and not a claim that these
products earn nothing; Palo Alto's threshold is much higher than F5's. And an absent
customer-relationships intangible is a valuation judgment about separable contract value, not a count
of customers.

**Nothing moves that would need a second look.** The AI runtime posture stays INVESTIGATE / WATCH and
its `asOf` stays 2026-08-16, because the posture did not move and re-dating it would claim a change
that did not happen. The re-judgment is dated instead by appending an edition record whose derived
delta reads held across all six domains, with a note explaining that the rationale hardened while the
call stayed put. The platform-absorption hypothesis stays TRACKING rather than being promoted to
SUPPORTED; more absorptions strengthen its evidence, and moving a tracked hypothesis is a decision in
its own right, not a side effect of loading data.

Specified in [ai-coverage-presentation-spec.md](docs/archive/2026-08-signals/ai-coverage-presentation-spec.md)
(`SEC-MARKET-AI-002`). Lands on `preview` for a rendered review; production moves only on an explicit
owner yes, as always.

One thing this deliberately does not touch. The Identity card's watch item reads "Palo Alto vs
CyberArk mix" and cannot resolve as written, because CyberArk filed Form 15-12G on 2026-02-23 and no
longer trades or files. Rewording a published watch item is a judgment change and it is carried as
SEC-026 for the owner rather than fixed quietly here.

**D-60 · 2026-08-28 — The market read is promoted to the top of the page. It was never visible on production.**

The site's entire message layer was hidden. `#read` — the market call, what changed, the Do and Avoid
lists, what we will not call and what would change the call — sat inside a closed disclosure labelled
"The market read, domain tempo and M&A activity", and so did the masthead carrying the headline
"Infrastructure is running ahead. Security is splitting, not booming." A reader on production saw a
tagline, four domain cards, what moved, platform pressure, hypotheses and forty-two vendor cards.
Evidence with no read attached.

Confirmed in a browser at 1561 pixels rather than from the markup: `#read` was in the document and
`checkVisibility()` returned false.

This is the second instance of the defect D-54 fixed for the vendor scorecard six days earlier, and
it was sitting on more valuable content. **Fixing one instance of a pattern is not fixing the
pattern.** Nobody thought to test the read after fixing the cards, because the cards were what had
been complained about. The general lesson is now in `lessons.md`: after fixing a visibility defect,
test every other surface for the same defect before closing it out.

How it was found is worth recording too. The owner asked how a research finding actually reaches the
page. I had specced three acquisition cards into a collapsed scorecard group and reported that as
publishing the finding. Adding evidence is not publishing a read, and the question that exposed it was
his, not mine.

**What moves.** The masthead and the read go to the top of `<main>`, above the domain cards. The
disclosure keeps domain tempo and the activity board and is renamed accordingly. The market call
becomes the page's `<h1>` and the landscape tagline becomes an `<h2>`, which is the correct outline
for a page whose primary statement is a market call. Both headings keep their exact current
appearance; the only visible change is position.

One trap was found while specifying rather than after shipping: each domain card renders its vendor
name as an `<h2>` inside `.landscape`, so restyling on `.landscape h2` would have blown all four card
titles up to masthead size. The selectors are scoped to `.landscape__intro` instead.

**A separable content change ships with it.** The read gains one line in What changed and one in
Avoid, both carrying the acquisition finding from D-59, plus its four filing sources and a confidence
clause. That edits a published, dated, human-signed judgment, so it is kept in its own commit and can
be rejected without unpicking the promotion.

Specified in [read-promotion-spec.md](docs/archive/2026-08-web-mvp/read-promotion-spec.md) (`SEC-MARKET-READ-001`).
This also answers a large part of SEC-019, the above-the-fold question that had been open since
2026-08-20. Production still moves only on an explicit owner yes after a rendered review.

**D-61 · 2026-08-28 — The read, the AI acquisition coverage and two new gates are promoted to production. Twenty-two commits.**

`origin/main` moved `4916a95` → `b423b70` by fast-forward from `preview`. Confirmed serving on
https://securitymarketpulse.com by browser query rather than by deploy log: `#read` returns true from
`checkVisibility()` with no disclosure ancestor, the page's single `h1` is the market call, the AI
runtime group header states ten covered against ten cards actually rendered, and the stamp and rail
both read 28 August while every judgment still reads 15, 16 or 17 August.

**What a reader gets that they did not have before.** The market read is on the page. Until today the
headline, what changed, the Do and Avoid lists, the no-call boundaries and what would change the call
were all inside a closed disclosure, so a reader saw evidence and none of the judgment it produced.
The read now opens the page. Under it the AI runtime coverage carries three acquisitions sourced to
audited filings rather than to funding announcements, and the read itself names the finding: platforms
are paying disclosed prices for AI security companies whose revenue those filings call immaterial.

**A date defect was fixed on the way rather than shipped.** The stamp read "EDITION 2026-08-28" beside
"UPDATED August 17, 2026", because one constant carried the site's as-of stamp, the date on the tracked
hypotheses, the date on the platform-pressure reads, and the window `weekMoves` describes. Publishing
an edition moved all four together, which would have re-dated judgments nobody had revisited. The
constant is split. The site stamp moves when the site ships; the judgment dates move only when a person
reviews those judgments again. Nothing was re-dated that was not re-judged.

**Two gates ship with it, both proven by perturbation rather than asserted.** The build now fails when
any of seven must-see sections is nested inside a disclosure, which is the defect this session found
twice. And a print-group header whose count disagrees with the cards rendered under it now fails the
build, which is the defect my own specification caused earlier in the session. The first attempt at
proving the first gate was invalid, because the script died on a stale artifact before reaching the
assertion and returned no verdict at all; that is the third time this project has hit that trap and it
is why the proof was redone against a clean build.

The stale end-to-end smoke test was also repaired, without touching a line of application code. It had
been asserting a page structure that stopped existing on 2026-08-22. The suite runs green.

Page height 8,274 → 10,340 pixels at desktop and 8,237 → 11,369 on the phone. That is the price of
showing a reader the judgments instead of hiding them, and it was paid deliberately.

**D-62 · 2026-09-03 — The weekly issue is the product; a machine drafts and a person signs; confidential overlays stay strictly downstream. Approach approved; plan to follow.**

An intent-versus-built review found the site answering the first research question, the
infrastructure-to-security lag, in its headline, while the thing the owner actually wants readers to
return for each week, who is forming, who is absorbing whom, who is printing growth, where capital is
going, sits in a collapsed Activity board whose window ended 10 August. The decision impact log has
zero entries and the exposure denominator is one, nineteen days into the two-quarter success test.

The owner restated the two goals in his own words and approved this approach: the weekly issue
becomes the unit of product, with five sourced lanes and a signed "what we now think"; the Episode 002
call becomes a standing thesis each issue scores against rather than the headline; a scheduled agent
gathers and drafts every Tuesday as a pull request and a named person signs and publishes, on the
line the shadow design v0.2 already drew; the issue is emailed to a named pilot list from issue #1
and to the public only after four held issues; any confidential downstream overlay stays strictly outside
this repository and outside this domain.

**Declined the same day:** any third-party branded subdomain on `securitymarketpulse.com`. The public
domain remains strictly independent and carries no client-specific or employer-specific tailoring.

**What this does not do.** It does not change `intent.md`; the proposed v1.2 text is in the plan and
waits for the owner's acceptance. It does not authorise any build. Plan:
[weekly-issue-plan.md](docs/archive/2026-09-weekly-issue/weekly-issue-plan.md) (`SEC-MARKET-WEEKLY-001` v0.1). Backlog:
SEC-027 to SEC-031; SEC-017 superseded.

**D-63 · 2026-09-03 — Intent v1.2 accepted as written.**

The owner accepted the v1.2 text proposed in §3 of
[weekly-issue-plan.md](docs/archive/2026-09-weekly-issue/weekly-issue-plan.md): "approve the intent v1.2 text as written."
`intent.md` now carries it. Four state-register rows moved: the weekly issue is Decided as the unit
of product; autonomous agents are Decided for gather and draft only, with publication and every
judgment a named person's act; newsletters are Decided for a named pilot list with public timing held
to the 2026-10-08 review; the confidential overlay stays Exploring with a decided boundary, downstream
in private surfaces and never on this domain. One line joined "Must remain true": a machine may
retrieve, extract, compare and propose, and only a named person signs a judgment or publishes an
issue. Purpose, desired outcome, value, beneficiaries, observable success, the public-evidence
boundary and "Must not optimize" are unchanged.

This clears the intent gate on SEC-027 to SEC-031. It does not by itself authorise a build; the
issue-model and gather-job specifications come next and each build is dispatched against its spec.

**D-64 · 2026-09-03 — Build the whole weekly-issue improvement into `preview` autonomously, without milestone gates.**

The owner's direction, in his words: plan the work to execute autonomously, use Codex and GPT models
for third-party review, validate every change in the browser, no milestones, "the entire improvement
intent completed into preview for me to review along with a summary of what was done." The project
is exploratory and the work carries no critical harm.

What holds: `main` is untouched and moves only on the owner's promotion; every judgment stays a named
person's act, so the first issue ships to `preview` as a labelled, unsigned draft; every figure is
quoted verbatim from a fetched document; every gate is proven by perturbation; every change is
rendered at 1440 and 390 and checked with `checkVisibility()` against the live preview deploy, not a
local build; nothing is deleted on static analysis; explicit paths are staged.

What is relaxed: no intermediate promotions; no spec approval gate before build, the specs ship
with the work; external review runs once on the specs and once on the whole diff rather than per
task; the visual review states what moved against the spec rather than halting on any unexpected
pixel.

Specifications: [weekly-issue-spec.md](docs/archive/2026-09-weekly-issue/weekly-issue-spec.md) (`SEC-MARKET-ISSUE-001`)
and [gather-job-spec.md](docs/archive/2026-09-weekly-issue/gather-job-spec.md) (`SEC-MARKET-GATHER-001`). The gather job
runs as a Claude Code cloud routine rather than a launchd job, which removes the Forge and jobs-agent
dependencies the plan had assumed. Work lands on branch `weekly-issue`, is validated on its Vercel
preview deploy, and merges to `preview` when the whole improvement passes.

**D-65 · 2026-09-05 — The weekly-issue improvement is merged to `preview` for owner review; production is the trust anchor for published history.**

Branch `weekly-issue` (37 commits over 2026-09-03 to 2026-09-05) fast-forwarded `preview` from
`7a9234f` to `604e900`. What landed: the weekly issue data model and `verify:issue` gate (fifteen
checks, every one proven by perturbation); issue `2026-w36` as a labelled, unsigned draft with 23
items and a machine proposal, every figure quoted verbatim from a document fetched with `curl` and
carrying a sha256 receipt; the front page reframed around the issue with the Episode 002 call as a
standing thesis; `/issues/`, `/issues/<id>/`, `/issues/<id>.json`, `/issues/index.json`,
`/issues/lock.json`, `/feed.xml` and a per-route sitemap; the vendor lens; the gather brief and
specs v0.2 with amendment records; and the cloud routine, still disabled.

Validation: three rounds of external review (Codex gpt-5.6-sol and a fresh Claude Sonnet session)
on the whole diff, each round's findings fixed and re-reviewed; the full Playwright suite run against
the live branch deploy and again against the stable preview URL at 1440 and 390; screenshots of
production and preview compared; a Chrome walk of the archive, permalink and lens pages with no
console errors.

The decision inside the build: an in-repo hash manifest cannot stop a committer rewriting history, so
the append-only gate anchors on two things outside the working tree, the git parents of the commit
being built and the manifest served live by production at `/issues/lock.json`. An issue published on
`preview` but not yet promoted is still under owner review and may change; once promoted it is
anchored. On a `main` or `preview` build with no readable anchor the gate fails closed. Codex's last
verdict on the gate, after the empty-body fix, is recorded in
`docs/archive/2026-09-weekly-issue/issues/2026-w36-review-final-codex.md`; the residual it names (feed well-formedness)
was closed in the same pass.

Not decided here: promotion to `main`; signing `2026-w36`; arming the Tuesday schedule; the pilot
list. All four are the owner's.

**D-66 · 2026-09-19 — `2026-w36` signed and promoted; production is current for the first time since 2026-08-28.**

The owner adopted the gather's proposal as written and signed it. `weThink` now carries the summary,
the episode-002 thesis verdict (`holds`, medium confidence, four evidence ids) and the lag no-call;
`proposed` is nulled on publish so the page carries one judgment rather than two, and no posture
deltas were accepted. The signature line reads `Signed by Jesse Pike · 19 Sep 2026` and the running
score reads `Holds in 1 of 1 issues since 19 Sep 2026`.

`main` moved `b423b70` → `aa04875`, fifty-four commits, the first promotion since 2026-08-28. That
carries the entire weekly-issue model into production: the issue hero and four lanes, the
`/issues/` archive, per-issue permalinks, `/feed.xml`, `/issues/<id>.json`, the lock manifest at
`/issues/lock.json`, and the vendor lens. Confirmed by render, not by deploy log: production returns
15,033 pixels at 1440 and 17,760 at 390, identical to preview at both widths, and the four new
endpoints all return 200.

Two things worth recording because they are consequences rather than intentions. First, the page
grew from 10,340 to 15,033 pixels at 1440 — a 45% increase, on top of the doubling recorded in D-57.
Second, and more important, **the first screen is now materially different in kind.** Production
previously opened with a two-line thesis headline, a dark stat band carrying three numbers, "The
read" with its confidence lines, and the Do and Avoid panels — a decision instrument. It now opens
with the issue headline and goes straight into the Formation lane, which is a chronological list of
funding rounds beginning at $156.0M and running down to a $60.0K pre-seed. The judgment moved below
four lanes of items.

This is the accepted D-64 composition rendering exactly as `weekly-issue-spec.md` §4 specifies, so
it is not a defect and nothing was broken. It is a design consequence that nobody had seen at full
page height until this promotion, and it is the first thing the SEC-042 run should be pointed at.

Also in this commit: `LAST_UPDATED` moved to 2026-09-19, which its own contract requires whenever the
site ships, and `tests/issue-data.test.ts` was repaired. Its "is empty when there are no published
issues" case asserted `thesisRunningScore` against the live issues array, so it passed only while
every issue was a draft and signing broke it. Rewritten against fixtures with the assertion
unchanged.

Still open and unchanged: the pilot list, arming the Tuesday schedule, and the runtime the gather job
runs on now that the cloud environment has been proven unable to reach the public web.

**D-67 · 2026-09-20 — The owner restated what the site is for; `docs/archive/2026-09-weekly-issue/product-core.md` is the working statement, and the front page is re-aimed at it on `preview`.**

In the terminal on 2026-09-20 the owner said the site is first a credibility asset for his advisory
work and a working instrument for deciding which suppliers and domains deserve attention. It is
written for security leaders and practitioners first, advisors and vendor partner teams second, and
not for investors. The founding thesis becomes one standing analysis, no longer the centre.
Monetization is parked. He wants it fully
automated with a decision arriving in a channel once or twice a week, and he doubts that "a person
signs every judgment" is the right model. `intent.md` and `.claude/rules/constraints.md` are
unchanged; the proposed amendments are in `product-core.md` section 9 and wait for his word.

Decisions the run took on its own recommendation, each recorded in
`docs/archive/2026-09-weekly-issue/fable-run/RUN-STATE.md`:

- The scoring rubric is `docs/archive/2026-09-weekly-issue/fable-run/site-rubric.md` v2.1. Decision value and trust carry
  the most weight, and four blockers override any score: a mislabelled figure, an unsupported
  comparison, machine content presented as the author's opinion, an accessibility failure.
- The supplier table on the front page is alphabetical and ranks nothing. An external review on
  `gpt-6-astra` showed that a table ranked by growth compares figures that are not like for like
  and reads as an endorsement from an author who works for a reseller of these suppliers.
- Copying newer issue figures into `prints.ts` is on hold until a gate checks company or segment,
  metric, period and units together (SEC-044).
- Promotion to `main` still needs the owner's explicit word. "Let's get it deployed" was read as
  authority to build to `preview`, not to publish.
- Automation step 0 is a GitHub Action that messages a webhook when a draft pull request opens;
  approval is merging that pull request from the phone. No new backend.
- Recommended and not yet decided by the owner: never take vendor sponsorship; concede the paid
  data lane to existing newsletters; Plausible for analytics.

Facts found on the way, all still true at the time of writing: signed issue `2026-w36` gives two
fourth-quarter revenue figures as full-year figures (SEC-043, live on production); `prints.ts` is
months behind the issue for six suppliers (SEC-045); every domain judgment dates from 2026-08-16;
`.claude/rules/constraints.md` still lists the website and an autonomous pipeline as not
authorized, which only the owner can amend.

**D-68 · 2026-09-20 — The owner approved a public correction to signed issue `2026-w36`, and the way corrections are published.**

Two headlines in the issue gave fourth-quarter revenue as fiscal-year revenue (Zscaler $898.2M, Palo
Alto $3.41B), and one "why it matters" line called a company-defined segment's growth the fastest of
the week against other companies' total revenue. Shown the drafted correction text and the
mechanism in the terminal, the owner said yes. The text is the one in
`docs/archive/2026-09-weekly-issue/fable-run/drafts/correction-2026-w36.md` section 2, dated 2026-09-20. Published issues
stay locked: corrections live in an append-only `web/src/data/corrections.ts`, show as a dated note
beside the affected item with the original left as it was, are listed at `/corrections/`, and are
carried in the machine-readable files. A gate now fails a fiscal-year label over a quarterly source
(SEC-043, SEC-044 in part). Built to `preview`; promotion to `main` remains a separate owner call.

**D-69 · 2026-09-20 — `preview` promoted to production on the owner's word; `main` moved `aa04875` → `fe944b2`.**

After reading the final packet summary the owner said "go ahead and promote this". The promotion was
a fast-forward push of the `preview` head to `main` with `PROMOTE=1`, done without switching
branches because the shared checkout held another session's uncommitted changes. It carries the
rebuilt front page (the market by domain first, the founding thesis lower as a standing analysis),
the author's name on every dated judgment, and the owner-approved correction to issue `2026-w36`
with the `/corrections/` page (D-67, D-68). Rubric v2.1 blind score: 32.8 before, 57.2 after.

The owner also asked why promotion and commands needed him at all. Recorded as a standing
preference: he says the word and the agent runs the command; the agent does not hand him commands
to run unless the step is tied to his own account (a browser approval, a secret from his Slack).

**D-70 · 2026-09-20 — the weekly gather runs on macbook2014 under launchd, and GitHub carries the notification.**

The automation plan left the runtime open between a Claude cloud routine, which cannot reach the
public web without an allowlist the owner controls, and a local runner on a host nothing had proved
was reachable. Measured: `ssh macbook2014` connects and `claude` is installed there, so the local
runner needs no owner decision. The reachability table in
`~/code/_shared/agent-exec/docs/infrastructure.md` says otherwise and is stale, measured 2026-08-02.

The chain is: launchd fires `scripts/gather.sh` on macbook2014 every Tuesday at 07:00; the script
resets to `origin/preview`, works out the due ISO week, exits early if that issue or its branch
already exists, checks its own Claude login, hands the job to `claude -p` with
`docs/archive/2026-09-weekly-issue/gather-brief.md` as the instruction, and confirms a branch reached GitHub. The host
pushes over a read-write deploy key and holds no GitHub API token. `.github/workflows/gather-pr.yml`
opens the pull request from the pushed branch, and GitHub's own mobile notification is the one tap —
no webhook, no credential, no spend. `.github/workflows/freshness.yml` watches the live site daily
from GitHub rather than from macbook2014, because a probe on the watched host goes quiet exactly
when that host dies. Every run writes a receipt to `~/gather-logs/receipts/` whatever happens, so a
silent failure and a quiet week never look the same.

One step is not the agent's: the Claude subscription login on macbook2014 expired in May and needs
an interactive `claude setup-token` on that host. Until then the job fires, detects it, and records
`blocked-auth`.

**D-71 · 2026-09-20 — the front page's `h1` is the site's subject, not the week's headline.**

`product-core.md` (SEC-MARKET-CORE-001) §5 says the first screen belongs to the market picture. It
did not. D-64 had promoted the newest issue's one-line read to the `h1`, which at 1440 ran to three
lines of 44px type and told a first-time reader about one week rather than about the site. A page
whose own description says it is not a news site was leading with a news headline.

The front page now opens with a masthead carrying a standing headline, "The security market, from
public numbers", then the description, the disclaimer and both date stamps on one line. Under it the
weekly read is a single-line strip that keeps the id `#overview`, so the header's "Issue" link and
prerender's front-page section list did not change. Then the market by domain, which now reaches the
first screen at 1440 with three domain cards visible.

The issue permalink is untouched and still carries the read as its own `h1`, where it genuinely is
the subject of the page. `IssueHero` was not deleted or edited; the front page simply stopped using
it. Rendered at 1440x900 and 390x844 before and after; full page height moved 16,884px to 16,873px,
so nothing below the fold shifted. Five gates, the data tests and 34 end-to-end tests pass.

`web/scripts/shot.mjs` gained `--fold`, which captures the viewport rather than the whole page. A
full-page image of a 17,000px page cannot answer what is on the first screen, and the first screen
is where this site has twice now shipped a composition nobody had looked at.

The headline itself is copy, so it is the owner's to change. It lives in one constant,
`SITE_HEADLINE` in `web/src/data/meta.ts`.

**D-72 · 2026-09-21 — The founding thesis leaves the front page for `/thesis/`, and `preview` was promoted on the owner's word; `main` moved `fe944b2` → `35a888f`.**

The owner asked whether the thesis (does security spending lag infrastructure spending) is something
his audience needs. Answer recorded: not for a security leader, mildly for advisors and vendor
partner teams, which matches `docs/archive/2026-09-weekly-issue/product-core.md` section 5. He said to continue, the move
was built to `preview`, he was shown it, and he said "Promote".

The whole judgment board (running score, thesis headline, stat band, the read, change triggers,
no-call boundaries, Do and Avoid) renders unchanged at `/thesis/` under a short plain introduction.
The front page keeps a five-line pointer at `#read`, stamped with the date of the newest signed
verdict read from issue data, and the signed block carries the verdict as one linked line. "Thesis"
left the top navigation. Issue permalinks differ only by that navigation link. Nothing was deleted.
The same promotion carried the parallel session's D-70 (durable gather, PR and freshness workflows)
and D-71 (masthead heading "The security market, from public numbers"). Confirmed by fetching the
live host: the pointer is on the front page, the change-trigger list is not, `/thesis/` serves it,
both CORRECTED notes are present, and eight routes and files return 200.

**D-73 · 2026-09-21 — The owner approved three maintenance builds: his approval of the draft pull request becomes the signature and publishes the issue, the weekly job maintains the standing picture, and the thesis verdict leaves the weekly brief.**

The owner asked how the site is actually maintained. The answer recorded: the weekly issue has a
scheduled job (D-70), blocked today by an expired Claude login on macbook2014; nothing maintains the
scorecard, the domain stances, Platform pressure or the hypotheses; and signing, publishing and
promotion each still need an agent session at a terminal. Three builds were proposed and he said
"yes to all 3".

1. His approval of the weekly draft pull request, given from the GitHub phone app, is the
   signature. A workflow applies the proposal as signed by him on that date, runs every check,
   merges to `preview`, promotes to `main` and confirms the live site. The machine still only
   drafts; the named person still signs. What changes is that the signature is a tap and not a
   terminal session. This narrows the promotion rule in `AGENTS.md` for one case only: a weekly
   issue he approved. Every other change to `main` still needs his word in a session.
2. The weekly job also proposes scorecard updates, held behind a check on company or segment,
   metric, period and units (SEC-044, SEC-045), and flags stances that have gone stale so he can
   re-confirm them with the same approval.
3. The thesis verdict leaves the weekly brief and the draft issue. `/thesis/` and its record stay.
   The locked issue 2026-w36 is not touched.

`intent.md` and `.claude/rules/constraints.md` are his to amend and are not edited by this run. The
wording changes they need are proposed separately in `docs/archive/2026-09-weekly-issue/publish-path-spec.md`.

**D-74 · 2026-09-21 — `preview` was promoted on the owner's word; `main` moved `35a888f` → `51dbffd`. The publish-on-approval workflow, the scorecard check and the stale report are on the default branch.**

The owner said "promote". The promotion carried builds 1 and 3 and the first step of build 2 from
D-73 (`docs/archive/2026-09-weekly-issue/publish-path-spec.md`): `.github/workflows/publish-issue.yml`,
`scripts/publish-issue.sh`, the sign scripts, `verify:prints`, `report:stale`, and the thesis
verdict leaving the weekly brief. Nothing a reader can see changed: four pages compared between
production and the preview host were identical once hashed asset names and hosts were normalised.
The push went out from macbook2014 over its deploy key because it carries workflow files, which
this laptop's token cannot push. Vercel's production deploy succeeded and the live host was checked
for content. From this commit on, the owner's approval of an `issue/*` pull request into `preview`,
or his comment `publish`, signs and publishes that issue under the conditions in the spec. Known
residual risks are recorded as SEC-051 in `BACKLOG.md`.

**D-75 · 2026-09-21 — Second promotion of the day on the owner's word (`main` `51dbffd` → `9b98353`), and he approved new wording for the Platform pressure sentence that wrongly called platform vendors hyperscalers.**

The owner said "promote and yes". "Promote" carried the `reconfirm` word (spec section 4.3), the
weekly job loading `~/.env.local`, and the weekly job's pre-approved shell commands. Four pages
compared between production and the preview host differed only in the stylesheet's hashed file
name, so nothing a reader sees changed. Pushed from a temporary clone on macbook2014 because the
push carries a workflow file. Vercel's production deploy succeeded, seven live routes return 200,
and production now serves the same stylesheet as `preview`.

"Yes" answered SEC-054. The blind score of 2026-09-21 found, and the coordinator confirmed, that
every absorbed supplier outside Identity carried the sentence "Cloud security absorbed into a
hyperscaler", including rows where the acquirer is Palo Alto Networks or F5 and the target is an AI
security company. Approved wording, chosen by who bought and what was bought: a hyperscaler buyer
keeps the current sentence; a platform vendor buying AI security reads "AI security absorbed into a
platform vendor. Watch whether it survives as a product or becomes a feature."; a platform vendor
buying cloud security reads the same with "Cloud security". It is built to `preview` first, with
the changed rows dated to this approval and the error listed at `/corrections/`, and it reaches
production only on a further word from him.


**D-76 · 2026-09-25 — No human approval step. Sourced, machine-validated facts publish on their own; the machine publishes no judgments. `intent.md` moves to v1.3 and `.claude/rules/constraints.md` is rewritten to match, on the owner's approval.**

The owner's words: "Source check facts can publish. I don't want to be the bottleneck for this. So
it needs to be automated. There doesn't need to be any gates." Asked what happens to the judgment
parts of the site (domain stances, the weekly headline, "why it matters" lines) once nobody approves
them, he chose "facts only, no judgments" over publishing machine-written judgments under his name
or labelled as automated analysis. He then approved rewriting `intent.md` and the project rules to
say so.

What this settles: product-core open question 8 is answered. Automated checks (the `verify:*` gates)
remain and become the only gate; a human approval, a signature and a promotion word are no longer
required for facts to reach production. A machine may not publish a stance, a ranking, a forecast,
or a sentence interpreting what a fact means. The owner may still write a judgment himself; it
then publishes under his name as today.

What it supersedes: the approve-to-publish path of D-73 to D-75 for facts, the `reconfirm` word, and
the D-66 signing of weekly issues as a precondition of publication. The existing dated stances of
16 Aug 2026 and other judged text on the site are not removed by this decision; how they are
retired or kept is part of the plan in `docs/archive/2026-10-refresh-gate/autonomy-coverage-plan.md`. The AGENTS.md
production-deploy contract (every `web/` change reaches `main` only on an owner yes) still governs
changes to the site's code and layout; only the automated publication of validated facts is
exempted, and AGENTS.md is updated when that path is built.

**D-77 · 2026-09-25 — The owner said "go" on `docs/archive/2026-10-refresh-gate/autonomy-coverage-plan.md` (SEC-MARKET-AUTO-001), approved the four intent amendments (`intent.md` v1.4), and chose Claude Opus 5.5 and GPT-6 Sol as the site's scorers.**

His words: "go, and apply the four intent amendments. I'm thinking we should use opus 5.5 for
scoring along with sol 6." `intent.md` v1.4 restates purpose (a credibility asset and a working
instrument for supplier and domain decisions), readers (security leaders first, investors out),
scope (distress and consolidation in, news out, the thesis as a dated record, revenue not a current
goal) and success (freshness first). The standing supplier tracker replaces the signed weekly issue
as the unit of product. "Go" is taken as the word to run the plan end to end, including step 0's
promotion of `preview` to `main`, which also carries the SEC-054 Platform pressure correction whose
wording he approved on 2026-09-21. Layout changes in later steps are still shown to him before they
reach production. Scoring: every future score is two blind scorers, `claude-opus-5-5` and
`gpt-6-sol` via `codex exec -m gpt-6-sol`; recorded in `docs/archive/2026-09-weekly-issue/fable-run/site-rubric.md` v2.2.

**D-78 · 2026-09-25 — Step 0 of AUTO-001 promoted to production under D-77's "go"; `main` moved `9b98353` → `28c7ffd`.**

Eight scorecard figures now show the latest reported quarter, each checked against the company's
own SEC exhibit or release (Zscaler, Okta, CrowdStrike, SentinelOne, Rubrik, Netskope, SailPoint,
Cato Networks); Lakera reads as closed inside Check Point on 2025-10-22; acquired suppliers share
one label. Palo Alto's segment figures and Upwind's new round were left unchanged because no
primary source could be read. The promotion also carried the SEC-054 Platform pressure correction
and the EDGAR runner (not yet on any page). The live host was checked: new figures and the
corrected wording served, five routes return 200. Report: `docs/archive/2026-10-refresh-gate/auto-001/step0/report.md`.

**D-79 · 2026-09-25 — The automatic publish path compares only the site, the workflows and the scripts when deciding whether production may move; record-keeping commits no longer block facts from publishing.**

As built in step 4, `scripts/auto-publish.sh` refused to move `main` whenever `preview` differed from
it anywhere outside the data files, including `docs/`. Every run-state or decision commit would
then have held back published facts until someone promoted by hand, which is the bottleneck D-76
removed. The comparison now covers `web/`, `.github/` and `scripts/` (minus the data allowlist).
An unreviewed change to the site, its workflows or its publishing scripts still stops production
from moving; the data then lands on `preview` only and the page reads "collection incomplete".
The coordinator took this on its own recommendation under D-77.

**D-80 · 2026-10-02 — The site carries one neutral independence line on the Method page, names no employer, and puts the owner's name on no live page; his signed historical records keep it.**

Both round-3 blind scorers marked trust down because the site said nothing about the operator's
relationship to the suppliers it tracks. The owner chose, relayed the same day through the
parallel design session: one line on the Method page, "Security Market Pulse is independent and is
not sponsored or paid for by any company it tracks." No employer affiliation on the site, and
his name off the live pages (the hero byline was removed on `mon/uifix` the same day). The signed
corrections entries and the archived w36 issue keep his name unless he says otherwise.

**D-81 · 2026-10-02 — Fix pass 4's collector run's failed-newsroom count is taken from a hand-merged `collectState.json`, not from `collect.sh`'s own last write.**

Two blind scorers failed the preview build on rubric v3.0 (Opus 59.8/100, Sol 39.0/100); a 12-item
data/pipeline fix list followed, worked in worktree `sec-market-wt/fitfix` on branch `mon/fitfix`.
Item 11 reran the incremental collector against all 74 declared suppliers, split into 7 batches
(`SMP_COLLECT_SINCE=2026-09-26`) because a single run exceeds a practical turn length. Each batch
invocation of `scripts/collect.sh` overwrites `collectState.json`'s `collectorRun` block with only
that invocation's own findings, by design. Trusting the last batch's own write would have reported
the site's failed-newsroom count as whatever the final batch alone found, not the true count across
all 74 suppliers. The coordinator's explicit instruction was that the count must reflect the whole
run. The block was instead hand-built from the 7 batches' saved `failed-sources.json` receipts
(archived at `docs/archive/2026-10-refresh-gate/auto-001/fitfix4/batch-receipts/`), merged to 11 of 74 suppliers whose
newsroom could not be read after exhausting a five-route fallback chain (RSS/Atom, sitemap, an IR
subdomain, a wire-service copy, EDGAR full-text search) — down from 28 before this pass. Full detail
and every fact changed: `docs/archive/2026-10-refresh-gate/auto-001/fitfix4/data-report.md`.

**D-82 · 2026-10-14 — Owner selects the bake-off hybrid and authorizes preview implementation.**

Owner instruction relayed by Krypton: “let's go with those changes. remove this ‘owner's read’ and let's make and push these to preview on vercel.” Approval covers the runnable app and existing preview, not production. The selected direction uses Opus's change log, event counts and supplier records, Fable's reported revenue-growth comparison, Sol's labelled value/period/source facts and Astra's compact phone approach. The supplied screenshot identifies the empty OWNER’S READ / RESERVED placeholder. Remove it and unsupported median badges; derive the SEC-filer count; use corrected fix-pass-4 evidence and retain precision, qualifiers and source dates. Tiny hover-only timeline points become selectable monthly groups and a full dated list with native keyboard/touch controls. No new collector run, financial data invention, source-date advancement or production promotion is implied.

**D-83 · 2026-10-14 — Owner authorizes a full live-data refresh and nightly maintenance; preview-only boundary and action-time access approval remain.**

Owner instruction relayed by Krypton at 17:36 UTC: “Update all. Create scheduled task to update nightly. Ensure all data points are refreshed.” Existing Claude subscription collector is authorized now and for nightly execution. Check all 74 supplier records and every live field, distinguish actual new disclosures, checked unchanged claims, undisclosed fields and failed/unverified retained values, and preserve financial/source dates. This does not promote the unaccepted hybrid to production. Do not copy local Max credentials to CI, create tokens, add OAuth grants or expand material access without explicit action-time approval. Parent owns one nightly receipt-verification/exception automation; there is one actual collector pipeline. At the 18:42 UTC checkpoint, source attempts are complete but field-proof gaps remain, no refresh has deployed, and hosted nightly execution is blocked on workflow-write capability, a dedicated owner-supplied collector secret and safe default-branch schedule placement. Prepared implementation stays isolated and uncommitted until verification completes.


**D-84 · 2026-10-14 — Owner initially authorizes the validated hybrid/refresh candidate for production; the subsequent complete-refresh rule withdraws that pending promotion before it runs.**

Relayed at 22:43 UTC: “Let’s develop a refresh score. What should score track? Can u update prod as well?” The planned safe fast-forward from preview `c052190897e81945171aee962e435d8dd8c0d29d` was rechecked; production screenshots were captured. No main checkout, merge, push or deployment occurred before D-85 arrived.

**D-85 · 2026-10-14 — A public data update requires 100% required applicable substantive verification; incomplete candidates are held.**

Relayed at 22:47 UTC: “The data refresh on the site should always show the date of refresh. I want a message every time data is updated to show the details. I don’t want incomplete refreshes. We need to set goal on refreshes so that they are always updated. Site update should only get marked as updated when 100%.” Last complete refresh, latest attempt, source reporting periods and app deployment are distinct. A failed retry does not renew successful verification dates. Verified no-change may count; HTTP success alone does not. Missing/failed fields cannot become inapplicable or undisclosed to improve coverage. Disclosure-status answers and genuine exclusions require explicit reviewed contract entries and substantive proof. No historical 100% refresh is verified: the public complete-refresh ledger starts unestablished. Partial changes and exception receipts are preserved in scratch; active data/date are restored after runner failure; no incomplete status-only publication is allowed. Parent handles per-update notifications after exact deployment/receipt verification, and separate blocker notifications. No new scheduler, credentials, permission expansion or production release is authorized by this rule alone.


**D-86 · 2026-10-14 — Separate app-only truthful-status release from complete data publication.**

Owner amendment relayed by Krypton: 100% is the gate for marking/publishing a refreshed data snapshot, not a requirement to block every code build indefinitely. Preserve the currently published production data and periods byte-for-byte; publish truthful complete/attempt/app status independently. No historical 100% refresh is established. The legacy production renderer/data is preserved with a full immutable data-file manifest. Preview's current candidate remains explicitly diagnostic; it is not silently rolled back. Production build excludes diagnostic candidate artifacts, even if the local preview flag is set. Autonomous data publication still runs the independent completeness gate. Failed-attempt receipt is available separately and omits unpublished candidate financial values. A future certified tracker snapshot activates only after every required applicable claim is substantively verified, without denominator gaming or self-certification. This does not authorize credential expansion, new platforms or scheduling changes.


**D-87 · 2026-10-14 — Owner authorizes finishing app-only production rollout; data snapshot remains unchanged.**

Krypton explicitly directs: “Continue to finish the authorized app-only production rollout: push and verify the browser-dispatch fix, deploy the truthful status UI with all 38 production data files and reporting dates unchanged, then independently check the public production endpoint and record its deployment SHA, data hashes, date labels, and test results.” No new access, credentials, scheduling or security settings. The exact final preview `f053a78e330be35f45840a4eb5b6db37b7fafa55` was Ready, rendered/inspected and had green hosted web CI. Normal clean fast-forward preview -> main with PROMOTE=1 passed the installed app/data guard. Production became Ready at 23:52:52 UTC, deployment `dpl_D4CpfWhcE24S42Q1HkK6YGKbEsJY`. Live release/attempt receipts and all 38 hashes independently match original production data; dataUpdated remains false and complete refresh is unestablished. The incomplete candidate remains diagnostic and its data gate is still closed. This is an app status rollout, not a completed data refresh. Legacy rollback/reference deployment remains `dpl_9mjdUV7fWSSgBrmSPuUbv4ekRUeg`; no rollback occurred.

**D-88 · 2026-10-15 — Data updates auto-promote to production; freshness cadence to be set in AUTO-002.**

Owner, in the claude.ai session reviewing SEC-MARKET-AUTO-002 v0.2: "i want auto-updates. also think updates should be fresh like multiple per day." Certified, data-only updates reach `main` without a human step, through the separate gated promotion job the council specified (allowlisted data diff, sanity bounds, preview Ready, soak). Cadence is pending the proposal's recommendation. Code and site changes still move to `main` only by owner promotion.

**D-89 · 2026-10-15 — Certified scope is the SEC filers, fixed by source class (AUTO-002 Option A).**

Owner: "go with council recommendations." The certified tier is the tracked SEC filers, set before results are known. Other suppliers show their own last-verified dates outside the certified snapshot. Method page states this. Certified count is derived from the filer list. D-85's 100% rule applies to the certified tier.

**D-90 · 2026-10-15 — Named byline with an interests statement on the Method page; supersedes D-80.**

Owner approved a named byline with an explicit independence statement on the Method page, finalized in D-97.

**D-91 · 2026-10-15 — "Signals" become filed events: dated, uniform, rule-listed facts.**

Owner: "approved." Drop the growth-slowdown rule; list officer changes individually; show debt filings with amount and purpose; add late-filing notices. Rules are published with a date and apply to every tracked filer; changes go on the corrections page.

**D-92 · 2026-10-15 — Email capture and digest authorized as one complete workstream.**

Owner: "approved--but let's keep all the email in a single workstream so it all gets applied and built out together. I don't want any loose ends or dependencies that we don't implement." Minimum version per council: double opt-in, plain HTML form post, processor named, digest of verified changes only, no send when the gate fails, list owned by jessepike.dev. The `.claude/rules/constraints.md` line "A database and an email digest are not yet authorized" is updated in that workstream's pull request, for the owner's review.

**D-93 · 2026-10-15 — Weekly signed issue retired; archive kept.** Owner: "yes."

**D-94 · 2026-10-15 — Quarterly signed domain note goes to the backlog (SEC-059).** Owner: "let's backlog / roadmap this. open to idea, but not focused on right now."

**D-95 · 2026-10-15 — Phase 2 AI extraction for private companies deferred.** Owner: "defer."

Resolved in D-98.

**D-96 · 2026-10-15 — Update cadence: check SEC filings every 4 hours; publish only when a tracked filer has a new filing.**

Owner: "confirm yes on all 3 open items." No commit or deploy when nothing changed. The site states the check schedule; an external monitor proves the checks run.

**D-97 · 2026-10-15 — Byline uses the owner's legal name, Jesse Pike.**

Owner: "confirm yes." Krypton stays the name of his agent system, not the site's author identity.

**D-98 · 2026-10-15 — No paid GitHub plan; `main` protection relies on design, recorded as such.**

Owner: "I'd rather not incur additional costs" and "confirm yes." The write-token job runs no third-party code; data reaches `main` only through the separate gated promotion job; owner uses passkey two-factor on GitHub. `main` has no branch protection beyond this.

**D-99 · 2026-10-15 — Security hardening and analytics for securitymarketpulse.com and jessepike.dev.**

Owner: "address those security suggestions" and "setup free web analytics." Vercel Web Analytics was already installed and collecting on both sites; no change needed. Headers (CSP, HSTS includeSubDomains, frame denial, COOP) and security.txt are added on branches. DNS changes (DNSSEC, CAA, email authentication) are made by the owner in Cloudflare from a written record list. Email provider note: jessepike.dev already uses Buttondown for its newsletter, so the email workstream (D-92) defaults to Buttondown rather than Kit, to keep one list.

**D-100 · 2026-10-15 — Phase 0 accepted for build: certified tier verified by re-derivation from SEC data.**

Owner: "yes let's continue" (Phase 0). Built and audited the same night. The certified tier (D-89) is 16 SEC filers × 5 groups; the gate passes 80/80. Wording rule: the site says figures are "re-derived from SEC filings", not "independently verified", until a second oracle exists. Fields the site displays that are not certified are listed in `certifiedContract.json` `notCertified` and must be labelled in Phase 2. Owner also stated passkeys and two-factor are already on GitHub, Vercel and Cloudflare.

**D-101 · 2026-10-16 — Production renders the certified tracker (AUTO-002 Phase 2).**

Owner, after Phase 1 was promoted: "promote. then continue until complete." Read as authority to build, review and ship Phase 2. Production switches from the frozen legacy snapshot (D-86) to the tracker in a new `certified` release mode, gated at build time by `certify-gate.ts --at-certification` (proofs evaluated at their certification time, every displayed claim re-derived from build inputs, no drift). Wall-clock freshness stays with the 4-hour workflow (D-96). The site clock (`runStatus.lastChecked`) moves to the SEC refresh date because the laptop collector is retired. Run-status, diagnostic and coverage panels leave the page; one paragraph states what is certified, the last certified change, and the cadence. Wording follows D-100. Byline and interests statement on the Method page per D-90 and D-97, written without pronouns. Late-filing notices (NT 10-K, NT 10-Q) added as filed events; 8-K Item 2.03 events quote the opening of the filing's own description (D-91). `promote-certified.yml` scheduled daily. `web/published-app` kept unchanged as the legacy record.

**D-102 · 2026-10-16 — Repository cleanup: retired material archived, retired code removed, core documents rewritten.**

Owner: "let's clean this up ... archive what we need to archive ... I want it kind of just slim down". To three follow-up questions: archive retired material and delete only true leftovers ("yes"); change `intent.md` and `.claude/rules/` ("yes you can change"); cut `status.md` to the current state and `BACKLOG.md` to open items, and "keep decision as historical ledger--don't trim." Scope: sec-market only.

- Retired documents moved to `docs/archive/` by era, with an index. `docs/reference/` gains `architecture.md` and `operations.md`.
- Removed: `web/published-app`, root `scripts/` and `workflows/`, the weekly-issue workflows, the app-only and diagnostic build modes, 17 unreachable components and the unused `recharts` dependency. This supersedes D-101's note that `web/published-app` stays.
- `intent.md` revised to v1.5 (text awaiting the owner's confirmation); constraints record D-88 and D-92; this ledger gains the index above.
- One visible change: the RSS line read "Follow published records by RSS: follow by RSS" and now reads "Follow new records by RSS". Every other pixel on all five routes is identical to production at 1440 and 390.

**D-103 · 2026-10-18 — Automatic promotion for every change that passes the checks; the owner reviews only major changes.**

Owner, after the promotion workflow was found to have failed silently since it was scheduled: "i am not willing to promote the site and try to push to get readers until we can show a sustained ability to provide fresh and accurate content ... i need you to focus on resolving these issues", then "We should be able to auto promote. I should only have to review major updates." This widens D-88 and is the owner's approval of the matching `.claude/rules/constraints.md` change.

- `promote.yml` replaces `promote-certified.yml` and runs every 4 hours. It fast-forwards `main` to the newest `preview` commit that, with every commit before it, has soaked on its own clock (6 hours for the refresh bot's data commits, 24 hours otherwise; agent's choice, adjustable) and is not major; then requires the full test suite on that commit, a fresh certification that reproduces the committed data, and a page-structure check against production. The rules and the guard run from main's copy, so a candidate cannot change what judges it. An independent review found eight defects in the first version (soak reset by bot commits, a too-narrow protected list, an overclaimed structure guard, data-only judged by path alone, repeat notifications, a strict trailer match, a deploy-lag false alarm, accuracy-gate false positives); all were fixed before shipping. Known limit: soak uses commit dates.
- Major changes wait for the owner: anything a reader would notice beyond data, adding or removing suppliers or sources, email, secrets or external services, intent, rules, deploy policy, security headers and the promotion rules. Agents mark them `Owner-Review: required`; the workflow also holds protected paths, new secrets and any change to page structure on its own. Held changes and failures each open a GitHub issue.
- Monitoring and accuracy: the freshness probe now also alerts when promotion has not succeeded in 30 hours, certified data has waited 48 hours, or production does not serve `main`. Machine-written event text passes an accuracy gate before it can publish.
- The owner will not promote the site to readers until it shows sustained fresh and accurate operation. The bar for that is open (status.md).

**D-104 · 2026-10-19 — Durable daily collection for the full roster authorized; live activation requires receipts.**

Owner: "the current 74 suppliers, yes ... build for and architect for ... significant expansion"
and "I need the entire site updated and fresh daily." Daily reconciliation is part of every daily
run, not a weekly substitute. No supplier expansion yet. This supersedes D-95's deferral of
private-company extraction for this workstream; D-96's four-hour cadence remains operational
until the replacement passes its cutover gates.

Owner requested low-cost automated execution with explicit budgets, no automatic paid API fallback,
and no automatic infrastructure purchases. Credential creation/copying remains governed by D-83.

Owner: "routine factual updates, publish automatically. Absolutely" and approved separating data
releases from unrelated application changes, with one or two daily batches. Unresolved claims,
failures and missing heartbeats need owner notification; significant changes and scope remain
governed. Owner: "I need you to build this end to end ... run, test it, validate it ... keep resolving
until it's done." This authorizes implementation and validation, not a readiness claim from a plan
or offline tests. The implementation and outstanding live gates are recorded in
[the daily pipeline runbook](docs/active/daily-pipeline/README.md). Existing deployment controls
remain until the concrete preview and operational cutover are reviewed under AGENTS.md.


**D-105 · 2026-10-20 — Continue implementation through verified blockers; direct preview delivery, no PR.**

Owner: "Why did you create a PR? I don't use PRs" and "I gave you instructions to figure shit out."
Owner: "If you have a blocker. If not, I expect you to build this out." The draft PR was closed
unmerged; implementation continues and will be committed directly to preview after the required
checks. This does not waive the existing review of a concrete major preview before production.

Implementation choice within D-104: use the existing private repository's custom
`refs/archive/market-evidence` reference for immutable evidence, excluded from ordinary branch
fetches, and a standalone scheduled Mac/Linux worker with its own official subscription login.
GitHub Git/Actions access works; runner/secret admin scopes are unnecessary for this design.
A real push and pinned fresh restore verified 19,998 files; restored coverage remains degraded at
252/557. A separate GitHub gate reconstructs and tests the exact archived candidate, and an outside
GitHub job monitors the local worker and actual production receipts. These last two workflows and
the Vercel prebuilt stage/promote/rollback adapter are implemented but not live-accepted yet.

Owner answered "Neither is configured yet" about a persistent subscription worker or scheduled
cloud task, and "Ready to sign in now" for official browser authentication. ChatGPT login and real
inference were verified. Vercel management uses its official browser approval; no token is requested
in chat. Neither the transient cloud checkout nor a dry-run installer establishes an unattended
host. No API fallback, paid infrastructure purchase or login-file transfer to CI is authorized.

Initial collection reached its bounded budget and exposed source-binding, historical backlog and
claim-mapping gaps. Preserve these as failed/pending work. No full-site freshness or autonomous
readiness claim is authorized by a green build or by the successful archive restore.


**D-106 · 2026-10-20 — Official Vercel management login approved; staging verified separately from cutover.**

Owner completed the official browser approval and replied "done." Actual `vercel whoami`
returned `jessepike`; team membership is owner and existing project/deployment reads work.
This supplies the Vercel management access requested under D-104, without a pasted token or
credential transfer to CI. A prebuilt-only preview upload exercised real write permission.
The first live attempt found the project's `web` root-directory requirement; it is fixed and
regression-checked. Production promotion/settings changes remain held behind the concrete major
preview and operational acceptance gates. The initial cloud network block on immutable deployment
URLs subsequently resolved. Exact staged receipt and all 24 static file hashes match; current
production was imported and verified as the immutable rollback baseline. No production alias or
project setting was changed.


**D-107 · 2026-10-20 — Research current Codex Cloud scheduling before requiring a local worker.**

Owner: "Can we use Codex Cloud and set up a scheduled ... session?" and "I want to use my
subscription ... Look at the latest ... features and capabilities in Codex." Treat native scheduled
cloud execution as the preferred hosting option to verify. The fact that an individual development
session ends does not prove a cloud automation scheduler is unavailable. Keep the local installer
as a fallback while checking official current scheduling, subscription, credentials, runtime and
state-retention capabilities. Do not present a local host requirement as an established product limit.


Research outcome for D-107: current official web scheduling, cloud execution, pricing and
execution-mode docs were fetched from learn.chatgpt.com. Web recurring tasks and subscription-backed
cloud coding are supported product capabilities. The local-project keep-computer-on rule does not
establish a universal local-host requirement. Actual schedule creation/environment binding and a
fresh unattended run remain acceptance work; current onboarding tools expose no schedule operation.
See the linked cloud scheduling research for primary sources and exact tests.


Additional current official documentation explicitly describes maintaining ChatGPT-managed auth
on trusted private ephemeral CI runners, with serialized refresh and secure state write-back.
This is another documented option, not proof that current CI is configured and not authorization
to copy credentials under D-83. Business/Enterprise access tokens and Team Tasks have distinct
plan/billing boundaries; they are not assumed to be included in this owner's individual subscription.


**D-108 · 2026-10-20 — Execute the cloud-first route; native agent work must survive sessions.**

Owner: "Go get it done. Go finish ... execute that" after the current Codex Cloud scheduling
research. Continue implementing and testing the subscription-backed cloud route; do not substitute
a local host requirement, a PR or a readiness statement for real operation. A native durable work
queue removes the need to copy a second Codex login into future worker VMs. Extraction and review
use separate contexts, strict imports, persisted reservations and remote lease/CAS protection.
This does not waive D-83 credential governance or approve an unseen major production cutover.
Scheduler creation/publication are UI-only with this toolset; prepare the concrete tested task
prompts and require real scheduler identities/timed-run receipts before claiming activation.


**Operational finding · 2026-10-21 — Owner's screenshot disproves the native scheduler handoff.**

The owner supplied the attempted scheduler's response: it "cannot bind jessepike/sec-market and
 the published Codex Cloud environment or guarantee a fresh cloud chat for every run" and
"Neither task was saved or run." This is a report from that attempted scheduler, not an
owner-authored permission change. Record the handoff as failed and do not send the owner through
it again. Prior official documentation established scheduling and cloud execution separately;
it did not establish that this scheduler can combine them. Prepare and test the documented
trusted-private CI alternative while retaining D-83's explicit action-time credential boundary.
No new account login, token creation, credential transfer, spending increase or production cutover
is authorized by the screenshot itself. Existing task authorization still covers implementation,
credential-free hosting tests, source validation and direct preview delivery without a PR.


**D-109 · 2026-10-21 — Dedicated private CI credential setup explicitly approved.**

Owner, responding to the concrete request for a dedicated Codex subscription login, repo-only
GitHub secret writer and durable Vercel publisher authorization: "Yeah, she have my approval.
We need to get this done." This is the action-time approval required by D-83 for that defined
credential setup. Do not ask again for the same approval. Use protected secret entry and official
browser/device sign-in; never request credentials in chat or copy a concurrently used local/
development login. The owner supplies the repo-restricted secret writer in GitHub's protected UI;
the bootstrap runner creates and persists its own dedicated account login. Verify secure refresh
write-back and a fresh-runner restore before scheduling work. The existing no-purchase/no-API-fallback,
source scope and concrete major production-cutover controls remain; this approval does not itself
assert account setup, full coverage or production readiness.


**Operational record · 2026-10-21 — Owner completed protected credential entry.**

Owner: "signed in", then "vercel saved. both have no expiration. this is not a critical info
site." Official dedicated Codex runner sign-in and its real subscription probe passed; the corrected
fresh-runner explicit managed refresh confirmed actual rotation and protected write-back in
39701323872. Record GitHub writer/Vercel token expiration as owner-reported none. Continue the
approved durable publisher tests without requesting credential approval or imposing a new
expiration requirement. No new API billing, service purchase or unseen production cutover follows
from this operational update.


**D-110 · 2026-10-23 — Reviewed daily fact pipeline activation and verification approved.**

Owner: "Approve activation and verification". Approval was given October 22 Pacific time for the
concrete reviewed daily-facts cutover and its verification, including the controlled rollback to the
retained previously served deployment and restoration of the newly accepted immutable release.
Use private GitHub Actions and the existing Vercel project; no pull request, infrastructure purchase,
paid model API fallback or Codex Cloud scheduler is part of this activation.

This authorizes replacing the legacy certified-refresh and automatic branch-promotion publication
paths with bounded daily collection, an independent main gate, exact-artifact staged production,
live acknowledgement, failure alerts and the controlled acceptance drill. Preserve complete SEC
certification, individual changed-fact evidence gates, honest task/field freshness and general
coverage gaps. It does not authorize supplier expansion or machine-written judgments.

Actual scheduled source work remains an initial publication condition. A verified GitHub callback
from that source can start publication; a waiting initial hold consumes no gate attempt. Temporary
date-bound acceptance retries may verify and reuse a prior genuine scheduled collection without
resetting counters or renewing source timestamps. Existing spent or conservatively reserved capacity
remains charged. Do not infer completion from approval, a passing build or a staged deployment.
Retain actual scheduled, production, rollback/restoration and monitoring receipts in the
[activation record](docs/active/daily-pipeline/activation-2026-10-23.md). Sustained operation and
full source coverage remain separate open acceptance work.


**Operational record · 2026-10-23 — First scheduled daily release and controlled restoration verified.**

Actual scheduled main collector `39946689429` completed 121/557 required source checks with
`executionCompleted: true`, `complete: false` and zero model calls. Its genuine-source publisher
callback `39947099729` passed independent main gate `39947450834` and published sequence 1,
release `2e17a786a85e46406df0cdc10da99819dd20f3f6b385f5acc328e51a7a4ec390`, on application
`7bd94ec77e99462c068f254e134235a894585cbb`. Controlled drill `39947974279` acknowledged the
retained baseline and restored current production at 11:46 UTC, verifying current static bytes
while preserving the accepted production head. The legacy baseline's lack of a full original byte
inventory stays explicit in that receipt.

Regular scheduled publisher `39948978666` confirmed no new release was needed. Repeat collector
`39954446259` verified scheduled source reuse without renewing source timestamps. Independent
scheduled monitor `39950995198` retains only explicit incomplete-coverage and 28-review-queue
reasons; execution issues 8 and 9 closed on recovery, while coverage issue 10 remains open.
This is first-cycle activation evidence, not sustained operation or full source coverage.

October 23's independent-gate allowance is 2/2 spent. Keep main frozen at the accepted application
revision; documentation can advance on preview. Temporary date-guarded crons and the one-time
drill guard stay in place until the next regular code promotion. No budget was reset, and no PR,
purchase or paid API fallback was used. Archive pins and receipts are retained in the
[activation record](docs/active/daily-pipeline/activation-2026-10-23.md).


**D-111 · 2026-10-23 — Repair current operation before expanding coverage or building search.**

Owner: "Now finish the coverage gaps. Why are only 121 of 557 checks passing? Fix what you can
within the existing limits and tell me what actually needs my input. set this as a goal."
The thread goal is active. The owner also requested an evaluation rubric for durability, accuracy
and value, and clarified: "Right now, I need to focus on getting what we have there today working
consistently and durable and accurate and fresh. Then I need to expand coverage. We need to build
a search capability, etc."

Prioritize existing-source reliability, preserved evidence and queues, accurate claim handling,
honest freshness and actual runtime proof. Retain all declared missing obligations and their
denominators while separating current-operation work from later expansion. Preserve charged
allowances; do not buy capacity, use paid model APIs or reset a reservation to manufacture a pass.
No change to intent, supplier roster, public judgments or secret authority follows from this work.

The owner reports: "No, it hasn't helped with anything yet. There is not one yet." Reader value
is unmeasured. Use separate evidence-bound measures for durability, accuracy, freshness, coverage
and value; an operational pass must not conceal a failed continuity check or unmeasured use.
Factual extraction and source/date validation holds are agent work, not automatic owner decisions.
Search is later work. See the [recovery plan](docs/active/daily-pipeline/coverage-recovery-plan-2026-10-23.md).

**D-112 · 2026-10-24 — Separate daily freshness and historical review.**

The owner selected: "Separate daily freshness and historical review (recommended)" in response
to the [coverage-policy proposal](docs/active/daily-pipeline/accuracy/history-and-daily-coverage-decision-2026-10-24.md).
The independent inventory proves the existing whole-history freshness requirement needs at least
7,420.8 article requests per day, above the unchanged 5,500 ceiling before other required work.

Implement the accepted separation: fresh complete source discovery, visible progress and holds for
new/changed/undated document processing, and separately measured historical review. Preserve the
74 suppliers, all 557 source obligations, all retained URLs and original source/review dates.
A historical proof may replay at its original admission time; replay cannot renew its transport
date or imply that the old article was recently retrieved. A fresh index cannot establish that
every current event was found or every underlying record is accurate.

Version the changed policy and its baseline explicitly; preserve historical 121/557 and 244/557
reports under their original definitions. Existing primary-source admission, independent review,
complete SEC certification, publication checks, charged limits and existing infrastructure remain.
No new spending, service, API billing fallback, refund, supplier removal or unknown-as-pass follows.
The existing activation approval remains in force; new policy operation still needs actual
scheduled-run and production evidence. Reader value remains unmeasured.

**D-123 · 2026-11-01 — Bounded trial stop approval retained.**

Owner: “Approve the $0.30 trial limit. Keep the five-cent daily cap and keep going until an actual scheduled run updates production. Don’t stop at local tests.” The existing single $1 planning allowance is unchanged. Retain failed/unknown work, original charges and reservations. The saved [approval record](docs/active/daily-pipeline/vercel-built-in-auth-2026-10-30/trial-stop-approval-2026-11-01.json) preserves the exact bounded correction scope; it is not general retry authority or a provider hard cap. Fresh November 2 accounting forecasts $0.363698081765 including retained reservations, above $0.30, so no further paid trial action is admissible. Earlier runtime-research decisions and inert source remain preserved in the separate managed-runtime worktree; this delivery does not adopt or activate that code.

**D-124 · 2026-11-02 — Company search and runner reductions authorized; paid trial remains stopped.**

Owner: “Keep going. Reduce GitHub runner usage, verify the next scheduled Basic build updates production, and check the actual full-day cost stays under five cents. Keep the paid trial stopped. we also need to get a search capability into the app so that users can search for a company.”

Implement client-side company search against existing names, tickers and registered aliases, opening the existing sourced records. Broader event/evidence search and ownership navigation remain backlog work. Reduce repeated operational tests only after verified CI for the exact clean code; preserve runtime validation and a full-suite fallback on uncertainty. Keep daily collection, publication completion callbacks, one daily recovery timer and independent active alerts. Skip the obsolete legacy monitor job only after an explicit strict retirement read; unknown output keeps its fallback.

November 2's actual scheduled collector, independent gate and Basic production release passed, with all 52 public files matched and the actual Basic build charged $0.007. Today's partial $0.01134 subtotal is not a complete-day pass. November 1 exceeded five cents. Preserve the $0.05 normal daily limit, the stopped paid trial, existing secrets and the standard preview-to-main exact-artifact route. This implementation request does not substitute for owner review of the visible Preview under AGENTS.md. No intent, new roster, database, service, API billing fallback, paid overage or Codex Cloud dependency is added. Canonical personal-platform standards read at ff32b0055293e4fb3bce550bade4652cc2ee1aa3, T2 Important, Public reader data/Internal evidence/Confidential credentials.
**D-125 · 2026-11-02 — Keep company search visible and continue runner reductions.**

In response to the tested company-search Preview and production runner-reduction review, the owner said:

> let's make the search bar available/visible constantly. go ahead and continue runner reductions. I am unclear on the status of automations, runners, services, and costs associated. need details here

Apply that specific refinement to the existing company-search field: render it in the opening header without an expand/collapse action, preserving matching, sourced records, keyboard behavior and phone use. Continue the reviewed runner reductions and the existing Preview/main/exact-artifact release checks. This is the owner's review response and requested UI revision within D-124, not a request to restart activation approval. The shared operating inventory must separate running production, proposed reductions, manual probes, monitors and stopped trials, and disclose existing subscription fees alongside project usage.

No new service, purchase, paid model API, Codex Cloud dependency, source-policy adoption or trial restart follows. The $0.05 normal daily operating limit and stopped $0.30 trial remain. A partial subtotal does not prove a complete-day limit or a provider hard cap. The later full-cycle export discloses earlier reader build costs separately from the October 30 bounded-trial window; no prior charges or reservations are erased.

**D-126 · 2026-11-03 — Allow the bounded CI AI step at T2 under the platform standard.**

Market Pulse publishing is T2, and its AI step runs Codex CLI in GitHub Actions under strict gates. Standard v0.7 allows scheduled T2 agent jobs when all three hold: a failed model run cannot publish anything wrong, an alert outside the job's platform fires on failure or expired auth, and the CI auth secret is scoped to that one job only. Market meets the first through its publication gate and the third through its single CI secret. The second, an outside failure and auth-expiry alert, is tracked next. The API-key fallback stays deferred (`apiFallback: false`) and needs its own decision record.

**D-127 · 2026-11-03 — Vercel Cron becomes the daily clock; GitHub's schedule stays as a backup.**

Owner: “let's use vercel for cron jobs.” Earlier in the same review: “I just want to be cautious of just adding another new provider into the mix.”

Measured reason: the collector is scheduled for 05:17 UTC, but its scheduled runs started between 10:37 and 13:32 UTC (October 26 to November 3). GitHub documents that scheduled runs can be delayed or dropped under load. A Vercel Cron in a separate small Vercel project (`ops/timer`, on the existing Pro plan, no new provider) starts the collector through `workflow_dispatch` with `timer=true`. The collector, publisher callback, watchdog and rollback-drill clocks now accept that titled timer dispatch as well as the GitHub schedule (`ops/ci/timer.py`). Plain manual dispatches still never count as the daily timer. GitHub keeps `17 5` plus a `47 9` backup. Every timer start skips once a timer collection already succeeded that UTC day. The same Vercel project runs an independent watchdog every six hours. It alerts the owner through one assigned GitHub issue when the published `daily-coverage.json` is older than 30 hours or unreadable, when the latest daily collector run failed or never started, or when the ChatGPT login has expired. The collector marks an expired login with a `chatgpt-login` job annotation. The issue closes itself on recovery. This satisfies the outside-alert condition for subscription-funded jobs (D-126), and it works even when GitHub Actions is blocked.

Credential: this approval covers one new credential stored only in that Vercel project. It is a private GitHub App installed on `jessepike/sec-market` alone, with Actions read/write, Checks read, Issues read/write and Metadata read. Its tokens last one hour. Under D-83 the owner creates it. A GitHub App is used instead of a personal token because GitHub does not notify you of issues your own token opens. Threat Pulse may reuse the same code in its own Vercel project with its own app installation. Credentials and data are never shared between sites. Analysis: [pipeline host review](https://claude.ai/artifact/SoRkXaoaJ3yZ7XSAwwhoZt).

**D-128 · 2026-11-03 — API-key fallback for model calls deferred to the backlog.**

The existing CI model route stays primary within the budget ceiling. `apiFallback: false` and `maxAdditionalMonthlyUsd: 0` in `contracts/market.json` stay unchanged. The design is recorded as SEC-075. Building it later needs its own owner decision. That decision must name OpenAI API billing as a new paid vendor relationship and the API key as a new credential under D-83.

**D-129 · 2026-11-03 — GitHub Actions budget set at $5 a month.**

The owner set the GitHub Actions spending budget at $5 a month and asked that it be monitored. The
account had no payment method before, which likely explains why every workflow stopped from October
28 to 31 (not confirmed). Actions minutes are shared with the owner's other sites, including
securitythreatpulse.com. New scheduled work must fit inside this budget; the forecast of about 59
Linux minutes a day for this site is not yet measured over a month. Recorded from the owner's
direction in the project conversation; exact wording was not captured in the repo.

**D-130 · 2026-11-03 — Backlog cut: a 12-month history window.**

Approved by the owner in the November 3 project review: cut the historical review backlog rather
than work through about 11,600 old documents. Documents older than 12 months are archived and counted outside the
processing denominator; a supplier-mention check runs before any model call. The policy lives in
`contracts/history-window.json` (365 days, 80 fetch-only audit slots per source) so the pinned
contract digest does not move. Every receipt records the policy's digest and values; deleting the
file turns the cut off. The public "N of M reviewed" lines add "N archived as older than 12 months".
Commits 1356dd9 and 9f914bd; plan: https://claude.ai/artifact/Y9j74zYsvEWWeMxMrYocwj.

**D-131 · 2026-11-03 — Supplier coverage page.**

Owner direction (November 3): the site shows the data and makes no subjective labels, and a supplier
coverage page lists the 74 covered suppliers and their tier. `/coverage/` shipped (commit 64f75a8)
with four tiers derived from each supplier's data, never hand-set: revenue checked against SEC
filings (16), company-reported results (2), funding and company statements (22), ownership and
events only (34). It added a "Coverage" header link.

**D-132 · 2026-11-03 — Optiv source-link correction approved and queued.**

The first scored extraction eval (recall 95.8%, precision 45.1%, extraction step only) checked two
disputed site dates. Optiv's 2026-05-08 closing date is right, but the record cites the March 16
announcement instead of the May 8 closing release. The owner approved the correction. It needs the
closing release registered as a citation source in the locked contract and a real run to admit it,
so it waits for the next accepted contract change (BACKLOG SEC-076). Report:
[extraction-eval.md](docs/active/daily-pipeline/evaluations/2026-11-03/extraction-eval.md).

**D-133 · 2026-11-04 — Remove the unused alternative runtimes and the legacy workflows.**

Asked "Delete the unused alternative runtimes and the two disabled legacy workflows?", the owner
chose "Delete them". Removed: `ops/cloud/` (Codex Cloud task runner and spec), `ops/worker/` (local
Mac worker), `ops/archive/` and `ops/watchdog/worker.mjs` with their `wrangler.jsonc` (Cloudflare
store and watchdog), their test `web/tests/pipeline-ops.test.mjs`, and the disabled
`.github/workflows/promote.yml` and `certified-refresh.yml`. One file was still in production use:
`ops/cloud/run.py` is the collector's session runtime (restore, lease, checkpoint), loaded by
`ops/ci/collect.py`. It moved unchanged apart from its docstring to `ops/ci/session_runtime.py`.
Dated documents and receipts that mention the removed paths are left as written.

**D-134 · 2026-11-04 — intent.md and the hard rules updated to the daily route.**

Asked whether to update intent.md and `.claude/rules/constraints.md`, which still described the
retired four-hour refresh and `promote.yml`, the owner said: "yes". intent.md's "Current product
direction" line and the D-88 authorization line in the rules now describe the daily collector, the
independent release gate and the approved fast-forward of `main`. Purpose, readers and boundaries
are unchanged. intent.md stays at v1.5, `proposed`; its acceptance is a separate owner step.

**D-135 · 2026-11-04 — Intent v1.5 accepted.**

Asked "should I also mark intent v1.5 as accepted?" (its text was brought current under D-134), the
owner said: "yes". `SEC-MARKET-001` v1.5 is now the accepted governing intent; v1.4 is superseded.

**D-136 · 2026-11-06 — Public company request box feeds a private queue, not an email address.**
The owner, 2026-11-06: "I don't want to get spammed crazy on that. ... what if we had something where
somebody can just enter it in and they hit enter and ... it just goes to a queue." And: "what I
don't want is half done companies there." The site stays a static artifact (no functions in the
release gate), so the endpoint lives in the existing `ops/timer` Vercel project and reuses its GitHub
App, asking GitHub for an issues-only token on each request. No new provider or secret. The site
CSP `connect-src` adds `https://market-pipeline-timer.vercel.app`. Requests land in one private
issue; nothing publishes from a request, and the owner decides what to add. The alternative, a new
isolated GitHub App, was offered to the owner as a choice on 2026-11-06; this entry records the
recommended option, which is what was built (SEC-081).


**D-137 · 2026-11-06 — Owner confirms the request box reuses the timer's GitHub App.**
Asked "Which credential should the company request box use?", the owner chose "Reuse the timer's
GitHub App". This confirms the design built under D-136: no new app or secret, and each request
token is limited to issues.

**D-138 · 2026-11-06 — Eight suppliers onboard through a preview-only gate.**

Owner: "companies to add: cyera, secuvy, straiker, F5, akamai, lumos, aikido, 7ai, rubrik, cohesity,
skyflow" and "what I don't want is half done companies there. So let's be creative here and think
of a good low friction, but high value way to do that." On the decision card the owner chose "Build
the onboarding gate". Cyera, Rubrik and Cohesity were already covered. The other eight (F5, Akamai,
Aikido, 7AI, Straiker, Lumos, Skyflow, Secuvy) have sourced seed records in
`web/src/data/tracker/onboarding.json`, shown on Vercel preview builds only in a "Being onboarded"
section of `/coverage/`. The production build is pixel-identical to before. A supplier goes live only
after a contract transition adds it to the daily pipeline and it passes three clean daily runs.
Adding one supplier to `contracts/market.json` was measured to fail 40 of 1,064 `ops/ci` tests and the
collector's Q4 seeding path, so the transition (SEC-083) is reusable and ships after the collection
timeout fix. Plan: [coverage-expansion-2026-11-06.md](docs/active/coverage-expansion-2026-11-06.md).
**D-139 · 2026-11-06 — Agent access: data files, Markdown views and an open license.**
The owner, 2026-11-06: "I want this site to be agent accessible, like highly agents accessible."
Shown a recommendation (build-time files, then one page per company, an MCP server only if usage
shows demand; no Cloudflare), the owner said: "yes to both. And then, yeah, let's go with your
recommendations there." "Both" answers two questions: the data and pages are licensed CC BY 4.0,
and AI training is allowed (`Content-Signal: search=yes, ai-input=yes, ai-train=yes` in robots.txt).
Built: `/data/` page, `/llms.txt`, `/index.md`, `/data/index.md`, `/tracker.csv`, `/events.json`,
`/events.csv`, a `certified` flag and source dates on every tracker figure, license fields in the
JSON, Dataset JSON-LD on `/data/`, and Link headers. All are generated at build from the same data
the page renders; nothing adds a function, a scheduled job or a provider. Next: per-company pages.

**D-140 · 2026-11-06 — Startup discovery returns as a weekly funding-rounds feed.**
Asked whether startup tracking had been lost, the owner was shown that the August startup source
catalog (D-28 to D-30) never became a collector and did not survive the October 14 restart. Offered
a weekly funding-rounds feed kept separate from the 74-supplier roster, the owner chose "Yes, build it
in preview" and added: "i think we need some VS site scraping as well." Built: `ops/funding/collect.py`
(stdlib, no model calls, no secrets, at most 50 fetches) reads the Return on Security "Security,
Funded" list and publishes a round only when the source it links to names the company and states the
same amount; rounds without an amount are held. It also records companies newly listed on five
cyber-specialist investor portfolio pages (SYN, Forgepoint, Team8, Cyberstarts, YL Ventures); the
first read is a baseline. SecurityWeek's feed was dropped after a measured read showed no funding
items. `funding-weekly.yml` runs Mondays 07:41 UTC and commits `web/src/data/funding/feed.json` to
`preview`; it reaches production with the next approved promotion. Shown at `/funding/`. Nothing here
changes the roster; a company joins it only through the owner (D-136, D-138).
Review (2026-11-06): the owner asked for an independent Fable review. Fixed from it: the amount must
be stated in dollars and cannot match inside a larger number; a shortened company name counts only
right before a verb and near the amount; Form D checks only the total amount sold; an unreadable
source is retried for three weeks instead of being held at once; the file changes only when its
content changes, so a quiet week makes no commit; a portfolio read with over a quarter new names is
treated as a page redesign; the page shows the latest 12 weeks. The first feed was rebuilt with
these rules.

**D-141 · 2026-11-06 — The locked source list grows by an additive roster transition (SEC-083).**

Owner, after the collection timeout fix: "I don't want to push stuff off if it doesn't need to be
pushed off. Push it right now. Update it. Fix it." `contracts/market.json` now holds 82 suppliers and
329 sources. `contracts/roster-transition.json` declares exactly what was added to J (`47b9f226…`):
the eight D-138 suppliers with their sources, Check Point's three SEC sources (SEC-080) and the Optiv
May 8 closing release as a citation source (SEC-076). `roster_transition.py` and `.mjs` prove the
current contract inverts to J byte for byte and refuse any other change. Qualification and seeding
authorities still judge J. The correction policy stamp was restamped (`879c4688…`). Onboarding
suppliers are collected like the other 74, but their daily events and evidence stay off every page and
export until they graduate. The first collection under the new contract re-reviews current-window
documents once, because document caches are keyed by the contract. The watchdog and publisher will
report the contract change until that first collection completes.


**D-142 · 2026-11-06 — The site shows no supplier, domain or certified-filer count in its page text.**

Owner: "still showing # suppliers. i thought we decided to remove this because it would be a moving
target." No earlier decision was recorded; this entry makes it one. The homepage line "N suppliers · N
domains · N SEC filers certified" is removed, and so are the counts in the company search help, "What
this site covers" and the method page's coverage note. The `/coverage/` list stays. Counts that agents
read in `/data/` exports and in operational run status stay, because they are computed from the
roster.

**D-143 · 2026-11-06 — The pipeline watchdog alerts on regressions only.**

Owner: "Sure, go ahead with regressions only." Issue #10 could never clear, because D-112 counts all
557 source obligations and 254 of them come from source families that were never registered, plus a
review backlog that cannot drain. The watchdog now raises its alert only for change: coverage overdue,
a source outside `ops/watchdog/known-gaps.json` failing on two daily runs in a row, review stalled, or
unreadable inputs. Known gaps are listed in the issue body as tracked, not alerting, and stay in
BACKLOG SEC-071 and SEC-072. Remove an entry from the list once its source collects again.

**D-144 · 2026-11-06 — Cyber resilience is its own domain.**

Owner chose "Own domain: Cyber resilience" when asked where cyber resilience companies should live.
Rubrik, Commvault, Cohesity and Veeam move from Data security to a new 13th domain, Cyber resilience
(backup, recovery and ransomware recovery). Data security keeps Varonis, Cyera and BigID. The pinned
supplier originals and `contracts/market.json` keep `domainIds: ["data"]` so the correction and
certification checks are unchanged; pages and exports read domains through `displayDomainIds`
(`web/src/data/tracker/domains.ts`). The contract's domainIds follow at its next transition.

**D-145 · 2026-11-07 — Akamai shows both revenue figures, each labeled.**
Owner chose "Both, clearly labeled" on the decision card. When Akamai graduates from onboarding, its
page shows total company revenue, re-derived from SEC filings and labeled as company revenue, and
security revenue, labeled as company-reported from its earnings release. This overrides the earlier
exclusion of Akamai from `edgarRegistry.ts` (total revenue is not a security figure), provided the
label makes the scope clear. It applies at graduation (SEC-083).

**D-146 · 2026-11-07 — Fuller application and AI security coverage; private companies listed in every domain card.**
Owner said "Yes" to three proposals in the "Strengthen application and AI security coverage" thread:
(1) add Checkmarx, Black Duck, Semgrep and Endor Labs to Application security (Aikido is already
onboarding, D-138), and Noma Security to AI security; (2) define AI security as "security for how
organizations use, build and run AI", in three sub-areas: AI usage control, AI application and model
protection, AI agent security; (3) show private, acquired and segment companies as rows without
bars, with their latest funding, ownership or deal and their latest event, and drop Palo Alto
Networks' revenue bar from AI security (it is listed there for buying Protect AI). AI security shows
no revenue bars at all (`revenueBars: false` in `domains.ts`), because no public company sells only
AI security. The five companies ride the same additive roster transition (SEC-083): 87 suppliers.
The same transition drops `checkpoint-sase:sec_facts` and `:sec_submissions` (20-F filer, agreed with
SEC-080). Not done here: the contract's domainIds for cyber resilience (D-144), because the additive
transition only adds rows; that needs its own transition. Rejected for now: tagging F5 and Akamai into
Application security, because most of their revenue is not application security.

**D-147 · 2026-11-09 — The front page states the fact; filing boilerplate is out; core first.**
After the reader-value review the owner said: "I don't want filing boilerplate", "I want to get the
basic core functionality sharp", and of the "my vendors" follow view, "I like that idea, but I don't
want to work on that just yet". Decided: (1) feed lines state what happened (revenue and growth for
results, the deal with its later filing steps as one entry, the named person for leadership); an SEC
notice that carries no person, amount or deal is not a feed entry and stays on the company pages and
in `/filings.csv`; (2) the tiles count the entries the feed lists; (3) growth rows show revenue size
and the growth trend, and All domains opens with growth against free cash flow margin; (4) rows
without SEC figures show how old their newest dated fact is. Every value is a reported or re-derived
figure; no label, rank or reading is added (D-76). Deferred: the "my vendors" view and events feed,
a 12-quarter SEC series, and domain pages.

**D-148 · 2026-11-09 — Make the AI step and the evidence archive efficient; one SQLite index file is allowed.**

Owner: "These AI calls, are these all needed? Do we need like reasoning models for this, or can we use like System 1 models?" and "I don't know what all of these 100,000 files are. Like, should we move to a database?" The owner then chose "All five steps" on the decision card "Approve the efficiency plan for the AI step and the archive?" The card's text for that option: "Rules first, smaller model after an accuracy test, limit test, one SQLite index file in the private repo, rehearsal. Lifts the no-database rule for that one file. $0 added."

Measured the same day from the evidence archive: 113,803 files (37,550 page copies, about 76,000 bookkeeping receipts, 87 facts, of which 29 came from the AI step and 58 from SEC filings by rule). The AI step runs the Codex default model with no model chosen, at least two calls a page, under our own 80-call setting. Of 193 pages the AI fully checked, 21 produced facts, 71 produced held claims and 101 were empty. A web-address keyword rule missed 5 of 15 fact pages, so it may order the queue but must not exclude pages. A page-text keyword rule kept all 92 fact or held pages and dropped 29 of 101 empty ones.

Decided, in order: (1) rules order the queue and drop pages with no business words; (2) a smaller model does the first pass on the same ChatGPT login, after an accuracy test on the 193 checked pages, and the stronger model keeps the independent check; (3) a one-day test at 240 calls to find the real allowance; (4) the bookkeeping receipts move into one SQLite index file kept in the private evidence repo, which is the only exception to "no database": no hosted database and no new service; (5) a rehearsal of the daily run before promotion, and a retry of failed runs. The paid Claude Haiku API route was costed and not chosen; D-128 stands. The owner also said to finish the open implementations first and decide on a feature pause afterward.

**D-149 · 2026-11-10 — The repository goes public; evidence and issues move to a private repository.**
The owner asked "I'm thinking public is just fine. thoughts? or is there some IP here to consider?",
then after the audit: "let's move that evidence archive and let's get those issues off. I don't want
those to be part of the public, but I think overall then we can make it public." The owner chose "Go:
private side repo + deploy key" on the card "Approve this route to going public, with one new deploy
key?" (D-83 approval for the key), "Delete logs, keep run records" for the old run logs, and "Include
it and promote now" for the 2026-11-10 promotion. Decided: (1) `refs/archive/market-evidence` lives
in `jessepike/sec-market-private`; runners reach it with the write deploy key secret
`SMP_EVIDENCE_DEPLOY_KEY` (`ops/ci/evidence_key.sh`, `EVIDENCE_REMOTE` in `archive.py`); (2) the
health, company request and improvement-loop issues live there too; the timer writes them through
`ISSUES_REPO`, and workflow alerts are annotations (`pipeline-job`, `pipeline-watchdog`,
`pipeline-observer`) that the timer's health check reads; (3) the `repository.private` guards are
removed, the repository identity, branch and fork checks stay; (4) logs and receipt files of runs
before the cutover are erased, run records stay. Reason: public repositories get free Actions
minutes, which keeps the site inside the owner's $10 a month ceiling. First daily run on the new
route passed 2026-11-10 05:17 UTC.

**D-150 · 2026-11-12 — A self-healing repair loop; gate attempts count per code revision.**
The site did not publish on November 11 and 12. The owner asked "why aren't we developing a loop
around these things to help make site and automation durable?" Decided: (1) a deterministic doctor
on the Vercel timer (`ops/timer/lib/doctor.js`, every 10 minutes) sorts each day into a known case
and takes one bounded step: one extra collection a day, or a capped publisher start; (2) a Claude
scheduled task, "Pipeline repair", fixes the causes the doctor hands on and messages the owner only
for decisions (`docs/reference/repair-loop.md`). Asked what the release allowance is, the owner
accepted the recommendation to keep two gate attempts a day but not count attempts on code that has
since changed on main: "Okay, yeah, let's do your recommendations, but like clearly we need to get
it released." So the gate allows `maxBatchesPerDay` attempts per app revision and twice that in total
each UTC day (`gate_budget_check` in `release.py`); the total also bounds the timer's restart after
each new main commit. The release of November 12's collection came first.

**D-151 · 2026-11-14 — The repair step may promote its own fixes, including job time limits.**
Asked "May the repair loop promote its own fixes to production?", the owner answered "Yes, including
workflow limits". Decided: the Pipeline repair step ships routine code and data fixes through
preview and the approved D-110 promotion without waiting for the owner, and may change job time
limits in `.github/workflows/` within a fixed range (collector up to 120 minutes), marking those
commits `Owner-Review: required`. It never promotes over a red preview CI or gate rehearsal, or
while a gate or publisher runs. Still the owner's: the gate's checks and daily attempt budget, the
certification chain, secrets, content rules and anything a reader would notice.

**D-152 · 2026-11-14 — Newsroom sources for the five companies that had none that worked.**
The owner said of BigID, Claroty, Delinea, Veracode and Barracuda: "take care of that... Handle it",
and asked that Claude decide Barracuda. Decided, additive only: Barracuda is read from its own
newsroom data file on www.barracuda.com (press releases only; third-party coverage is skipped),
not from news aggregators. Delinea adds its sitemap's `/news/` pages; Claroty and Veracode add their
press-release index pages; BigID adds its PR Newswire company page, limited to release paths that
start with `bigid-`. No existing source changed.

**D-153 · 2026-11-17 — Coverage of security solution providers and service firms is planned (no site change yet).**
The owner asked to "do some research, prep, and planning around cybersecurity service companies...
useful to pair with OEM vendors", and scoped it: "public and private... the Presidios, ePlus, WWT,
Guidepoint, etc.. Would also include smaller private boutique service providers such as Xalient,
Epic Cyber". On boutiques: "a lot of times they are domain specific... a Zscaler service provider,
or they specialize in Splunk... use any other public records we can... searches that we can
automate". Asked three questions on 2026-11-17, the owner answered "yes to all the others". Decided:
(1) a boutique is proposed automatically when a vendor already on the site names it (award, program
status, partner release) and goes live when the owner approves it or asks for it; (2) a new domain
named "Security solution providers and services", with no revenue bars; (3) public solution providers
(CDW, Insight, ePlus) are covered identically from their own public filings and releases only, and no
partner link ever comes from non-public partner data. Pairing means announced partner and reseller
links from official public statements, never a machine-rated strength. Each boutique carries
specialist tags (vendors and domains), each backed by a dated source. Still open: whether to read UK
Companies House records. Plan: https://claude.ai/artifact/XuxSaXspCABybYaSbQScf5. Adding suppliers,
the domain and the partnership fact type remain major changes that land on preview for review.

**D-154 · 2026-11-17 — UK Companies House accounts are read for tracked UK firms.**
Asked whether to read UK Companies House records, after being told no key is needed, the owner
answered "Yes". Decided: Phase 1 of D-153 reads the free daily Companies House Accounts Data Product
(iXBRL, no sign-up, no credential) for the company numbers of tracked UK firms only, plus the public
filing history for registered charges. Figures are read from the tagged values without model calls
and labeled as filed annual accounts. No API key is created.

**D-155 · 2026-11-20 — Security solution providers, Phase 1, built on preview.**
The owner said "Build it" on 2026-11-20 for Phase 1 of D-153 and D-154. Built: ten providers join
the additive roster transition as onboarding suppliers (97 suppliers, 429 sources; the contract
still inverts to J): CDW, Insight Enterprises and ePlus (public; total company net sales from the
latest quarterly release, labeled "Total company revenue" as in D-145; SEC sources and
`edgarRegistry.ts` entries added), Presidio, World Wide Technology, GuidePoint Security and Trace3
(ownership and latest dated deal or funding from their own releases), and Xalient, TekStream and
bitsIO (Xalient's FY2024 turnover and loss from its Companies House group accounts). ePlus is
covered exactly like CDW and Insight. The domain "Security solution providers and services" is
defined with two sub-areas and no revenue bars; it stays pending, so pages do not list it, until
three of its companies graduate, and graduation releases them only together. Vendor partner tags
(vendor pairing v1) show on preview only, each a dated statement on a listed vendor's own page:
Splunk's 2026 regional awards (Trace3, bitsIO, TekStream), Zscaler's 2026 Americas awards (CDW,
GuidePoint, Presidio, WWT) and CrowdStrike's 2026 Americas Partner of the Year (GuidePoint). Not
built: SHI, Epic Cyber and Carbon 9 Defense (no source the collector can read) and the Companies
House daily-file reader (SEC-090). Production renders are pixel-identical.

**D-156 · 2026-11-30 — The daily AI budget and collection time double.**
The owner chose "Double budget and time" on 2026-11-30 (decision card: "Double the daily AI reading
budget and give collection more time?"). The AI step had reviewed about 30 to 40 pages a day against
9,112 waiting, so newly covered companies got no facts. Decided: `maxDocumentsPerRun` 40 to 80 and
`maxCallsPerRun` 80 to 160, declared in `contracts/roster-transition.json` as `modelChanges` that
inversion restores, so the contract still inverts to J; the daily collection window rises from 1200
to 2100 seconds within the 120-minute collector job (D-151). The CI model route and public-repo
Actions minutes stay within the existing operating budget, so there is no added spend.
This is D-148 step 3 at double rather than triple the budget; the 240-call test is not run.

**D-157 · 2026-11-30 — Signed mergers from 8-K Item 1.01, and newsroom sources for SEC-only filers.**
The owner asked why a Zscaler acquisition was not on the site. CrowdStrike's agreement to acquire
Zscaler (8-K filed 2026-11-23, items 1.01, 7.01 and 9.01) was missed because the SEC event step read
only items 5.02, 2.01, 1.03, 2.05, 3.01 and 2.03, so a deal showed only at its merger proxy or its
closing, and 13 public filers had no press-release source. Decided without a card (data logic):
an 8-K whose Item 1.01 text reports an Agreement and Plan of Merger becomes an acquisition event
quoting the filing (fb7d566). The owner chose "Yes, add newsroom sources" on 2026-11-30 (decision
card: "Add press-release sources for the 13 SEC-only public companies?"): 12 verified sources join
the additive roster transition (Cloudflare, Commvault, CrowdStrike, Fortinet, Netskope, Okta, Palo
Alto Networks, Qualys, SentinelOne, SailPoint, Tenable, Zscaler), so tuck-in buys that never reach
an 8-K (Zscaler's SquareX, Feb 2026, and Symmetry Systems, May 2026) can be read. Varonis has none:
every Varonis press page refuses automated readers.

**D-158 · 2026-12-01 — RSS items carry their publish date, from the next contract change.**
The collector reads no `pubDate` from RSS items, so all 18 RSS sources are undated and a new release
never counts as current (found while tracing why Trend Micro's Q3 2026 release, in its feed since
2026-11-12, never reached the AI step; SEC-080). Reading the date in place would fail the gate's
replay of archived feeds. The owner chose "Yes, next contract change" on 2026-12-01 (decision card:
"Add RSS publish dates in the next contract change?"): the next accepted contract transition adds a
versioned RSS date mode, like `htmlCompleteness`, for every RSS source. Trend Micro's quarter still
needs its article pages to stop returning 403 to the runner and an automated path to roll the quarter.

**D-159 · 2026-12-01 — Durability rules from the three outside reviews.**
Three outside models (Astra, Gemini 4 Neon, Gemini 4 Carbon) reviewed the pipeline on 2026-12-01
from the same brief. The owner's direction that day: execute and fix the root cause now, not later,
and stop handing the owner steps a thread can do itself. The owner approved the 90-minute rehearsal
limit on a decision card the same day (95f51de). Decided and built (4de32c2, live): (1) proof of
durability is 30 clean days in a row; a clean day has no failed collection, data live by 10:30 UTC,
no failing core check and at least 20 hourly checks on record, and anything less resets the count;
(2) a promotion is refused unless `web.yml` and the gate rehearsal are green and finished on the
exact code (`ops/ci/promotion_preflight.py`), and the owner may override only in their own words
(`PROMOTE_OVER_RED`); (3) a rehearsal cut off by its time limit counts as red; (4) each new problem
gets its own notification, an unfixed one repeats every 12 hours, and normal states (a release in
progress) do not notify; (5) a GitHub-side heartbeat fails, so GitHub emails the owner, if the
alerter goes silent; (6) a failed collection keeps its one doctor retry, because the Nov 30 failure
passed on retry with the same code (runs 46358605548, 46361737326); (7) no outside alert service is
added. The remaining review items are SEC-091. Synthesis:
https://claude.ai/artifact/9bzDVEJBBtXGEViqjga7BL

**D-160 · 2026-12-03 — blog.github.com alternates for GitHub Advanced Security.**
github.blog has answered GitHub runners with a 302 to blog.github.com (same paths) since 2026-12-02, so
`github-advanced-security:official:2` and `:citation:TR-ghas-1` fail with "Unapproved source/redirect
host". Following the owner's execute-now rule (D-159), two additive sources on blog.github.com were
added: `:official:3` (the company-news RSS feed) and `:citation:TR-ghas-1-alt` (each URL returned 200 on
2026-12-03). The transition stays additive and inverts to J; the old sources stay as known gaps.
D-158's RSS date mode changes existing sources, so it is not additive and is not part of this change;
it still waits for its own transition. Promotion waits for the owner's card.

**D-161 · 2026-12-05 — Agent readiness: Markdown at the same address, Markdown 404, split index.md.**
The owner asked (2026-12-05) to fix five agent-readiness findings from an outside audit (score 75/100).
Done without a new service or cost: (1) the release package's static routes, built by
`web/scripts/pipeline/artifacts.py`, now send a page's prebuilt Markdown copy when a request's Accept
header names `text/markdown` (`/`, `/data/`, `/companies/<slug>/`), with `Vary: Accept`, and a missing path
gets `/404.md` with status 404. The gate's route allowlist gains `has`, limited to request-header
conditions. vercel.json rewrites could not do this because Vercel checks files first (D-139 note), so
the Vercel Git preview does not negotiate; production does. (2) `/index.md` is now an index (about 14K
characters) linking `/suppliers.md` and `/events.md`; no value was dropped. (3) `/llms.txt` gains
"When to use this site" and "How to call it". (4) The front page title becomes "Security Market
Pulse: a facts-only security market tracker" and its JSON-LD gains keywords. Search ranking for the
brand still needs outside links, which only the owner can earn.

**D-162 · 2026-12-08 — Add Anomali (security operations).**
The owner asked (2026-12-08): "can we add https://www.anomali.com/ to marketpulse?" Anomali joins
through the additive roster transition (still inverts to J) as a private, venture-backed company in
the security operations domain, with two sources: `anomali:official:1`, its sitemap limited to
`/press/` (the press list at /press-room/press-releases has no feed), and
`anomali:citation:OB-anomali-1`, TechCrunch's 2018-01-17 report of its $40 million Series D led by
Lumia Capital ($96 million raised in total). The round is older than 12 months, so no funding event
is needed. It shows only in the preview onboarding section until one clean daily run plus all checks
graduate it. Correction policy restamped and generated data reset to the base-contract set, as in
D-160.

**D-163 · 2026-12-09 — PR Newswire copies for Black Duck, Trend Micro and Ping Identity.**
The owner chose "Yes, add PR Newswire copies" (2026-12-09) when asked whether to read these three
companies' news from their PR Newswire copies. Their own Cision newsrooms answer the RSS feed but
refuse every article to the collector (HTTP 403), so Black Duck's new CEO (2026-12-03) and Trend
Micro's Q3 results (2026-11-12) never reached the site. Four sources join through the additive
roster transition (still inverts to J): `black-duck:official:3` (/news/black-duck-software/),
`trend-micro:official:3` (/news/trendai/, Trend Micro's releases since its TrendAI rebrand),
`trend-micro:official:4` (/news/trend-micro-incorporated/, earnings) and `ping-identity:official:4`
(/news/ping-identity/). They use the existing strict PR Newswire issuer-page reader
(`prnewswire-issuer-calendar-window-v1`), now wired into daily discovery: it reads the issuer list
newest first until a release older than 30 days proves the window, at most 4 pages. Live issuer
pages accept PR Newswire's late-2026 layout (issuer-path pager links, `&pagesize=25` head links,
col-sm-8 list column); the sealed Cato and Chainguard evidence keeps its exact old layout. Proved
on the live pages in GitHub Actions on 2026-12-09: all four complete on page 1. Old sources stay.
Correction policy restamped and generated data reset to the base-contract set, as in D-160.

**D-164 · 2026-12-10 — TekStream newsroom page.**
TekStream is the one solution provider that did not graduate on 2026-12-09: its site redesign
removed the `/feed/` address (HTTP 404), so no company source answered. One source joins through
the additive roster transition: `tekstream:official:2`, the newsroom page
https://www.tekstream.com/resources/newsroom/ read with the generic press-page reader
(`html_index`, `rel-next-exhaustion-v1`, scope `/resources/newsroom/`, at most 5 pages), seeded with
the newsroom record the onboarding citation already uses. The old feed source stays. This session
could not reach tekstream.com to test the page layout, so the first scheduled run is the test; if
the generic reader cannot parse it, TekStream simply stays onboarding. Correction policy restamped.
Promotion follows the owner's typed go, with D-163.

**D-165 · 2026-12-10 — Preview reaches main by itself when its checks pass.**
The owner asked to cut the latency and friction of approvals ("these excessive approvals are having
a negative impact on project"). Every fix had waited for the owner to type "promote preview <sha> to
main", only because the agents' own safety check refuses a push to main. The owner's words:
"go: promote preview c00b778 to main and add the promote deploy key". `auto-promote.yml`
(`ops/ci/auto_promote.py`) fast-forwards main to preview when preview's web CI and gate rehearsal
are green on the exact code, the certified gate passes and no collector, gate or publisher has run
in the last 25 minutes. It never force-pushes. A major change (`Owner-Review: required`, now only
for the AGENTS.md major list) waits for the owner's own words, as an `Owner-Approved:` trailer or a
line in `docs/release-approvals.md`; a plain yes or a card pick is enough. The publisher's gate,
byte check and automatic rollback are unchanged. A write deploy key, stored only as the Actions
secret `PROMOTE_DEPLOY_KEY`, lets it ship workflow changes too (credential approved by the same go,
D-83). Off switch: repository variable `AUTO_PROMOTE=off`. Supersedes the typed-go step of D-110.

**D-166 · 2026-12-11 — TekStream's founding record at its new address.**
TekStream's site moved its old newsroom articles from `/resources/newsroom/<slug>/` to `/<slug>/`,
so its onboarding seed record (OB-tekstream-1, the July 2011 launch release) now returns HTTP 404
and TekStream cannot graduate. One source joins through the additive roster transition:
`tekstream:citation:OB-tekstream-1-alt`, the same release at
https://www.tekstream.com/new-technology-solutions-company-launches-in-atlanta/. The original
citation stays. Correction policy restamped. Waits for the owner's yes (Owner-Review).

**D-167 · 2026-12-14 — RSS publish dates switched on (D-158), and non-SEC quarters read from PR Newswire.**
Carries out D-158, which the owner approved on 2026-12-01 ("Yes, next contract change"). All 19 RSS
sources gain `rssDates: "rss-pubdate-v1"` in `contracts/market.json`, so each feed item carries its
`pubDate` and a new release counts as current. The transition stays additive and still inverts to J,
because every RSS source is one of the roster's added sources. `separation.py` lets an added date mode
keep the source's retained reviews, since the mode decides what counts as current and not how a
document is judged. Any other change to an RSS source still refuses them. Archived feeds replay
byte for byte, because the replay uses the archived contract, which has no mode. On the 16 RSS feeds
the collector archived on 2026-12-14, both modes return the same links, and every item is dated. The
GitHub blog redirect, Check Point email and TekStream had no body that day. The correction policy
was restamped, and the generated data was reset to the base-contract set, as with D-160, D-162 and
D-163. Only the first live collection shows how many retained RSS documents queue for revalidation
under the AI budget.
The same day, at the coordinator's direction, Trend Micro's quarters are read automatically from the
archived PR Newswire copies of its results releases (source `trend-micro:official:4`). A fixed parser
reads them, the release gate replays the archived bytes, and a dollar conversion uses a cited Fed
H.10 quarter average when one is recorded, or else the company's own conversion. This is the gate
change behind SEC-080; it waits for the owner (Owner-Review).

**D-168 · 2026-12-14 — The Federal Reserve's yen table is a collected source.**
Owner: "Yes, and fetch the Fed rate too" (decision card, 2026-12-14), which also approved 2b3830d and
de671f0 (docs/release-approvals.md). One source joins through the additive roster transition:
`trend-micro:citation:fed-h10-jpy`, the Federal Reserve's H.10 historical table for the yen
(https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm). It is a citation source, so the
collector only fetches and archives it: no model and no facts. The release gate adds the archived
table to its replay manifest, and the results refresh computes each quarter's mean of the published
daily rates from it (`web/src/data/fxRateLogic.ts`), only once the table runs past the quarter's
end. That rate is this site's conversion, labeled as such and kept out of every dollar total and
median. A computed rate is never changed afterwards, a failure keeps the rates already held, and a
hand-entered rate wins for the same quarter. The Fed page was chosen over FRED because FRED did not
answer the collector's request headers on 2026-12-14; the two give the same Q3 2026 average,
159.247 yen per dollar. Correction policy restamped.

**D-169 · 2026-12-16 — The daily collector's job limit is 150 minutes.**
The Dec 15 05:17 collection hit the 120-minute limit in its snapshot and recorded nothing, because
closing work had outgrown its reserve as the archive grew. The repair step reserved the measured
closing work first (01c897a), which cut the 35-minute collection to about 10 to 13 minutes. Asked
"Raise the daily collector's time limit from 120 to 150 minutes?", the owner picked "Yes, 150
minutes". The collector job limit is now 150 minutes and its step 8400 s, so the full D-156 window
fits again. GitHub minutes cost nothing on this public repo. Raises the D-151 collector cap from 120
to 150. The snapshot's daily re-verification of past records was also removed (fb632cf), so the
time actually used should fall.

**D-170 · 2026-12-24 — The daily collection window is 45 minutes.**
On Dec 21, 23 and 24 the 35-minute window (D-156) ran out before 5 or 6 sources; Hiddenlayer and
Mimecast were cut three runs running. The Dec 24 job took 96 of its 150 minutes. The coordinator
made this call within the repair step's D-151 allowance for collector limits; it is not an owner
approval. The window is now 2700 s and the closing reserve 4600 s, which still covers the measured
Dec 12 to 15 worst case of 4529 s. Expected job length about 106 minutes. Set it back by restoring
2100 and 5100 in ops/ci/collect.py and the workflow.

**D-171 · 2026-12-24 — New newsroom addresses for Orca and Snyk.**
Orca's press sitemap, main sitemap and newsroom page now redirect to themselves (HTTP 302 loop), and
Snyk's `sitemap-index.xml` returns HTTP 404, so neither company has had a working news source since
before Dec 18. Checked from the owner's Mac on 2026-12-24. Three sources join through the additive
roster transition. `orca:official:3` is the site's own WordPress press-release listing
(`/wp-json/wp/v2/press-releases`, 101 releases over 2 pages, each with its date), read by the new mode
`orca-wp-press-json-v1`, which is pinned to that one source. `snyk:official:2` is the sitemap that
robots.txt now names (`/sitemap.xml`, 55 news pages). `snyk:official:3` is the news RSS feed
(`/news/feed/`, newest 5 with publish dates). The old sources stay. Barracuda's newsroom data, which
returned 404 to the collector, answers normally from the Mac, so it is unchanged and watched.
Correction policy restamped. Waits for the owner's yes (Owner-Review).

**2026-12-31 — Market Pulse publication repair**

Jesse said “Yeah, go ahead and fix Market Pulse.” This authorizes the two repairs. The owner
still needs to review the preview before production.

Nasdaq filed Form 25-NSE for Varonis on December 28, accession 0001354457-26-001222. Exclude
Varonis from current growth comparisons and keep its supplier page, events and historical SEC
figures. A delisting notice does not establish that SEC reporting ended. Keep all five checks
for each of the 15 remaining companies.

When a proposed event contains wording that the existing editorial checks prohibit, retain
its original evidence and review in the held claims queue. Continue checking other eligible
events. Leave the independent publication checks and daily attempt limits unchanged.

The same 15 companies and five claim groups apply to both the website and the publication
contract. The transition restores the previous SEC cohort only to validate earlier evidence.
The 455 registered sources, including Varonis submissions, stay in the collection inventory.
The collector checks the Varonis filing against the recorded notice before retaining events.
