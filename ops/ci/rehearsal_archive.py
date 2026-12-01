#!/usr/bin/env python3
"""Rehearse on the evidence archive as it stood after the newest good collection.

A collection that fails after its first checkpoint still archives what it
downloaded. Its newer downloads then disagree with the newest good receipt, and
every rehearsal stopped on RETAINED_AUDIT_NEWER_TRANSPORT_REQUIRES_CHECK until a
later collection succeeded (Nov 23, and again Dec 1, when the fix the next
collection needed could not pass its own rehearsal).

The archive is a Git history, so the state the newest good collection left is
still there: every commit before the first commit of a later run. This moves the
rehearsal's evidence checkout to that commit. Release gates and collections never
call it; they always work on the archive head.
"""
import argparse
import json
import subprocess
import sys

LATEST = 'state/heads/latest-run.json'
PLANS = 'state/runs/*/plan.json'


def git(root, *args):
    return subprocess.run(['git', '-C', str(root), *args], check=True, capture_output=True, text=True).stdout.strip()


def good_commit(root):
    """Return (commit, reason). commit is None when the head is already right."""
    shallow = set(_shallow(root))
    last_good = git(root, 'log', '-1', '--format=%H', 'HEAD', '--', LATEST)
    if not last_good:
        return None, 'NO_COLLECTION_RECEIPT'
    if last_good in shallow:
        # A shallow boundary shows every file as added there, so the real
        # receipt commit may be older than the history fetched.
        return None, 'ARCHIVE_HISTORY_TOO_SHORT'
    later_runs = git(root, 'log', '--reverse', '--diff-filter=A', '--format=%H',
                     last_good + '..HEAD', '--', PLANS).split()
    if not later_runs:
        return None, 'HEAD_IS_NEWEST_GOOD_COLLECTION'
    return git(root, 'rev-parse', later_runs[0] + '^'), 'LATER_RUN_SET_ASIDE'


def _shallow(root):
    path = git(root, 'rev-parse', '--git-path', 'shallow')
    try:
        with open(path if path.startswith('/') else f'{root}/{path}') as handle:
            return handle.read().split()
    except FileNotFoundError:
        return []


def main(root):
    head = git(root, 'rev-parse', 'HEAD')
    commit, reason = good_commit(root)
    if commit is not None:
        git(root, 'checkout', '-q', '--detach', commit)
    result = {'archiveHead': head, 'rehearsalCommit': commit or head, 'reason': reason}
    print(json.dumps(result))
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', required=True)
    main(parser.parse_args().root)
    sys.exit(0)
