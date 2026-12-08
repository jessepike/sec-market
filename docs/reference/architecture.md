# Architecture (as built)

How Security Market Pulse works on **2 December 2026**, checked against the workflow files, the
Vercel timer code, the contract and the GitHub run history. Where this file and an older document
disagree, this file is current. What the product is for: [product.md](product.md). How to run and
repair it: [operations.md](operations.md). What has broken and why: [failure-history.md](failure-history.md).

## In one paragraph

A static website (Vite and React, prerendered to HTML) is rebuilt once a day from an evidence
archive. Every morning a timer on Vercel starts a collector in GitHub Actions. The collector reads
about 440 registered public sources (SEC EDGAR, company newsrooms, RSS feeds, press-release
pages), saves every page it reads into a private evidence repository, and sends a limited number
of new pages to an AI step (the Codex command-line tool, signed in to the owner's ChatGPT
subscription) that pulls out candidate facts and reviews them. A separate release gate then
rebuilds the whole site from the archived evidence alone, replays every SEC figure against the
archived SEC responses, runs the full test suite, and produces one exact static artifact. The
publisher puts that artifact on Vercel without a domain, checks it byte for byte, then points
securitymarketpulse.com at it. A doctor on the same Vercel timer checks every 10 minutes and takes
one bounded repair step when a known failure happens. Code changes take a separate road: they land
on the `preview` branch, are rehearsed against the real archive, and reach `main` only by a
fast-forward.

## Diagram

```mermaid
flowchart TD
  subgraph Vercel["Vercel project market-pipeline-timer (ops/timer)"]
    T1["/api/dispatch<br/>05:17 UTC daily"]
    T2["/api/doctor<br/>every 10 min"]
    T3["/api/finish-gate<br/>every 10 min"]
    T4["/api/health<br/>hourly :11"]
    T5["/api/watchdog<br/>hourly :41"]
    T6["/api/request<br/>company request box"]
  end

  subgraph GHpublic["GitHub jessepike/sec-market (public)"]
    C["subscription-collector.yml<br/>limit 120 min, collection window 35 min"]
    G["market-release-gate.yml<br/>independent gate, limit 90 min"]
    P["subscription-publisher.yml<br/>stage, verify, promote"]
    R["market-gate-rehearsal.yml<br/>on every code push to preview"]
    W["web.yml<br/>lint, data tests, build, browser tests"]
    H["alerter-heartbeat.yml<br/>4 times a day"]
    F["freshness.yml<br/>every 6 h"]
  end

  subgraph GHprivate["GitHub jessepike/sec-market-private"]
    E[("Evidence archive<br/>refs/archive/market-evidence")]
    I["Issues: #1 company requests,<br/>#2 site improvements, #3 site health"]
  end

  AI["Codex CLI on the owner's ChatGPT login<br/>at most 80 pages and 160 calls a day"]
  SRC["Public sources: SEC EDGAR,<br/>newsrooms, RSS, press pages"]
  VP["Vercel project security-market-pulse<br/>staged deployment, no domain"]
  SITE["securitymarketpulse.com"]

  T1 -->|workflow_dispatch| C
  C --> SRC
  C --> AI
  C -->|push new evidence| E
  C -->|workflow_run| P
  P -->|dispatch| G
  G -->|read| E
  T3 -->|gate finished: start publisher| P
  P -->|exact artifact| VP
  VP -->|promote after byte check| SITE
  T2 -->|one bounded step: retry collection or start publisher| C
  T2 --> P
  T4 --> I
  T5 --> I
  T6 --> I
  OWN["Owner"]
  I -.->|issue comment on a new problem| OWN
  H -.->|workflow fails, GitHub emails the owner| OWN

  subgraph Code["Code path"]
    PR["preview branch"] --> W
    PR --> R
    PR -->|fast-forward after green checks, PROMOTE=1| M["main branch"]
  end
  M -.->|next gate run uses main's code| G
```

The same flow in words, for readers without a Mermaid viewer:

