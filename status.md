---
project: Security Market Pulse
stage: Operate
updated: 2026-12-23
---

# Current state

**Paused on December 23, 2026.** The [V2 prototype checkpoint](docs/active/pulse-2030/PAUSED.md) preserves the local supplier due diligence walkthrough and the last verified code at `13aa614e`. No production changes. Resume when Jesse asks.

[Dec 23 UI review](docs/active/ui-review-2026-12-23/README.md) · Review only · T2 Public · Standards read at `122603304725722f555b1a5030a04b7db98d0b56`.

[Dec 23 reader prototype](docs/active/reader-prototype/README.md) uses the Dec 22 tracker snapshot from preview `9620edfa`. It runs offline for local review. No release.

The [second local prototype](docs/active/pulse-2030/index.html) adds an interactive timeline and an agent entry. [Reader research](docs/active/pulse-2030/reader-research.md) proposes testing acquisition news in renewal reviews.

[Try a first visit](docs/active/pulse-2030/index.html?sample=first#home). Compare suppliers opens an editable public shortlist. Track suppliers starts an empty watchlist. The fictional example compares 15 and 60 days of access with a 45-day move. Select a bar to see the clause. A saved review or watchlist replaces this introduction on the normal homepage.

Compare the returning [Free](docs/active/pulse-2030/index.html?sample=free#home) and [Pro](docs/active/pulse-2030/index.html?sample=pro#home) visits. Both show the same five suppliers, three new records since Dec 7 and a Dec 31 notice deadline. Free opens the calendar. Pro resumes a fictional Okta renewal decision with 30 days of export access for a 45-day move. The homepage reflects saved answers, decisions and later changes that require another look. Switching samples, replaying or reloading resets only the preview.

Compare a [busy day](docs/active/pulse-2030/index.html?sample=portfolio#home) and a [quiet day](docs/active/pulse-2030/index.html?sample=quiet#home) on the same 25-supplier Pro watchlist. The [risk register](docs/active/pulse-2030/index.html?sample=portfolio#watchlists/register) shows 13 fictional open risks across 12 suppliers. Three late mitigations have completion evidence on the quiet day. Five upcoming risk reviews and eight renewals remain visible. The buyer rated Rubrik’s recovery risk High and its service Critical. Switch the register to deadline order to see Okta first. [Try changing ratings](docs/active/pulse-2030/watchlists.md#which-risk-comes-first)

[Compare two fictional contracts](docs/active/pulse-2030/index.html?sample=contracts#diligence/pro/decide/sample-a). The comparison opens five differences or unknowns for review. Read both originals, test the migration target and add specific requests to the editable brief. Replay or reload resets the example. [Walkthrough](docs/active/pulse-2030/shortlist-review.md#compare-both-contracts)

[Try the Pro redline tracker](docs/active/pulse-2030/index.html?sample=contracts#diligence/pro/redlines/sample-a). Four fictional negotiations show an exit counteroffer, a proposed deletion clause, an agreement awaiting a final wording check and a resolved support clause. The decision brief keeps unresolved gaps visible. [Walkthrough](docs/active/pulse-2030/shortlist-review.md#negotiate-a-clause)

[Track a signed agreement](docs/active/pulse-2030/index.html?sample=risks#watchlists). Supplier A’s Pro watchlist shows who accepted a 15-day migration gap, who owns the restore test and when to reassess it before notice. Monitor and Renew use the same record. The private renewal brief includes risks. [Walkthrough](docs/active/pulse-2030/watchlists.md#track-a-risk-after-signing)

The [Pro importer](docs/active/pulse-2030/index.html#diligence/pro/import) accepts nonconfidential examples locally. A reader checks proposed excerpts before applying selected terms to a comparison draft. [Walkthrough and limitations](docs/active/pulse-2030/shortlist-review.md#import-a-draft-agreement)

The separate [admin map](docs/active/pulse-admin/index.html) is a local file outside the reader build. It illustrates publishing with Nov 2 evidence and labeled simulations. It has no live controls. No public site changes or deployment.

Search opens with the slash key. Settings opens suppliers, thresholds or renewal dates. Pulse offers daily activity as a wave or bars by event type. **Reset view** clears filters and returns to the initial scope.

Each [watchlist](docs/active/pulse-2030/watchlists.md) can store a renewal date, auto-renewal terms and a notice period per supplier. Readers can select 30, 60 and 90-day alerts before the calculated notice deadline or renewal date. Notice deadlines appear even when renewal is more than 90 days away. Check the calendar-day calculation against the contract. Alerts appear in the browser only. Contract settings and visit history stay out of agent exports. No background checks or email.

The [Free](docs/active/pulse-2030/index.html#diligence/free/shortlist) and [Pro](docs/active/pulse-2030/index.html#diligence/pro/shortlist) previews now follow one [supplier review](docs/active/pulse-2030/shortlist-review.md) from shortlist to choice, monitoring and renewal. Free tracks changes and dates. Pro keeps the contract comparison, follow-ups, decision and downloadable brief. The fictional May 3 decision leads to a June 15 review. Public suppliers use snapshot evidence and a separate browser watchlist. The $20 monthly price is illustrative. No uploads, payments or notices.

The market opens on a monthly activity trend, with selectable months and an event-type column view. Both partial Decembers are marked. Local review only.

[Supplier watchlists](docs/active/pulse-2030/watchlists.md) let readers preview alert rules on the same snapshot. Settings stay in this browser. No live monitoring or email.

The local Market view compares domains, months and suppliers. The [agent guide](docs/active/pulse-2030/llms.txt) links to a static [market index](docs/active/pulse-2030/market-index.json) with monthly downloads. Readers can open selected events or watchlist alerts in the agent view without sharing list names or thresholds.

The local prototype now compares financials, 30/90/365-day stock returns and open job listings in Market, company pages and supplier watchlists. It includes 16 quarterly histories, 23 stocks and 13 job boards, with observation dates and sources. Multiple threshold rules support whole lists or individual suppliers; paused lists hide matches and retain rules/read history. Settings stay in this browser. The [performance file](docs/active/pulse-2030/performance.json) is linked from the local agent guide. Threshold, data, export and full offline browser checks passed at 1440, 390 and 320 pixels; the final stock-row and peer changes received focused render checks. Local review only; no push or release.

The [Okta supplier review](docs/active/pulse-2030/supplier-review.html) is a separate offline proposal using historical disclosures. Breach reporting remains outside the approved scope.

New here? Start with [REVIEW.md](REVIEW.md). Earlier, longer versions of this page are in Git
history.

## Today (2026-12-02, 16:30 UTC)

- The site is live and updates itself, but it is **not yet durable**. Collections failed on Nov 23,
  Nov 30 and Dec 1; the Dec 2 release was missed. Every incident and its fix:
  [failure-history.md](docs/reference/failure-history.md).
- `main` is at 8a3d574. `preview` is one commit ahead (4ebf924, the doctor now counts a gate cut off
  at its time limit as a failed attempt).
- The Dec 2 collection (107 of 120 minutes) is not published: its gate hit the 90-minute limit and
  used both attempts on that code. The speed fix (3dff905) is on `main`. Live data is from the
  Dec 1 late-evening collection.
- Clean-day count toward the 30-day target is on the "Site health" issue in the private repo.

- Improvement loop 2026-12-20: IL-020 (one company's funding rows on one day count as one round; a
  running total reads "Total funding ... to date") is on `preview` with `Owner-Review: required` and
  waits for the owner's go on the private "Site improvements" issue. Report:
  [2026-12-20.md](docs/active/improvement-loop/2026-12-20.md).

## Biggest risk

Run time grows with the evidence archive, not with the day's work. Gate: 18 minutes on Nov 18, over
90 on Dec 2. Collector: 107 of 120 minutes on Dec 2. The root fix (SEC-091 item 1: verify only
changed files, then the SQLite index from D-148) is not started.

## How it runs

Vercel timer 05:17 UTC starts the collector (GitHub Actions, public repo) → evidence to private
working storage → scheduled AI step (80 pages, 160 calls a day) →
independent release gate on `main` code → publisher stages, checks bytes and promotes. A doctor on
the timer acts every 10 minutes; a Claude repair task runs three times a day. Detail:
[architecture.md](docs/reference/architecture.md), [operations.md](docs/reference/operations.md),
[repair-loop.md](docs/reference/repair-loop.md).

Code: push `preview`; `auto-promote.yml` moves `main` once preview's checks pass (D-165, built
2026-12-10, switched on only after the owner's go). Major changes wait for the owner's approval.

## Reader-visible changes that reached `main` with fix promotions

`preview` is one trunk, so promoting a fix also promotes every feature queued behind it. Three
changes marked `Owner-Review: required` are now on `main`: the 12 newsroom sources (8e24920,
D-157, owner chose yes), the domain-card funding cells (6a54509, IL-008, last recorded as waiting for `go 2`)
and the "bought after the year-ago quarter" note (5308add, IL-010). Security solution providers
Phase 1 (D-155) is on `main` too; its domain stays hidden until three providers graduate. This is
the outside reviews' "fixes and features share one branch" finding, and an open question in
[REVIEW.md](REVIEW.md).

## Agent readiness (2026-12-05, D-161)

On `preview`, waiting for promotion: Markdown at the same address for agents (`Accept:
text/markdown`), a Markdown 404, `/index.md` split into `/suppliers.md` and `/events.md`, a "when to
use" section in `/llms.txt`, and a plainer front page title with JSON-LD keywords. Negotiation lives in
the release package's routes, so it can only be checked on production after the next release.

## Sources and freshness strip (2026-12-08)

On `preview` (ee62b86, `Owner-Review: required`), waiting for the owner's go: a front page panel
that shows, per kind of source, how many registered sources the last daily check read and why the
rest were not. Built from `/daily-coverage.json` only. Idea from the Doomsday Desk review.

## GitHub Actions cleanup (2026-12-14)

Since Dec 11 the only red runs were the freshness probe, alerting on the Check Point blog feed
(`checkpoint-email:official:3`), which is rate limited and collects only some days. It was pruned
from `ops/watchdog/known-gaps.json` on Dec 6 after one good day; it is listed again and entries now
stay until three good daily runs in a row. The source scorecard queues instead of cancelling.
440 old failed or cancelled runs of checks and retired workflows were deleted; failures of the
collector, gate and publisher were kept as the release record.

## Missing news and acquisitions (2026-12-09)

F5's Dec 3 deal to buy Zenity was read by the AI step but held: the date check needs the date
inside the quote or a date tag, and F5 prints it only as "Published December 3, 2026". 396 found
facts were held for date reasons; 54 of the 152 "date not grounded" ones are real dated events
(F5/Zenity, F5/CalypsoAI, Palo Alto Networks/Console, Dragos/Accenture, Cloudflare, Insight notes).
Live since Dec 10: pages with no date tag are dated by the one date they print (extractor 6),
and pages dated inside the 30-day window keep half the daily AI budget. Dec 11 run: the Zenity
page was flagged for a new read but still waited, because a page due for a re-read did not count
as news. Fixed Dec 11: a re-read page dated inside the window now spends the news slice too
(`fresh_news` in engine.py). Earnings figures dated to the period end stay held by design.

## Missed-news check (2026-12-09)

On `preview`, waiting for promotion: `missed-news.yml` compares Google News and Bing News headlines
about every tracked company with the live `/events.json` twice a day, and lists facts held, new pages
unread and newsrooms not read from the evidence archive. Each miss says where it dropped. The health
issue shows it as "No missed news"; the Pipeline repair task acts on it (repair-loop.md step 7).
First pass: 23 stories missing, 8 real facts held, 408 new pages unread, 15 newsrooms out of reading
budget for 10 runs. Detail: [missed-news.md](docs/reference/missed-news.md).

## Merger terms and Trend Micro Q3 (2026-12-13, IL-014, IL-012)

- IL-014 (7c09e8e, `Owner-Review: required`): an 8-K merger agreement now states its consideration
  from the filing's own clause. CrowdStrike/Zscaler will read "Stock: 1.135 CrowdStrike shares per
  Zscaler share" from the next release that runs this code. Both 8-Ks were already in the evidence
  archive (fetched 2026-11-23); fixtures in `web/tests/fixtures/8k-merger`.
- IL-012 (96fda2d): D-158's RSS publish-date mode is built and tested but inert; turning it on is the
  contract transition for the 18 RSS sources. Trend Micro's Q3 release is retained and verified
  (`web/tests/fixtures/trend-micro-release`: quarter ended 2026-09-30, ¥75.3 billion, +9%), but not on
  the site: no path updates revenue for a company that is not an SEC filer, and the release states no
  US dollar net sales figure. The 403 is Cloudflare on the article pages for the runner; the Mac gets
  200. The PR Newswire copies (`trend-micro:official:3`, `:4`) are already registered and reachable.
- 2026-12-14, owner's "Yes to both": 7c09e8e is approved (docs/release-approvals.md). Trend Micro Q3
  now shows "¥75.3 billion (about $473 million at ¥159.25 per $1)", +9% in yen, from the retained
  record in `web/src/data/tracker/companyReported.json`. The rate is the Federal Reserve H.10 Q3
  average (FRED DEXJPUS, retained in `web/tests/fixtures/fx`); the dollar figure is the site's
  conversion and stays out of every dollar total and median. The ARR headline reads "$1.76 billion"
  for Q3 2026 from the same release (80071d2).
- 2026-12-14, D-167, approved by the owner ("Yes, and fetch the Fed rate too"):
  - SEC-080 path (2b3830d). Trend Micro's quarters are read from the archived PR Newswire copies by
    a fixed parser, through the release gate's replay. Nothing changes on the page until Q4 2026.
  - RSS dates on. All 19 RSS sources carry `rssDates`, with the correction policy restamped and the
    generated data reset to the base set (preview data looks old until the first release after
    promotion). The first live collection under it is the only remaining check, in particular how
    much revalidation it queues under the AI budget.
- 2026-12-14, D-168 (same yes): the Fed's H.10 yen table is a collected source
  (`trend-micro:citation:fed-h10-jpy`). The gate replays it and the results refresh computes each
  quarter's average rate from it, so Q4 2026 converts by itself. Rates appear in the generated file
  only after the collector has archived the table under the new contract.

## Open owner decisions

- Email digest inputs (SEC-060).
- Enable GitHub Secret Protection on the public repo (settings page only).
- Whether to turn on branch protection for `main` (today the guard is a local hook).

## Next

1. Get the Dec 2 collection published and confirm the doctor fix on `main`.
2. SEC-091 item 1: bound the evidence archive work.
3. SEC-091 items 2 to 8 ([BACKLOG.md](BACKLOG.md)).
4. Outside review of the system, using [REVIEW.md](REVIEW.md).
