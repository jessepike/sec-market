"""Catch a contract change that would stop retained reviews from carrying over.

Every collection re-checks documents reviewed under earlier contracts against
today's contract (separation.bridge). A change the bridge refuses makes the live
collection fail outright: on 2026-12-01 a budget change (D-156) and appended
sources (D-157) stopped both of that day's collections. The rehearsal rebuilds
with the archived contract, so it never saw the candidate contract.

This check runs first in every rehearsal. It bridges each archived contract to
the candidate contract and to the contract the newest collection used. A source
that bridges today but would be refused under the candidate is a regression: the
next collection would stop on it.
"""
import json
from pathlib import Path

from contracts import digest
from separation import bridge


def _refused(original, current):
    known = {source['id'] for source in original['sources']}
    refused = set()
    for source in current['sources']:
        if source['id'] not in known:
            continue
        try:
            bridge(original, current, source['id'])
        except (ValueError, RuntimeError, KeyError, TypeError):
            refused.add(source['id'])
    return refused


def newly_refused(contracts_dir, base, candidate):
    """Map each archived contract digest to sources the candidate newly refuses."""
    if digest(base) == digest(candidate):
        return {}
    regressions = {}
    for path in sorted(Path(contracts_dir).glob('*.json')):
        original = json.loads(path.read_text())
        lost = _refused(original, candidate) - _refused(original, base)
        if lost:
            regressions[digest(original)] = sorted(lost)
    return regressions