```
05:17 UTC  Vercel /api/dispatch ──► subscription-collector.yml (GitHub Actions, public repo)
             restore evidence archive from sec-market-private (deploy key)
             read registered sources within the daily budget
             AI step: Codex CLI on the ChatGPT login (80 pages, 160 calls a day)
             push new evidence + coverage receipt to sec-market-private
           ──► subscription-publisher.yml ──► dispatches market-release-gate.yml and exits
                 gate: verify every archived hash, rebuild data, replay 80 SEC claims,
                 run the app tests, export one exact static artifact
           ◄── Vercel /api/finish-gate (every 10 min) sees the gate finished, starts the publisher
               publisher: stage on Vercel without a domain, compare bytes, promote, verify live host
           ──► securitymarketpulse.com
every 10 min  Vercel /api/doctor: sort the day into a known case, take at most one bounded step
```

## The two kinds of figure

**Certified.** For 16 public companies that file structured financial data (XBRL) with the SEC,
the site publishes five claim groups each, 80 claims in all: identity, latest quarterly revenue,
the same quarter a year earlier, up to eight quarters of history, and SEC-filed events. A verifier
that shares no code with the producer re-derives every claim from EDGAR. Publishing needs all 80
to pass. The page says "re-derived from SEC filings", never "independently verified" (D-100). The
list is `web/src/data/tracker/certifiedContract.json`.

**Not certified.** Everything else: private companies, segments, non-US filers, ARR and other
headline numbers, ownership, funding rounds, deals and leadership changes from company releases.
Each keeps its own source and date and is labeled not certified. These come from the AI step or
from deterministic SEC rules (8-K items), and pass automated review before they publish.

No machine publishes a judgment: no stance, ranking, forecast or interpretation (D-76).

## Components

| Part | Where | What it does |
|---|---|---|
| Site | `web/src` | React app, prerendered to static HTML by `web/scripts/prerender.ts`. Routes: `/`, `/market/`, `/coverage/`, `/funding/`, `/method/`, `/data/`, `/companies/<slug>/`, `/corrections/`, `/thesis/`, `/issues/2026-w36/`; data files `/tracker.json`, `/events.json`, `/filings.csv`, `/daily-coverage.json`, `/app-release.json`, `/llms.txt` and others |
| Contract | `contracts/market.json` | The locked list of 98 suppliers and 445 sources, the AI budget (`model`), schedule and publication rules. Its digest is pinned; it changes only through an additive roster transition (`contracts/roster-transition.json`, D-141) |
| Collector engine | `web/scripts/pipeline/` (Python, about 13,600 lines) and `ops/ci/collect.py` | Fetch, discover, extract, review, archive, release bookkeeping |
| AI step | Codex CLI, `ops/ci/session_runtime.py` | Reads a page, proposes facts, a second call checks them. Runs on the owner's ChatGPT subscription (D-109, D-126). No paid API fallback (D-128). Daily limit: 80 pages and 160 calls (D-156) |
| Evidence archive | `refs/archive/market-evidence` in `jessepike/sec-market-private` | Every page body and receipt, hashed. Over 113,000 files on Nov 9 and growing. Reached with the `SMP_EVIDENCE_DEPLOY_KEY` deploy key (D-149) |
| Release gate | `market-release-gate.yml`, `ops/ci/stage_gate.py`, `web/scripts/pipeline/release.py` | Rebuilds from evidence only on `main` code. 2 attempts per code revision and 4 per UTC day (D-150) |
| Publisher | `subscription-publisher.yml`, `ops/ci/publish.py`, `publisher_stage.py` | Stages the gate's artifact on Vercel without a domain, compares bytes, promotes, checks the live host, then copies the accepted data to `preview` (`ops/ci/preview_data.py`) |
| Rehearsal | `market-gate-rehearsal.yml`, `gate.py --rehearsal` | Runs the gate's rebuild on candidate code against the real archive on every code push to `preview` (D-148). Writes only a receipt |
| Timer | `ops/timer` (Vercel project `market-pipeline-timer`, GitHub App `market-pipeline-timer-f0e3`) | Five crons: dispatch, doctor, finish-gate, health, watchdog. Plus `/api/request` for the public request box. Deploys from `main` |
| Doctor | `ops/timer/lib/doctor.js` | Sorts the day into a known case and takes one bounded step. Cases and limits: [repair-loop.md](repair-loop.md) |
| Repair step | Claude scheduled task "Pipeline repair", 00:37, 07:37, 14:37 UTC | Fixes causes the doctor hands on, within D-151 |
| Funding feed | `funding-weekly.yml`, `ops/funding` | Mondays 07:41 UTC, commits `web/src/data/funding/feed.json` to `preview`. Separate from the daily pipeline (D-140) |

