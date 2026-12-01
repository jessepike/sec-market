#!/usr/bin/env python3
"""Refuse a promotion whose exact code has no finished, green preview checks.

Called by .githooks/pre-push on PROMOTE=1. On Nov 30 a contract change reached
main with every rehearsal of it cancelled (the last hit its time limit), and the
next morning's collections failed. A rule that lives only in a document is not a
control.

A workflow runs only when its paths change, so the run that covers a commit is the
one on the newest ancestor that changed those paths. Bot data commits (generated
data, the weekly funding feed) start no run and change no code; they are passed
over. The owner can promote over a red check by saying so: PROMOTE_OVER_RED="<the
owner's words>" (kept for a fix that the checks themselves block).
"""
import argparse
import fnmatch
import json
import os
import subprocess
import sys

REPO = 'jessepike/sec-market'
# Data the publisher and the funding job commit with the workflow token.
DATA_ONLY = ('web/src/data/generated/*', 'web/src/data/funding/feed.json')
# The path filters of the two workflows (web.yml, market-gate-rehearsal.yml).
CHECKS = {
    'web.yml': ('web/*', 'contracts/*', 'ops/*', '.github/workflows/web.yml'),
    'market-gate-rehearsal.yml': ('web/*', 'contracts/*', 'ops/ci/*', '.github/workflows/market-gate-rehearsal.yml'),
}


def relevant(path, patterns):
    if any(fnmatch.fnmatch(path, p) for p in DATA_ONLY):
        return False
    return any(fnmatch.fnmatch(path, p) for p in patterns)


def verdict(workflow, commits, runs):
    """commits: newest first, [(sha, [paths])] for main..candidate.
    runs: {sha: [(status, conclusion)]}, newest first. None when the candidate is covered."""
    patterns = CHECKS[workflow]
    newest = next((i for i, (_, paths) in enumerate(commits) if any(relevant(p, patterns) for p in paths)), None)
    if newest is None:
        return None
    # A push starts one run, on its tip. The run must be on the newest commit that
    # changed these paths, or on a later commit of the same push (which holds it).
    for sha, _ in commits[:newest + 1]:
        for status, conclusion in runs.get(sha, []):
            if status != 'completed':
                return f'{workflow} is still running on {sha[:8]}'
            if conclusion == 'success':
                return None
            return f'{workflow} ended "{conclusion}" on {sha[:8]}'
    return f'{workflow} has no run covering {commits[newest][0][:8]}'


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True, check=True).stdout


def commits_between(base, tip):
    out = []
    for sha in git('rev-list', f'{base}..{tip}').split():
        out.append((sha, git('diff-tree', '--no-commit-id', '--name-only', '-r', '-m', sha).split('\n')))
    return out


def runs_for(workflow):
    raw = subprocess.run(['gh', 'api', f'repos/{REPO}/actions/workflows/{workflow}/runs?branch=preview&per_page=100'],
                         capture_output=True, text=True, timeout=60, check=True).stdout
    found = {}
    for run in json.loads(raw)['workflow_runs']:
        found.setdefault(run['head_sha'], []).append((run['status'], run['conclusion']))
    return found


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('candidate')
    parser.add_argument('--base', default='origin/main')
    args = parser.parse_args(argv)
    try:
        commits = commits_between(args.base, args.candidate)
        refused = [r for r in (verdict(w, commits, runs_for(w)) for w in CHECKS) if r]
    except (OSError, ValueError, KeyError, subprocess.SubprocessError) as error:
        refused = [f'the checks could not be read ({type(error).__name__}; needs the gh CLI signed in)']
    if not refused:
        print('promotion preflight: preview checks are green for this code.', file=sys.stderr)
        return 0
    for reason in refused:
        print('promotion preflight: ' + reason, file=sys.stderr)
    words = os.environ.get('PROMOTE_OVER_RED', '').strip()
    if len(words) >= 8:
        print('promotion preflight: promoting over this on the owner\'s words: ' + words, file=sys.stderr)
        return 0
    print('promotion preflight refused. Wait for green, or with the owner\'s explicit yes set '
          'PROMOTE_OVER_RED="<their words>".', file=sys.stderr)
    return 1


if __name__ == '__main__':
    sys.exit(main())
