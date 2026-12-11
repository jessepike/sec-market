# Security Market Pulse

Shared instructions for every agent runtime (Claude, Codex, Cursor, Gemini, Krypton). This file is
canonical; `CLAUDE.md` and `.cursor/rules/project.mdc` point here.

## What this is

https://securitymarketpulse.com, a public tracker of the business of the security market: revenue,
funding, acquisitions, restructuring, debt and leadership changes for 74 security suppliers across
13 market domains. SEC figures for 16 public filers are checked against their filings in the daily pipeline.
Data and routine changes publish automatically when every check passes; the owner reviews only
major changes. No machine writes opinions. The owner is
Jesse Pike.

- **Stage:** Operate. The site is live and updates itself.
- **Type:** automated workflow with a static website.
- **Scope:** public information only, at commercial quality.

## Start here

| Read | For |
|---|---|
| [README.md](README.md) | What the project is and where everything lives |
| [intent.md](intent.md) | Purpose, readers and boundaries. Changes need the owner's approval |
| [status.md](status.md) | Current state, open items and what is next. Read it first in every session |
| [BACKLOG.md](BACKLOG.md) | Open work |
| [decisions.md](decisions.md) | Decision ledger; the decisions in force are indexed at the top |
| [.claude/rules/constraints.md](.claude/rules/constraints.md) | Hard rules |
| [docs/reference/architecture.md](docs/reference/architecture.md) | How the system works |
| [docs/reference/operations.md](docs/reference/operations.md) | Commands, shipping, repair |
| [lessons.md](lessons.md) | Mistakes not to repeat on this project |

Load on demand: [docs/reference/](docs/reference/) for the current design, [docs/active/](docs/active/)
for work in flight. Never load automatically: [docs/archive/](docs/archive/), `.ctx/` (local, uncommitted agent scratch
context).

## Continuity

Sessions start cold. Everything the next agent needs is in the repo, not in a chat:

- At the start: read `status.md`, then `git fetch`, `git status` and `git log --oneline -10 origin/preview`.
  Check the push guard is installed (`test -x .git/hooks/pre-push`, else `./.githooks/install`).
- At the end: update `status.md` (current state only, one page) and log any decision in
  `decisions.md` with the owner's words.
- Krypton, the owner's agent system, picks up from `status.md` the same way.

## Production deploy (mandatory)

The path is **local → `preview` → automatic checks → `main` → Vercel production** (D-103). The owner
reviews only major changes.

There are exactly two working branches and each one owns a URL. Any other branch is short-lived and
is deleted once merged into `preview`. One more branch, `archive/history-before-2026-10-14`, only
holds the commit history from before the trunk was restarted on 2026-10-14; never build on it or
delete it:

| Branch | URL | What it is |
|---|---|---|
| `preview` | https://security-market-pulse-git-preview-pikeholdings.vercel.app | The trunk. All work lands here. The URL is stable |
| `main` | https://securitymarketpulse.com | Production. Moves only by a fast-forward from `preview` |

1. Work on a short-lived branch from `preview`, or on `preview` itself. Never commit on `main`.
2. Run `npm test` from `web/`. Render production and the preview and compare (below).
3. Decide whether the change is major (below). If it is, end the commit message with the trailer
   `Owner-Review: required`.
4. Push `preview`. Vercel rebuilds the preview URL.
5. Stop there. `auto-promote.yml` fast-forwards `main` to `preview` once preview's web CI and gate
   rehearsal are green on the exact code, the certified gate passes, and no release is running
   (D-165, `ops/ci/auto_promote.py`). Nobody types a go for a routine change. A major change waits
   until the owner approves it: record their words as an `Owner-Approved: "<words>" (<date>)` trailer
   when they approved before the commit, or as a line in `docs/release-approvals.md` after. The
   commits under it still ship. The manual route stays for emergencies:
   `git checkout main && git merge --ff-only preview && PROMOTE=1 git push origin main`.
   Observe the current daily gate allowance; changing main creates a new code-bound gate requirement.
