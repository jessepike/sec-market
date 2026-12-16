# Operations

How to run, check and repair Security Market Pulse. For how the system is built, see
[architecture.md](architecture.md). For the rules every agent follows, see
[AGENTS.md](../../AGENTS.md).

## Normal state

Nothing needs a person. Checked against the code on 2026-12-02.

| Time (UTC) | What happens |
|---|---|
| 05:17 | Vercel `/api/dispatch` starts `subscription-collector.yml`. It runs up to 150 minutes (D-169; Dec 16: 77) |
| after collection | The publisher starts, dispatches the release gate on `main` code, and exits |
| gate done | `/api/finish-gate` (every 10 min) starts the publisher again; it stages, checks bytes, promotes and verifies securitymarketpulse.com, then copies accepted data to `preview` |
| by 10:30 | Data should be live. If not, the watchdog warns at 10:41 |
| every 10 min | `/api/doctor` checks the day and takes at most one bounded step ([repair-loop.md](repair-loop.md)) |
| 00:37, 07:37, 14:37 | Claude "Pipeline repair" task fixes what the doctor hands on |

Most days add few or no facts. Coverage gaps stay visible on the page and in
`/daily-coverage.json`. Code changes land on `preview` and reach production only after an approved
fast-forward of `main` and the next gated publisher run.

## Workflows

| Workflow | Starts on | Does | Limit |
|---|---|---|---|
| `subscription-collector.yml` | Vercel dispatch 05:17; backup schedule 05:17 and 09:47; doctor retry | Daily collection and AI step | 150 min |
| `subscription-publisher.yml` | Collector finished; finish-gate; doctor; 16:23 schedule | Dispatches the gate, then publishes its artifact | 55 min |
| `market-release-gate.yml` | Publisher dispatch | Independent rebuild, 80 SEC claims, tests, exact artifact | 90 min |
| `market-gate-rehearsal.yml` | Code push to `preview` | The gate's rebuild on candidate code, receipt only | 90 min |
| `web.yml` | Push to `preview` touching `web/`, `contracts/`, `ops/` | Lint, data tests, build, browser tests | |
| `subscription-runtime-canary.yml` | Push to `preview` touching the pipeline or contract | Checks the archive loads under the contract | 20 min |
| `alerter-heartbeat.yml` | 01:23, 07:23, 13:23, 19:23 | Fails if live data passes 34 h or the timer is silent 27 h | 5 min |
| `freshness.yml` | Every 6 h at :41 | Coverage and release gaps | 5 min |
| `production-rollback-drill.yml` | Manual only | Proves rollback when started by hand; no longer runs after every publish (SEC-091 item 8) | 25 min |
| `source-scorecard.yml` | After the publisher | Private per-source scorecard artifact | 15 min |
| `funding-weekly.yml` | Mondays 07:41 | Funding rounds feed to `preview` | 8 min |
| `subscription-account-bootstrap.yml`, `-probe.yml`, `subscription-publisher-probe.yml` | Push of their request file to `preview` | Codex sign-in and account checks | |

## Signals that need attention

