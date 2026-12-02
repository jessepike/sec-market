# Reviewing Security Market Pulse

A guide for people or AI models reviewing https://securitymarketpulse.com and the pipeline behind
it. Updated 2026-12-02.

## Why we want a review

The site publishes on its own every day, and its accuracy checks are strong. But it keeps failing
in ways that look new each time and turn out to be the same few problems. Fixes have often raised a
limit or patched one case. We want fresh eyes on whether the design itself is sound, and on what
would make it run 30 days in a row without a person.

## Read in this order (about 45 minutes)

| # | Document | What you get | Time |
|---|---|---|---|
| 1 | [docs/reference/product.md](docs/reference/product.md) | What the product is for, its readers, rules and success measures | 5 min |
| 2 | [docs/reference/architecture.md](docs/reference/architecture.md) | As-built system with a diagram, schedules, run times, safeguards, monitors | 10 min |
| 3 | [docs/reference/failure-history.md](docs/reference/failure-history.md) | Every incident since Nov 2, grouped into five recurring kinds, with fix state | 10 min |
| 4 | [docs/reference/operations.md](docs/reference/operations.md) | Daily timeline, workflows, alerts and how to ship | 5 min |
| 5 | [docs/reference/repair-loop.md](docs/reference/repair-loop.md) | The doctor's failure cases and what the repair step may do alone | 5 min |
| 6 | [decisions.md](decisions.md), the "Decisions in force" table at the top only | Which owner decisions bind the design | 5 min |
| 7 | [status.md](status.md) and SEC-091 in [BACKLOG.md](BACKLOG.md) | Where things stand today and what is already planned | 5 min |

Go deeper only if you need it: [intent.md](intent.md) (the governing record),
[AGENTS.md](AGENTS.md) (rules for agents working here),
[github-operations.md](docs/active/daily-pipeline/github-operations.md) (detailed runbook and
receipts), [retro-2026-11-13.md](docs/active/retro-2026-11-13.md) (first incident review),
[lessons.md](lessons.md) (agent working notes, dense). Skip `docs/archive/`.

Already done, so build on these rather than repeating them:
- Outside reviews by three models, Dec 1: synthesis in [decisions.md](decisions.md) D-159 and
  SEC-091 in [BACKLOG.md](BACKLOG.md).
- Repository audit, Dec 1: branches, checks, the last 7 days of runs; findings folded into
  [failure-history.md](docs/reference/failure-history.md).

## Where to look in the code

| Question | Start at |
|---|---|
| What runs each day and in what order | `.github/workflows/subscription-collector.yml`, `subscription-publisher.yml`, `market-release-gate.yml` |
| What the collector does | `ops/ci/collect.py`, then `web/scripts/pipeline/` |
| How the gate rebuilds and decides | `ops/ci/stage_gate.py`, `web/scripts/pipeline/release.py` |
| The doctor and alerts | `ops/timer/lib/doctor.js` (tests replay real runs), `ops/timer/lib/health.js` |
| What is locked | `contracts/market.json`, `contracts/roster-transition.json` |
| SEC certification | `web/scripts/certify-gate.ts`, `web/scripts/sec-verify/` |

The run history is public: https://github.com/jessepike/sec-market/actions. The evidence archive
and the alert issues are in a private repository and are not needed for a design review.

## Questions to test

1. **Archive growth.** Every run restores and re-verifies the whole evidence archive (over 113,000
   files). Is a full re-verify each day necessary for the guarantees we want? What is the smallest
   change that makes run time depend on the day's work instead of total history?
2. **Too much proof?** The evidence model checks hashes, ages and replay times on every run, and
   many recent failures were these checks tripping on replay (kind E). Which checks protect a
   reader, and which only protect the bookkeeping? Could some move to a weekly audit?
3. **Rehearsal fidelity.** The preview rehearsal swaps in the archived contract, so a new
   contract's first real collection is never tested before it ships (the Dec 1 failure). How
   should a contract change be proven?
4. **One trunk.** Fixes and reader-visible features share `preview`, so promoting a fix carries
   unreviewed features with it (it happened: see [status.md](status.md)). Is a separate fix path
   worth the cost?
5. **Repair by case list.** The doctor handles failures it has seen; Dec 2 was a new shape
   ("cancelled" instead of "failure"). Is a case list the right model, or should it treat any
   unknown red state as "retry once, then escalate"?
6. **Alert trust.** After the Dec 1 rework, would you trust a red signal? The in-repo freshness
   probe is still red. Should it be retired?
7. **AI step limits.** 80 pages and 160 calls a day on a ChatGPT subscription against a backlog of
   over 9,000 pages. Is the subscription route sustainable, and is the queue order right?
8. **Size.** About 75,000 lines of code for a static site that publishes a few facts a day, most of
   it pipeline and proof. What could be removed?
9. **Controls.** There is no GitHub branch protection on `main`; the push guard is a local hook.
   Is that acceptable for a site that publishes itself?

## Constraints a recommendation must respect

Total spend at most $10 a month. No paid AI API (the ChatGPT subscription is the AI step). No hosted
database or new service; one SQLite file in the private repo is allowed. Facts only, no machine
judgment. The owner gives decisions, not routine labor. Details:
[product.md](docs/reference/product.md#operating-constraints).

## How to report

Rank findings by how much they move the 30-clean-days goal. For each: what you saw (file, run or
number), why it matters, the smallest fix, and what would prove it worked. Mark anything you did
not verify. Send it to the owner, Jesse Pike, at jp@jessepike.dev.
