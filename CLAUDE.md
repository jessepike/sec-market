# Security Market Pulse

@AGENTS.md

AGENTS.md is canonical for every runtime. This file adds only what is specific to Claude sessions.

## Before touching `web/`

`main` is the production code line. `auto-promote.yml` fast-forwards it to `preview` once preview's
checks pass (AGENTS.md, D-165); the next gated publisher run then delivers it. Push to `preview` and
stop: do not ask the owner to promote a routine change. A change with `Owner-Review: required` waits
until the owner's own words approve it (an `Owner-Approved:` trailer or `docs/release-approvals.md`).

- Never commit or push to `main` yourself, except the emergency promotion command.
- Render the page and look at it before pushing (`node scripts/shot.mjs <url> <prefix>` from `web/`,
  1440px and 390px). Anything visible beyond data is major: add `Owner-Review: required`.
- Cloud sessions cannot load securitymarketpulse.com or the preview host in a browser (the proxy
  refuses them). Render a local build (`npx vite preview`) instead, or use Remote Control on the
  owner's Mac for the live site.
- Never delete code, CSS or data because static analysis says it is unused. Prove it with a
  before/after render.
- When reporting, separate invisible work from visible work. If nothing visible changed, say so first.

## Context map

- **Always loaded:** `intent.md`, `status.md`, `BACKLOG.md`, `.claude/rules/`, and the "Decisions in force"
  index at the top of `decisions.md` (open individual entries only when needed; the ledger is long)
- **Current design:** `docs/reference/` (start with `architecture.md`)
- **Work in flight:** `docs/active/` (the daily-pipeline runbook is `docs/active/daily-pipeline/github-operations.md`)
- **Never load automatically:** `docs/archive/`, `.ctx/` (local, uncommitted agent scratch context)

## Working habits

- Do not use `pkill -f` with a pattern that also appears in your own command line; it kills the
  shell running it.
- Commit as `35935144+jessepike@users.noreply.github.com` and end commit messages with the attribution lines the session
  provides.