## Schedules (UTC)

| When | What | Source |
|---|---|---|
| 05:17 | Vercel starts the collection | `ops/timer/vercel.json` |
| 05:17 and 09:47 | GitHub backup schedule; skips once the day has collected. In practice starts 6 to 10 hours late | `subscription-collector.yml` |
| every 10 min | Doctor (:05, :15, ...) and finish-gate (:00, :10, ...) | `ops/timer/vercel.json` |
| hourly :11 | Health check rewrites the "Site health" issue in the private repo, keeps the clean-day count | `ops/timer/api/health.js` |
| hourly :41 | Outside watchdog: stale data, failed runs, expired ChatGPT login | `ops/timer/api/watchdog.js` |
| 01:23, 07:23, 13:23, 19:23 | Alerter heartbeat: fails (so GitHub emails the owner) if live data passes 34 h or the timer is silent for 27 h | `alerter-heartbeat.yml` |
| every 6 h at :41 | In-repo freshness probe | `freshness.yml` |
| 16:23 | Publisher recovery schedule | `subscription-publisher.yml` |
| 00:37, 07:37, 14:37 | Claude "Pipeline repair" task | claude.ai scheduled task |
| Sundays | Claude "Weekly site improvements" task | [improvement-loop.md](improvement-loop.md) |

## Measured run times (from the Actions run list)

| Step | Nov 18 | Dec 2 | Limit |
|---|---|---|---|
| Collector job (whole) | about 50 min | 107 min | 120 min |
| Release gate | 18 min | over 90 min (cut off) | 90 min |
| Evidence archive restore inside the collector | 318 s on Nov 13 | 1,306 s on Dec 1 | none |

Run time grows with the archive, not with the day's new work. This is the largest open risk
(SEC-091 item 1, and [failure-history.md](failure-history.md)).

## Safeguards

| Safeguard | Where | What it stops |
|---|---|---|
| 100% SEC gate | `web/scripts/certify-gate.ts`, `claim-gate.mjs` | Publishing when any of the 80 certified claims fails, is missing or drifts |
| Independent release gate | `market-release-gate.yml` | Publishing anything not rebuilt from the hashed archive on reviewed `main` code |
| Exact artifact | `ops/ci/publish.py`, `publisher_stage.py` | Production serving bytes other than the gate's artifact |
| Gate attempt budget | `gate_budget_check` in `release.py` | Runaway attempts: 2 per code revision, 4 per UTC day (D-150) |
| Daily AI budget | `contracts/market.json` `model` | More than 80 pages or 160 calls a day; no paid API (D-128, D-156) |
| Rehearsal | `market-gate-rehearsal.yml` | Code that would fail the real gate reaching `main` |
| Promotion preflight | `.githooks/pre-push` runs `app-release.mjs --verify` and `ops/ci/promotion_preflight.py` | A push to `main` without `PROMOTE=1`, or of code whose preview checks are not green and finished |
| Structure guard | `web/scripts/promotion/structure.mjs` | Unreviewed changes to routes, headings, ids, navigation or dated records |
| Accuracy checks | `web/scripts/sec-verify/event-text.mjs`, data tests, `web/src/data/tracker/invariants.ts` | Malformed machine-written text and broken data rules |
| Pinned actions | all workflows | A third-party action changing under us |

