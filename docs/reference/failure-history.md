# Failure history

Every day since 2026-11-02 that the site did not publish on time, or that a run failed, with the
cause and whether the fix is live. Built 2026-12-02 from the GitHub Actions run list, commit
messages, [the Nov 2 to 13 review](../active/retro-2026-11-13.md) and the Dec 1 outside reviews.
"Live" means the fix is on `main`, which the daily run uses. "Preview" means it is written and
tested but not yet on `main`. Add a row for every new incident.

## The pattern

Five kinds of failure account for almost every incident. Reviewers should judge whether the open
fixes address the kind, not only the instance.

| # | Kind | Incidents | Root cause | State |
|---|---|---|---|---|
| A | **Runs get slower every day until they hit a time limit** | Nov 5, 11, 12 (collector cut off); Nov 17 (gate cut off); Nov 26 (39 sources unread); Nov 27 (gate near limit); Dec 1 to 2 (rehearsals cut off); Dec 2 (gate cut off, release missed) | Every collector, gate and rehearsal run restores and re-verifies the whole evidence archive, which only grows (318 s restore on Nov 13, 1,306 s on Dec 1). Fixes so far raised limits (collector 35 to 120 min, gate 35 to 90 min) or removed one repeated step | **Open.** Root fix is SEC-091 item 1: verify only changed files, skip the October re-import, then the SQLite index (D-148). Not started |
| B | **A change passes preview and then fails the real run** | Nov 11 to 13 (pinned chart count, filer count); Nov 17 (pinned Varonis test); Nov 24 (onboarding filers' events); Dec 1 (contract change broke reuse of past reviews, both collections failed) | Preview tests run on committed data, the gate regenerates it; the rehearsal substitutes the archived contract, so it never runs a new contract's first collection; a rehearsal that was cut off was not treated as red | **Partly fixed.** Rehearsal on every code push (live), reuse check for contract changes (live, 6dbddb4), promotion refused unless preview checks are green and finished (live, 4de32c2). Open: rehearse the new contract's own first collection (SEC-091 item 3) |
| C | **Alarms nobody trusts** | Freshness probe red on every run since Nov 8; runtime canary red on every contract change; stale-data alert edited silently into an open issue on Dec 1 | Monitors were built to report gaps that are normal, so red meant nothing; GitHub does not notify on issue edits | **Mostly fixed, not yet proven.** Alerts rebuilt Dec 1 (4de32c2, 4fcc91e, c00b389, c94c205). Freshness probe still red on its Dec 2 03:35 run. Heartbeat email delivery untested |
| D | **The repair logic does not recognise a new failure shape** | Dec 2: the gate ended "cancelled" (time limit), the doctor only knew "failure", so it gave no retry | Each doctor case is written after the failure it handles | **Preview** (4ebf924). Recurs whenever a new shape appears; replays of real runs are the tests |
| E | **Time-based proofs break on replay** | Oct 24; Dec 1 to 2 (rehearsal stopped three times on "stale or future" checks) | The evidence model checks ages and dates against the clock; a replay hours or days later sees different ages | **Fixed for known cases** (6253e67, 5b846cc, d6f6491, live). Complexity remains |

## Incidents

| Date (UTC) | What readers saw | What failed | Root cause | Fix | State |
|---|---|---|---|---|---|
| Nov 5 | Late data | Collector cut off at 35 min | Limit set without measuring | Limit raised, phase timings added | Live |
| Nov 11 to 12 | No new data for 2 days | Collector cut off at 45 min both days; GitHub backup ran 7 to 8 h late; gate then failed a pinned test 3 times | Archive growth (A); red preview promoted (B); backup schedule unreliable | Doctor and repair loop (D-150); collector limit 90, later 120 min; rehearsal (D-148) | Live |
| Nov 13 | AI facts not refreshed until sign-in | ChatGPT login expired | Subscription login lapses | Doctor flags `LOGIN_EXPIRED` at once; sign-in code now goes to the private repo (e19cb14) | Live; sign-in still needs the owner |
| Nov 13 | Release delayed 15.5 h | Fix ready 00:34, promoted 16:00 | Every promotion waited for the owner | Repair step may promote its own fixes (D-151) | Live |
| Nov 17 | Release 17 h late | Gate failed a Varonis browser test, retry cut off at 35 min | Pinned test met new data (B); gate limit (A) | Test fixed; gate limit 60 min | Live |
| Nov 19 to 21 | Nothing (code only) | Preview rehearsal deadlocked on a parser change | Rehearsal replayed archived receipts with the new parser | Rehearsal tolerates and lists parser changes | Live |
| Nov 23 | Data 12 h late | Both morning collections stopped on `ParseError` | One malformed RSS feed escaped the per-source error handler and ended the run | 0b722c2: a bad feed fails only its own source | Live |
| Nov 24 | Release 2 h late | Gate failed `verify:tracker` | SEC events were made for CDW, Insight and ePlus, still in onboarding (B) | ad7ed11 | Live |
| Nov 26 | 39 sources unread | Collection window squeezed by restore time | A | 8aa3cf8: collection window measured after restore | Live |
| Nov 27 | Nothing (warning) | Gate took 36 of 60 min | A | Gate limit 90 min, rehearsal 75 (owner approved) | Live |
| Nov 30 | Nothing (retry passed) | 05:17 collection stopped on a bare `ContractError` | Not found; retry on the same code passed | 1c4e35c: failures now name the check | Live |
| Dec 1 | Data about 39 h old | Both collections stopped on "Retained semantic context differs" | The Nov 30 contract change (D-156, D-157) made every past review look different; promoted while its rehearsals were cut off (B) | 6378e32 (reuse across budget and source changes), 6dbddb4 (rehearsal checks reuse), promotion preflight (4de32c2) | Live |
| Dec 1 | Owner not told for hours | Stale-data alert merged silently into an open issue | GitHub sends no notice on edits (C) | 4de32c2: new comment per problem, repeat every 12 h, alert by 10:41 UTC | Live |
| Dec 1 | Nothing (security) | ChatGPT sign-in code posted to a check run on the public repo | Repo went public Nov 11; this path was missed | e19cb14 | Live |
| Dec 1 to 2 | Nothing (code only) | 6 rehearsals failed, 6 cancelled | Replay-time checks (E), slow runners, profiling overhead | 6253e67, 5b846cc, d6f6491, f1b0330; rehearsal limit 90 min | Live |
| Dec 2 | Dec 2 collection not published as of 16:30 UTC; site shows the Dec 1 late-evening collection | Collector took 107 of 120 min; gate cut off at 90 min; 2 attempts used on that code; two publisher starts refused (`DAILY_GATE_BUDGET_EXHAUSTED`) | The snapshot step re-verified the same receipt once per queued document, so the rebuild grew with the queue (A); then the doctor did not treat "cancelled" as a failed attempt (D) | 3dff905 (verify each receipt once) is on `main`; 4ebf924 (doctor counts a cut-off gate) is on `preview` | **Open, being repaired** |
| Dec 3 | Release 3 h late (published 08:25) | Publisher failed twice before the gate: npm registry timeout, then a 180 s limit on the 15 GB archive fetch | Fixed limits too tight for a growing archive (A); doctor missed a pre-gate failure (D) | 116e0cc, 57cba5e | Preview |
| Dec 4 | No Dec 4 data; all 3 collections failed | One model amount Decimal() could not parse raised InvalidOperation, which the engine does not catch | Unparseable model output crashed the run instead of being held | 37163a0 | Preview |

## Still open (from SEC-091 and the Dec 1 reviews)

1. Bound the evidence archive work (kind A). Largest risk. At the current growth the collector
   reaches its 120-minute limit within weeks.
2. Keep a failed collection's partial downloads out of the archive head.
3. Rehearse the new contract's own first collection (kind B).
4. Verify every static file after crash recovery and rollback, as normal publishing does.
5. One module starts the publisher (today the doctor, finish-gate and health can all start it).
6. Free runner disk in the gate and rehearsal, as the collector does.
7. Remove the Oct 23 acceptance schedules, the retired probe job and the rollback drill that never
   runs.
8. No GitHub branch protection on `main`; the guard is a local hook.

Proof target: 30 clean days in a row, counted by the health check. The count started when the
Dec 1 alert changes reached `main`.