All alerts arrive as comments on the "Site health" issue (#3) in `jessepike/sec-market-private`,
assigned to the owner. Issues are off in the public repository.

| Signal | Meaning | What to do |
|---|---|---|
| "Site health: N failing" comment | A check newly went bad, or is still bad after 12 h | The comment names the check. The doctor has usually acted already; read [repair-loop.md](repair-loop.md) |
| Watchdog: today's data not live by 10:30 | Collection, gate or publish is late or failed | Run the doctor locally (`node ops/timer/doctor-cli.mjs --json`) and follow its case |
| `LOGIN_EXPIRED` | Codex sign-in expired; no AI step until fixed | Push `ops/ci/bootstrap-request.json` to `preview` with `"operation": "sign_in_again"`, the owner's approval, a new nonce and `[bootstrap-account]` in the message. The device code goes to a short-lived branch of the private repo; the owner signs in within 15 minutes |
| `alerter-heartbeat.yml` failed (GitHub email) | The alerter itself is silent, or the site or timer does not answer | Check the Vercel `market-pipeline-timer` project and its cron logs |
| `PREVIEW_RED` from the doctor | Preview web CI or rehearsal failed or was cut off | Fix before anything is promoted. Promotion is refused anyway (`promotion_preflight.py`) |
| Gate attempts used (`DAILY_GATE_BUDGET_EXHAUSTED`) | 2 attempts on this code or 4 today | Fix the cause and promote; new code gets its own attempts. Never reset the allowance |

Detailed receipts and recovery rules: [github-operations.md](../active/daily-pipeline/github-operations.md).
Past incidents: [failure-history.md](failure-history.md).

## Local commands

Run from `web/`. Node 22.

```bash
npm ci
npm run dev                  # local site at http://localhost:5173
npm run refresh:edgar        # pull SEC XBRL facts for the tracked filers
npm run refresh:filing-events
npm run certify:sec          # re-derive all 80 certified claims
npm run certify:gate         # must print "complete":true, 80/80, drift 0
npm run build                # gated production build into dist/
npm run lint
npm run test:data            # data and logic tests
npm run test:e2e             # browser tests against dist/
node scripts/shot.mjs <url> <prefix>   # full-page screenshots at 1440 and 390 (system Chrome,
                                       # or Playwright's Chromium where Chrome is absent)
```

`npm test` runs lint, data tests, build and browser tests in order.

## Shipping a change

1. Branch from `preview`. Commit as `35935144+jessepike@users.noreply.github.com` with a conventional message
   (`type(scope): description`).
2. Run `npm test` from `web/`.
3. Merge into `preview` and push. Vercel builds
   https://security-market-pulse-git-preview-pikeholdings.vercel.app.
4. Before pushing, screenshot production and your build at 1440 and 390 (`shot.mjs`) and compare.
   If anything a reader would notice changed beyond data, or the change is otherwise major
   (AGENTS.md), end the commit message with `Owner-Review: required`.
5. Stop. `auto-promote.yml` (D-165) fast-forwards `main` once `web.yml` and the gate rehearsal are
   green and finished on the exact commit, `app-release.mjs --verify` passes and no collector, gate
   or publisher is running or just ran (a finished publish ends the wait). It runs on every preview
   push, when a preview check or a publish finishes, and at :05 and :35 as a backup; its run summary says what it promoted or why it waited. A major change waits for
   the owner's approval (`Owner-Approved:` trailer or `docs/release-approvals.md`); the commits under
   it still ship. Emergency route, on the owner's typed go only:
   `git checkout main && git merge --ff-only preview && PROMOTE=1 git push origin main`
   (the pre-push hook runs the same checks). Off switch: repository variable `AUTO_PROMOTE=off`.
6. The next gated publisher run delivers it. Confirm the acknowledged release and
   `https://securitymarketpulse.com/app-release.json` before reporting it live.

A change to `contracts/market.json` on `preview` also restores `web/src/data/generated` from `main`
(`git checkout origin/main -- web/src/data/generated`). After each release the publisher copies the
gate's accepted data to `preview` (`ops/ci/preview_data.py`). That data is stamped with the release's
contract, so the preview build and `test:data` refuse it under a newer contract. The copy step refuses
it too, until the next release after promotion.

Install the push hook once per clone: `./.githooks/install`.

## Rolling back

- **Production shows something wrong:** use Vercel Instant Rollback to the previous production
  deployment (the publisher's own rollback route is in the runbook), then fix forward on `preview`.
- **A bad commit on `preview`:** `git revert <sha>` on a branch, merge to `preview`. Never
  force-push `preview` or `main`.
- **A wrong published fact:** publish a dated correction; records change only through corrections
  (D-68). The publisher can also roll back to the retained previous release (see the runbook).

## Adding a certified company

A company qualifies if it files 10-Q and 10-K reports with XBRL revenue under its own name.

1. Add it to `web/src/data/edgarRegistry.ts` (CIK) and `web/src/data/tracker/suppliers.ts`.
2. Add its id to `supplierIds` in `web/src/data/tracker/certifiedContract.json` and bump `version`.
3. Run the refresh and certification commands above. The gate must reach 100% with the new company
   included before the change ships.
4. Ship it as a major change (`Owner-Review: required`). A contract change is a decision; log it in
   [decisions.md](../../decisions.md).

## Accounts the owner holds

GitHub, Vercel and Cloudflare are under the owner's accounts, with passkey and two-factor sign-in.
Agents do not create tokens or copy credentials into CI (D-83). Open account items are
backlog item SEC-061 in [BACKLOG.md](../../BACKLOG.md).

## Source scorecard

`python3 ops/scorecard/build.py OUT_DIR [--archive DIR]` reads the last 7 daily runs from
`refs/archive/market-evidence` (fetched from `jessepike/sec-market-private`, D-149) and writes `scorecard.json` (per company: each source's latest result,
last good date, missing source types, and the action in `ops/scorecard/actions.json`) and
`scorecard.html`, the owner's private page. Agents keep `actions.json` current: every company
flagged red carries what is being done about it (fixing, fix in place, or needs the owner's decision).
Cloud Claude sessions cannot read the private repository, so `.github/workflows/source-scorecard.yml`
builds both files after every publisher run and keeps them as the `source-scorecard` artifact.