There is no GitHub branch protection on `main`; the push guard is a local hook that each clone
installs (`./.githooks/install`). This is a known gap reviewers should weigh.

## Monitoring and alerts

| Monitor | Where | Alerts how |
|---|---|---|
| Health check | `/api/health`, hourly | One issue "Site health: OK / N failing" in `sec-market-private` (#3). Comments only on a new problem or full recovery; repeats an unfixed one every 12 h; counts clean days toward the 30-day target |
| Outside watchdog | `/api/watchdog`, hourly | Same issue route. Warns by 10:41 UTC when today's data is not live |
| Alerter heartbeat | `alerter-heartbeat.yml` | The workflow fails, which makes GitHub email the owner. Email delivery not yet proven |
| Doctor | `/api/doctor` | Acts; hands what it cannot fix to the repair step |
| Freshness probe | `freshness.yml` | Leaves a `pipeline-watchdog` annotation that the hourly health check reads. Red on every run since 2026-11-08. The first run on the Dec 1 fixes (2026-12-03, run 47005662132) no longer fails on a contract mismatch; it is red on `WORKER_PHASE_FAILED` and `REVIEW_STALLED`, which describe the Dec 2 collection, not the probe. The dead legacy job was removed 2026-12-03 |
| Runtime canary | `subscription-runtime-canary.yml` | Was red on every contract change until a collection ran. Fixed Dec 1 (c94c205) |
| Source scorecard | `source-scorecard.yml` | Builds a private per-source page after each publisher run |

## Two repositories

| Repository | Visibility | Holds |
|---|---|---|
| `jessepike/sec-market` | Public since 2026-11-11 (D-149) | Code, contract, workflows, docs. Actions minutes are free because it is public. GitHub Issues are off |
| `jessepike/sec-market-private` | Private | The evidence archive ref and the issues (requests, improvements, health). Also receives the one-time ChatGPT sign-in code (e19cb14) |

## Hosting and accounts

| Service | Use |
|---|---|
| Vercel `pikeholdings/security-market-pulse` | Site hosting. Production changes only through the publisher. Git builds of `main` and automatic domain assignment are off (D-110). Previews build from `preview` when `web/` or `contracts/` change |
| Vercel `market-pipeline-timer` | The timer, doctor, health and watchdog. Holds the GitHub App key |
| GitHub Actions | All pipeline jobs. Free on the public repo |
| ChatGPT subscription | The AI step, one CI secret (the owner's login) |
| Cloudflare | DNS only ([dns-and-accounts.md](dns-and-accounts.md)) |
| SEC EDGAR | Public API, no key |

Cost ceiling: $10 a month for the site in total (owner, 2026-11-08). Measured 2026-11-30: about $0
to $2 a month of new spend.

## Repository layout

| Path | What it holds |
|---|---|
| `web/` | The site, its data, scripts and tests ([web/README.md](../../web/README.md)) |
| `web/scripts/pipeline/` | The collector engine (Python) |
| `contracts/` | `market.json`, `roster-transition.json`, `history-window.json` |
| `ops/ci/` | Collector, gate, publisher, alert, rollback and preflight steps, with tests |
| `ops/timer/` | Vercel timer project: dispatch, doctor, finish-gate, health, watchdog, request box |
| `ops/watchdog/`, `ops/scorecard/`, `ops/evaluation/`, `ops/funding/`, `ops/onboarding/` | Probe, scorecard, accuracy evals, funding feed, onboarding helpers |
| `.github/workflows/` | 14 workflows (table in [operations.md](operations.md)) |
| `.githooks/` | `pre-push` guard for `main` |
| `docs/` | `reference/` current design, `active/` work in flight and receipts, `archive/` history |

Code size on 2026-12-02: about 75,000 lines of Python, TypeScript and JavaScript outside `docs/`,
of which the pipeline and `ops/` are the larger part.
