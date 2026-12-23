"""Check the offline, admin-only replay against its source records and Chromium."""
import argparse
import json
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
HISTORY = HERE.parent / 'daily-pipeline'
EVAL = HISTORY / 'evaluations' / '2026-11-02'
AUDIT = HISTORY / 'receipts' / 'scheduled-2026-11-02'


def load(path):
    return json.loads(path.read_text())


def verify_recordings(page):
    runs = load(AUDIT / 'github-runs.json')['runs']
    times = {str(r['id']): r['updated_at'][11:16] for r in runs}
    queue = load(EVAL / 'gap-action-queue.json')
    tasks = queue['actionCounts']
    gate = load(EVAL / 'inputs' / 'gate.json')
    intake = load(EVAL / 'inputs' / 'collection.json')
    publish = load(EVAL / 'inputs' / 'publication.json')
    audit = load(AUDIT / 'static-byte-verification.json')
    release = load(AUDIT / 'public-deployment-receipt.json')
    assert queue['runId'] == intake['runId'] == gate['runId']
    assert intake['executionCompleted'] and intake['outcome'] == 'completed_intake_with_gaps'
    assert intake['requiredTasks'] - intake['successfulTasks'] == queue['gapTasks'] == sum(tasks.values())
    assert all(c['result'] == 'pass' for c in gate['checks'].values())
    assert gate['result'] == 'pass' and publish['publication']['published']
    assert publish['publication']['githubRunId'] == gate['githubRunId']
    assert publish['publication']['releaseId'] == release['dataReleaseId']
    assert release['artifactSha256'] == audit['inventorySha256'] == gate['artifactSha256']
    assert audit['allArchiveMatch'] and audit['allPublicMatch']
    assert page.evaluate('recorded') == {
        'intake': intake['successfulTasks'], 'required': intake['requiredTasks'],
        'qualify': tasks['operator_qualification'], 'connections': tasks['transport_repair'],
        'format': tasks['parser_repair'], 'checks': len(gate['checks']), 'tests': gate['executedTests'],
        'build': len(audit['archiveChecks']), 'files': len(audit['publicChecks'])
    }
    nov = page.evaluate("derive({run:'nov'}).stages")
    for stage, source in zip(nov, [intake, gate, publish]):
        number = str(source['githubRunId'])
        assert number in stage['record'] and times[number] in stage['why']
    assert audit['queriedAt'][11:16] in nov[3]['stake']
    examples = [e[0] for e in nov[0]['examples']]
    assert examples == ['Check Point', 'Axonius', 'JFrog']
    for name, reason in zip(examples, ['NO_REGISTERED_DISCOVERY_SOURCE', 'HTTP_429', 'Q4_INDEX_INCOMPLETE:Q4_LIST_ROW_SCHEMA_INVALID']):
        assert any(r['supplierName'].startswith(name) and r['errorCode'] == reason for r in queue['rows'])
    oct_run = page.evaluate("derive({run:'oct'}).stages")
    for stage in nov + oct_run:
        assert (HERE / stage['source']).is_file()
    hold = load(HERE / oct_run[1]['source'])
    assert hold['published'] is False and hold['reason'] in oct_run[1]['record']
    assert str(hold['githubRunId']) in oct_run[1]['record']
    assert hold['nextNaturalAllowanceAt'] == '2026-10-25T00:00:00Z'


def check(page, width, shots):
    def capture(name, full=False):
        if shots:
            page.screenshot(path=shots / f'room-admin-{name}-{width}.png', full_page=full, animations='disabled')

    def fit():
        assert page.evaluate('''() => document.body.scrollWidth<=innerWidth &&
          [...document.querySelectorAll('button,select,summary,a')].filter(b=>b.getClientRects().length)
            .every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&
            (innerWidth>700||Math.min(r.width,r.height)>=44)})''')

    page.goto((HERE / 'index.html').as_uri())
    if width == 1280:
        verify_recordings(page)
    replay = page.locator('#replay')
    nodes = page.locator('.node')
    inspector = page.locator('#inspector')
    why = page.locator('#why > summary')
    receipt = page.locator('#receipt > summary')
    expect(inspector).to_be_hidden()
    expect(page.locator('#sync')).to_be_hidden()
    expect(nodes).to_have_count(4)
    assert not page.evaluate('document.getAnimations().length')
    fit()
    capture('nov')
    replay.focus()
    page.keyboard.press('Tab')
    expect(page.locator('#inspect')).to_be_focused()
    page.keyboard.press('Enter')
    expect(inspector).to_be_focused()
    expect(why).to_be_visible()
    expect(receipt).to_be_hidden()
    page.keyboard.press('Tab')
    page.keyboard.press('Tab')
    expect(why).to_be_focused()
    assert why.evaluate('e=>e.matches(":focus-visible")')
    why.press('Enter')
    expect(page.locator('#examples li')).to_have_count(3)
    expect(page.locator('#record')).to_be_hidden()
    capture('gaps', True)
    receipt.press('Enter')
    expect(page.locator('#record a')).to_be_visible()
    fit()
    page.keyboard.press('Escape')
    expect(page.locator('#inspect')).to_be_focused()
    for n in range(4):
        nodes.nth(n).click()
        expect(nodes.nth(n)).to_have_attribute('aria-expanded', 'true')
        expect(page.locator('#record')).to_be_hidden()
        page.locator('#close').click()
        expect(nodes.nth(n)).to_be_focused()
    replay.select_option('oct')
    page.locator('#inspect').click()
    capture('oct')
    page.locator('#snooze').click()
    expect(nodes.nth(1)).to_have_attribute('data-tone', 'red')
    expect(nodes.nth(1)).to_contain_text('Stopped, snoozed')
    expect(page.locator('#flag')).to_contain_text('Stopped, snoozed')
    fit()
    page.add_style_tag(content='html{filter:grayscale(1)}')
    capture('grey', True)
    page.evaluate("document.documentElement.style.filter='none'")
    replay.select_option('mismatch')
    expect(nodes.nth(3)).to_have_attribute('data-tone', 'red')
    expect(page.locator('.wire').last).to_have_attribute('data-tone', 'red')
    capture('mismatch')
    replay.select_option('clear')
    assert page.locator('.node[data-tone=green]').count() == 4
    assert page.locator('#sync i').evaluate('e=>getComputedStyle(e).animationName') == 'breathe'
    page.emulate_media(reduced_motion='reduce')
    page.locator('#inspect').click()
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")
    for mode, tone in [('stale', 'yellow'), ('sync', 'red')]:
        replay.select_option(mode)
        expect(page.locator('#sync')).to_have_attribute('data-tone', tone)
        assert page.locator('.node[data-tone=green]').count() == 0
        assert page.locator('#sync i').evaluate('e=>getComputedStyle(e).animationName') == 'none'
        expect(page.locator('#message')).to_contain_text('Last known')
        page.locator('#inspect').click()
        expect(inspector).to_contain_text('Record sync')
        fit()
        capture(mode, True)
    page.locator('#reset').click()
    expect(replay).to_have_value('nov')
    expect(inspector).to_be_hidden()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for w, h in [(1280, 800), (728, 800), (390, 844), (320, 700)]:
            page = browser.new_page(viewport={'width': w, 'height': h}, has_touch=w < 700)
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.on('request', lambda req: errors.append(req.url) if not req.url.startswith('file:') else None)
            page.set_default_timeout(2500)
            check(page, w, args.shots)
            page.close()
        browser.close()
    assert not errors, errors
    print('Admin replay passed. Archived receipts, keyboard, stop and sync states, touch targets, motion, local-only requests and console checked.')


if __name__ == '__main__':
    main()
