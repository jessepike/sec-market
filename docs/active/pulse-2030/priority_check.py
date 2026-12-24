"""Check the relationship between user-rated exposure and actual supplier deadlines."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from continuity_check import select_pro
from frontdoor_check import keyboard_entry
from portfolio_check import LANDING, model
from quiet_check import PANEL, QUIET, WIDTHS
from register_check import audit, expect_rows, link, row, shown
from residual_check import NORMAL, accept, action, blocked
from smoke import HTML, packet


PRIORITY = '[data-priority-home]'
OPEN = '[data-priority-open]'
ORDER = '[data-register-sort]'
RATING = '[data-register-rating]'
CRITICALITY_REASON = 'Alternate recovery service is now running in region 74.'
RATING_REASON = 'Recovery exercise 742 confirmed an effective secondary path.'


def register(page):
    return page.evaluate('riskRegister()')


def supplier(page, key):
    return next(i for i in register(page)['items'] if i['id'] == key)


def expanded(page, key):
    target = row(page, key)
    if not target.evaluate('e=>e.open'):
        target.locator(':scope > summary').tap()
    return target


def assess(page, button, field, value, reason, shots=None):
    button.tap()
    form = page.locator(f'#{field}-form')
    expect(form).to_be_visible()
    form.locator(f'[name="{field}"]').select_option(value)
    why = form.locator(f'[name="{field}Reason"]')
    why.fill('')
    blocked(form)
    why.fill(reason)
    audit(page, shots, field)
    form.locator('[type=submit]').tap()
    expect(form).to_be_hidden()


def classify(page, key, value, shots=None):
    button = expanded(page, key).locator('[data-criticality-edit]').first
    assess(page, button, 'criticality', value, CRITICALITY_REASON, shots)


def rate(page, risk, value, shots=None):
    target = expanded(page, risk['supplier']).locator(f'[data-risk-item="{risk["id"]}"]')
    assess(page, target.locator('[data-rating-edit]'), 'rating', value, RATING_REASON, shots)


def lead(page, name, key):
    expect(page.locator(PRIORITY)).to_contain_text(name)
    assert register(page)['lead']['supplier'] == key


def busy(page, shots):
    find = page.locator
    page.goto(LANDING)
    initial = register(page)
    assert len(initial['items']) == 25 and len(initial['open']) == 13
    assert {r['supplier'] for r in initial['high']} == {'rubrik', 'panw'}
    recovery = initial['lead']
    assert (recovery['supplier'], recovery['rating'], recovery['criticality']) == ('rubrik', 'High', 'Critical')
    okta = supplier(page, 'okta')['open'][0]
    assert (okta['rating'], okta['criticality']) == ('Moderate', 'Critical')
    assert okta['mitigationDays'] == -8 and recovery['mitigationDays'] == -2
    assert initial['overdue'][0]['supplier'] == 'okta'
    lead(page, 'Rubrik', 'rubrik')
    expect(find(PRIORITY)).to_have_attribute('data-quiet', 'false')
    expect(find(PRIORITY)).to_have_attribute('data-attention', 'true')
    audit(page, shots, 'priority')
    why = find('[data-priority-why]')
    why.locator('summary').tap()
    for field in ('ratingReason', 'criticalityReason'):
        expect(why).to_contain_text(recovery[field])
    why.locator('summary').tap()
    find('#sample-exit').focus()
    keyboard_entry(page, find(OPEN))
    expect(row(page, 'rubrik')).to_have_attribute('open', '')
    expect(find(ORDER)).to_have_value('priority')
    assert shown(page)[0] == 'rubrik'
    audit(page, shots, 'register')
    find(ORDER).select_option('deadline')
    assert shown(page)[0] == 'okta'
    find(ORDER).select_option('priority')
    assert shown(page)[0] == 'rubrik'
    find(RATING).select_option('high')
    expect_rows(page, ['rubrik', 'panw'])
    find(RATING).select_option('unknown')
    unknown = [r['supplier'] for r in initial['open'] if 'Unknown' in (r['rating'], r['criticality'])]
    expect_rows(page, unknown)
    assert not set(r['id'] for r in initial['priority']) & set(r['id'] for r in initial['unknown'])
    find('[data-register-reset]').tap()
    expect(find(RATING)).to_have_value('')
    expect_rows(page, [s['id'] for s in initial['items']])

    # Criticality applies to both supplier risks. Their independent ratings stay intact.
    classify(page, 'rubrik', 'Standard', shots)
    edited = supplier(page, 'rubrik')
    assert edited['criticality'] == 'Standard'
    assert all(r['criticality'] == 'Standard' for r in edited['open'])
    assert sorted(r['rating'] for r in edited['open']) == ['High', 'Low']
    assert CRITICALITY_REASON in str(edited['criticalityHistory'])
    assert 'Critical' in {h['criticality'] for h in edited['criticalityHistory']}
    find('.hp-brand').tap()
    lead(page, 'Palo Alto Networks', 'panw')
    link(page, 'all').tap()
    rate(page, recovery, 'Moderate', shots)
    edited = supplier(page, 'rubrik')
    saved = next(r for r in edited['open'] if r['id'] == recovery['id'])
    assert sorted(r['rating'] for r in edited['open']) == ['Low', 'Moderate']
    assert saved['rating'] == 'Moderate' and saved['ratingReason'] == RATING_REASON
    assert 'High' in {h.get('rating') for h in saved['history']}
    assert RATING_REASON in str(saved['history'])
    for value in ('owner', 'acceptedBy', 'acceptedOn', 'mitigationDue', 'nextReview'):
        assert saved[value] == recovery[value]
    assert register(page)['overdue'][0]['supplier'] == 'okta'
    selected = expanded(page, 'rubrik').locator(f'[data-risk-item="{saved["id"]}"]')
    selected.locator('[data-risk-renew]').tap()
    expect(find('.ct-window')).to_contain_text('Rubrik')
    expect(find('[data-risk-list]')).to_contain_text('Moderate')
    with page.expect_download() as pending:
        find('#ct-review [data-download]').tap()
    brief = pending.value.path().read_text()
    for text in ('Standard', 'Moderate', CRITICALITY_REASON, RATING_REASON):
        assert text in brief, text
    find('[data-dd-free]').tap()
    expect(find('[data-dd-free]')).to_have_attribute('aria-current', 'page')
    free = find('main').inner_html()
    find('.hp-agent').tap()
    public = str(packet(page))
    for text in (CRITICALITY_REASON, RATING_REASON):
        assert text not in public and text not in free
    find('#sample-replay').tap()
    lead(page, 'Rubrik', 'rubrik')
    assert register(page) == initial
    link(page, 'all').tap()
    rate(page, okta, 'High')
    find('.hp-brand').tap()
    lead(page, 'Okta', 'okta')


def quiet(page):
    page.goto(QUIET)
    expect(page.locator(PANEL)).to_be_visible()
    expect(page.locator(PRIORITY)).to_have_attribute('data-quiet', 'true')
    expect(page.locator(PRIORITY)).to_have_attribute('data-attention', 'false')
    assert not register(page)['overdue']
    review = supplier(page, 'okta')['open'][0]
    link(page, 'all').tap()
    rate(page, review, 'High')
    page.locator('.hp-brand').tap()
    expect(page.locator(PANEL)).to_be_hidden()
    item = next(i for i in model(page)['items'] if i['id'] == 'okta')
    assert item['stale'] and item['recorded']
    assert not register(page)['overdue']
    page.goto(HTML + '?sample=free#home')
    expect(page.locator(PRIORITY)).to_have_count(0)
    assert not register(page)
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')


def local(page):
    page.goto(NORMAL)
    select_pro(page, 'okta', 'Check the service transition.')
    accept(page, action(page, 'add'), 'okta')
    page.locator('[data-open-watch]').first.tap()
    page.locator('[href="#watchlists/register"]').first.tap()
    target = row(page, 'okta')
    expect(target).to_contain_text('Unknown')
    risk = supplier(page, 'okta')['open'][0]
    assert risk['rating'] == risk['criticality'] == 'Unknown'
    assert not register(page)['priority']
    page.locator(RATING).select_option('unknown')
    expect_rows(page, ['okta'])
    page.locator('[data-register-reset]').tap()
    classify(page, 'okta', 'Critical')
    assert supplier(page, 'okta')['open'][0]['rating'] == 'Unknown'
    assert not register(page)['priority']
    rate(page, risk, 'High')
    page.reload()
    expect(target).to_contain_text('High')
    now = register(page)['lead']
    assert now['id'] == risk['id'] and now['criticality'] == 'Critical'
    assert now['ratingReason'] == RATING_REASON and now['criticalityReason'] == CRITICALITY_REASON


def check(browser, width, height, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(3500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    try:
        busy(page, shots)
        quiet(page)
        if width == 1280:
            local(page)
    finally:
        page.close()
        assert not errors, errors
    print(f'{width}px rating, priority, history, renewal and privacy passed.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in WIDTHS:
            check(browser, width, height, args.shots)
        browser.close()
