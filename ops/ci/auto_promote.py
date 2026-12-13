#!/usr/bin/env python3
"""Pick the preview commit that main may fast-forward to with no one typing a go (D-165).

Run by .github/workflows/auto-promote.yml after preview's checks finish. Until
Dec 2026 every promotion waited for the owner to type "promote preview <sha>",
because the agents' own safety check refuses a push to main. The checks below
are the same ones the pre-push hook runs on PROMOTE=1, so nothing ships that a
typed go would have refused:

1. main is an ancestor of the target (fast-forward only, never a rewrite).
2. Every major change in main..target (trailer "Owner-Review: required") has the
   owner's approval: an "Owner-Approved: <the owner's words>" trailer on that
   commit, or a line in docs/release-approvals.md naming it. A routine change
   needs nothing. Promotion stops just before the oldest unapproved major change;
   the routine commits under it still ship.
3. preview's web CI and gate rehearsal are green on the target's exact code
   (promotion_preflight.verdict, the hook's own check).
4. No collector, release gate or publisher run is going or ended in the last
   25 minutes, so a release never sees main move under it (repair-loop.md
   guardrails). The half-hourly schedule retries.

The workflow then runs the certified gate (app-release.mjs --verify) on the
target and pushes it to main without --force. The daily publisher delivers it as
before: its independent gate, byte check and automatic rollback are unchanged.
"""
import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timedelta, timezone

import promotion_preflight as preflight

REPO = preflight.REPO
APPROVALS = 'docs/release-approvals.md'
# Runs that read main and must not see it move.
RELEASE_WORKFLOWS = ('subscription-collector.yml', 'market-release-gate.yml', 'subscription-publisher.yml')
# finish-gate starts the publisher up to 10 minutes after a gate passes.
QUIET = timedelta(minutes=25)
SHA = re.compile(r'\b[0-9a-f]{7,40}\b')


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True, check=True).stdout


def approved_shas(text):
    """Commit ids named in the approvals file: '- <sha> | <date> | <owner's words>'."""
    found = set()
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith('- '):
            continue
        parts = [p.strip() for p in line[2:].split('|')]
        if len(parts) >= 3 and SHA.fullmatch(parts[0]) and len(parts[2]) >= 2:
            found.add(parts[0])
    return found


def is_approved(sha, trailers, approvals):
    if any(len(words.strip()) >= 2 for words in trailers.get('Owner-Approved', [])):
        return True
    return any(sha.startswith(short) for short in approvals)


def choose_target(commits, approvals):
    """commits: oldest first, [(sha, trailers)] for main..preview.

    Returns (target sha or None, list of held major changes)."""
    held = [sha for sha, trailers in commits
            if any(v.strip().lower() == 'required' for v in trailers.get('Owner-Review', []))
            and not is_approved(sha, trailers, approvals)]
    if not held:
        return (commits[-1][0] if commits else None), []
    first = next(i for i, (sha, _) in enumerate(commits) if sha == held[0])
    return (commits[first - 1][0] if first > 0 else None), held


REVIEW_LINE = re.compile(r'^Owner-Review:\s*(\S.*)$', re.M)


def trailers_of(sha):
    raw = git('log', '-1', '--format=%(trailers:unfold,separator=%x1f)', sha)
    out = {}
    for item in raw.strip().split('\x1f'):
        if ':' in item:
            key, value = item.split(':', 1)
            out.setdefault(key.strip(), []).append(value.strip())
    return with_body_review(out, git('log', '-1', '--format=%B', sha))


def with_body_review(trailers, body):
    """Git reads trailers only from a message's last paragraph. An "Owner-Review:"
    line anywhere else in the message still marks a major change (Dec 12: four
    commits put it above the attribution paragraph and shipped without approval).
    Only the hold is widened this way; approval still needs a real trailer or the file."""
    for value in REVIEW_LINE.findall(body):
        if value.strip() not in trailers.get('Owner-Review', []):
            trailers.setdefault('Owner-Review', []).append(value.strip())
    return trailers


def busy_release_runs(now=None):
    """Runs that are going, or ended so recently that the next link of the chain
    (collector -> gate -> publisher, started by callbacks and the 10-minute timer)
    may not have started yet."""
    now = now or datetime.now(timezone.utc)
    busy = []
    for workflow in RELEASE_WORKFLOWS:
        raw = subprocess.run(['gh', 'api', f'repos/{REPO}/actions/workflows/{workflow}/runs?per_page=10'],
                             capture_output=True, text=True, timeout=60, check=True).stdout
        busy += [f'{workflow} {reason} ({url})' for reason, url in release_busy(json.loads(raw)['workflow_runs'], now,
                                                                               chain_end=workflow == 'subscription-publisher.yml')]
    return busy


def release_busy(runs, now, chain_end=False):
    out = []
    for run in runs:
        if run['status'] != 'completed':
            out.append((run['status'], run['html_url']))
            continue
        if chain_end and run.get('conclusion') == 'success':
            continue  # a finished publish ends the chain; nothing starts after it
        ended = datetime.fromisoformat(run['updated_at'].replace('Z', '+00:00'))
        if now - ended < QUIET:
            out.append((f'ended {int((now - ended).total_seconds() // 60)} min ago', run['html_url']))
    return out


def decide(main_ref, preview_ref):
    main_sha, preview_sha = git('rev-parse', main_ref).strip(), git('rev-parse', preview_ref).strip()
    if main_sha == preview_sha:
        return None, 'main already equals preview'
    if subprocess.run(['git', 'merge-base', '--is-ancestor', main_sha, preview_sha]).returncode != 0:
        return None, 'main is not an ancestor of preview; a person must look (never rewrite main)'
    commits = [(sha, trailers_of(sha)) for sha in reversed(git('rev-list', f'{main_sha}..{preview_sha}').split())]
    approvals_text = subprocess.run(['git', 'show', f'{preview_sha}:{APPROVALS}'], capture_output=True, text=True).stdout
    target, held = choose_target(commits, approved_shas(approvals_text))
    notes = [f'waiting for the owner on major change {sha[:8]}' for sha in held]
    if not target:
        return None, '; '.join(notes) or 'nothing to promote'
    refused = [r for r in (preflight.verdict(w, preflight.commits_between(main_sha, target), preflight.runs_for(w))
                           for w in preflight.CHECKS) if r]
    if refused:
        return None, '; '.join(refused + notes)
    busy = busy_release_runs()
    if busy:
        return None, 'a release is in progress, will retry: ' + '; '.join(busy)
    return target, '; '.join([f'promote {main_sha[:8]}..{target[:8]} ({len(git("rev-list", f"{main_sha}..{target}").split())} commits)'] + notes)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--main', default='origin/main')
    parser.add_argument('--preview', default='origin/preview')
    args = parser.parse_args(argv)
    try:
        target, reason = decide(args.main, args.preview)
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        target, reason = None, f'could not decide ({type(error).__name__}: {error})'
    print(('auto-promote: ' + reason), file=sys.stderr)
    for name, value in (('target', target or ''), ('reason', reason)):
        if os.environ.get('GITHUB_OUTPUT'):
            with open(os.environ['GITHUB_OUTPUT'], 'a') as out:
                out.write(f'{name}={value}\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