6. Vercel Cron (`ops/timer`, project `market-pipeline-timer`, D-127) starts the daily collector at
   05:17 UTC; GitHub's schedule is the backup. The collector feeds `subscription-publisher.yml`, which invokes the independent
   main gate, verifies its exact static artifact, stages production without assigning domains,
   promotes and verifies the public bytes. Vercel Git builds from main/archive and automatic domain
   assignment remain closed. A main push alone does not publish. Confirm the acknowledged release
   and live host before reporting shipment. See `docs/active/daily-pipeline/github-operations.md`.

D-110 supersedes the former four-hour branch promotion route. The legacy `promote.yml` and
`certified-refresh.yml` workflows were removed (D-133). Do not restore them or reopen Vercel's competing
production paths. Production is delivered through existing GitHub Actions and Vercel; Codex Cloud
and an always-on personal computer are not dependencies.

**Major changes** need the owner and must carry the trailer. The trailer now holds the change off
production until the owner approves it, so use it for these and nothing else:

- anything a reader would notice beyond data: layout, sections, navigation, headings, page wording
- adding or removing suppliers, domains, data sources, claim types or certified companies
- anything that sends email, adds an external service or uses a secret
- `intent.md`, `.claude/rules/`, this deploy policy, security headers, the promotion rules
- the release gate's checks or its daily attempt budget, and the certification chain (below)

A change that only touches a sensitive path below, such as a job time limit or a watchdog fix, is
routine unless it is in the list above. Review these paths with care:

- protected paths: `intent.md`, `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.githooks/`, all of
  `.github/`, `web/vercel.json`, `web/package.json` and its lock file, the promotion scripts, and the
  certification chain (`app-release.mjs`, `claim-gate.mjs`, `certify-*`, `sec-verify/independent.mjs`)
- merge commits, and any workflow line that uses a secret
- a change to the page structure: routes, h1 and h2 headings, section and navigation ids, navigation
  links, the stylesheet, or the text of the dated records (thesis, issue `2026-w36`, corrections)

The structural guard does not detect every wording or chart change. Mark reader-visible changes
for owner review. Routine code advances through preview and the automatic promotion;
the independent publisher delivers only the accepted artifact. Never backdate a commit.

A `pre-push` hook refuses a manual push to `main` without `PROMOTE=1`. Install it once per clone with
`./.githooks/install`. Keeping `main` a fast-forward of `preview` means production is always an exact
earlier state of the trunk, so "what is live" is answered by one `git log`.

Do **not**:

- commit or push directly to `main`, except the emergency promotion command above
- record an owner approval in a trailer or `docs/release-approvals.md` that is not the owner's own
  words, typed or picked by the owner in a thread or on GitHub
- leave the trailer off a change you are unsure is major
- deploy with `vercel --prod` or upload a working tree from the CLI
- treat `origin/main` as live until that commit has deployed
- force-push `preview` or `main`
- commit with a personal email address. GitHub blocks pushes that expose one, and Vercel refuses
  authors it cannot match to a user (`COMMIT_AUTHOR_REQUIRED`). The repo's commit email is
  `35935144+jessepike@users.noreply.github.com`

## Visual review before every push to `preview` (mandatory)

A build that passes is not a page that looks right. Before pushing a change that touches `web/`,
capture full-page screenshots of production and of your local build or the preview at **1440px and
390px**, compare them, and say in the commit message what moved, or that nothing did. From `web/`:

```
node scripts/shot.mjs https://securitymarketpulse.com/ /tmp/prod
node scripts/shot.mjs <preview-url> /tmp/preview
```

- **Never delete a component, CSS rule, data export or page section on the strength of static
  analysis alone.** Render before and after and prove the pixels did not move.
- A claim that the site improved must be backed by a render, not a build log, a Lighthouse score or
  a passing test.
- Report **invisible** work (SEO, prerendering, bundle size, citations, accessibility) separately
  from **visible** work (layout, type, colour, hierarchy, charts). If nothing visible changed, say
  so first. Anything visible beyond data is a major change.

## Content rules

- Facts only. No machine-written stance, ranking, forecast or interpretation (D-76).
- The page calls a figure certified only when `web/src/data/tracker/certification.ts` says so, and
  says "re-derived from SEC filings", never "independently verified" (D-100).
- Issue `2026-w36` and the thesis change only through a new dated correction, never by editing the
  record. Corrections themselves are append-only.
- Plain language in anything a reader sees: short sentences, no em dashes, no marketing phrasing.
