#!/usr/bin/env python3
"""Is the alerter alive? The check that does not depend on it.

Every other alert (ops/timer) runs in one Vercel project with one GitHub App, so
one bad deploy or expired key silences the clock, the repair loop and the alerts
together. This runs in GitHub Actions with no secret, reads only public pages and
this repository's run list, and reports by failing: GitHub then emails the owner
itself. It stays green while the alerter is doing its job, so its limits sit past
the alerter's own (30 h): red means the alerter should have spoken and may not
have.
"""
import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

SITE = 'https://securitymarketpulse.com'
TIMER = 'https://market-pipeline-timer.vercel.app/api/request'
COLLECTOR = 'subscription-collector.yml'
TIMER_TITLE = 'daily timer collection'
DATA_HOURS = 34
TIMER_HOURS = 27


def hours_since(text, now):
    return (now - datetime.fromisoformat(str(text).replace('Z', '+00:00'))).total_seconds() / 3600


def problems(observed, now):
    """Pure: what is wrong, from what was read. An unread value is a problem."""
    found = []
    if observed.get('home') != 200:
        found.append(f"The live site answered {observed.get('home') or 'nothing'}.")
    try:
        age = hours_since(observed['checkedAt'], now)
        if not -1 <= age <= DATA_HOURS:
            found.append(f'The live data is {age:.0f} hours old (limit {DATA_HOURS}).')
    except (KeyError, TypeError, ValueError):
        found.append('The live data could not be read.')
    try:
        age = hours_since(observed['timerStart'], now)
        if not age <= TIMER_HOURS:
            found.append(f'The Vercel timer last started a collection {age:.0f} hours ago (limit {TIMER_HOURS}).')
    except (KeyError, TypeError, ValueError):
        found.append('No collection started by the Vercel timer was found.')
    if observed.get('timerEndpoint') != 204:
        found.append(f"The Vercel timer project answered {observed.get('timerEndpoint') or 'nothing'}.")
    return found


def fetch(url, method='GET', headers=None):
    request = urllib.request.Request(url, method=method, headers={'User-Agent': 'pipeline-heartbeat', **(headers or {})})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return response.status, response.read(8_000_000)
    except urllib.error.HTTPError as error:
        return error.code, b''
    except (urllib.error.URLError, TimeoutError, OSError):
        return None, b''


def observe(get=fetch):
    observed = {'home': get(SITE + '/')[0]}
    try:
        observed['checkedAt'] = json.loads(get(SITE + '/daily-coverage.json')[1])['checkedAt']
    except (ValueError, KeyError, TypeError):
        pass
    observed['timerEndpoint'] = get(TIMER, 'OPTIONS', {'Origin': SITE})[0]
    url = (f"https://api.github.com/repos/{os.environ.get('GITHUB_REPOSITORY', 'jessepike/sec-market')}/actions/workflows/"
           f'{COLLECTOR}/runs?branch=main&event=workflow_dispatch&per_page=20')
    token = os.environ.get('GH_TOKEN')
    try:
        runs = json.loads(get(url, 'GET', {'Authorization': 'Bearer ' + token} if token else {})[1])['workflow_runs']
        observed['timerStart'] = next(r['created_at'] for r in runs if r['display_title'] == TIMER_TITLE)
    except (ValueError, KeyError, TypeError, StopIteration):
        pass
    return observed


def main():
    observed = observe()
    found = problems(observed, datetime.now(timezone.utc))
    print(json.dumps({'healthy': not found, 'problems': found, 'observed': observed}, indent=2))
    for text in found:
        print('::error title=alerter-heartbeat::' + text)
    return 1 if found else 0


if __name__ == '__main__':
    sys.exit(main())
