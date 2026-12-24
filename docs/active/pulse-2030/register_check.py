"""Check the 25-supplier Pro risk register and front door after build.sh."""
import argparse
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from continuity_check import select_pro
from frontdoor_check import keyboard_entry
from portfolio_check import LANDING, model, records
from quiet_check import PANEL, QUIET, WIDTHS
from redlines_check import submit
from residual_check import NORMAL, RISK_AUDIT, TITLE, accept, action, blocked
from smoke import HTML, check_width, packet


AUDIT = RISK_AUDIT.replace("const parts = '", "const parts = '[data-priority-home],#criticality-form,"
                          "#rating-form,[data-register-home],[data-register],")
LIST = '[data-register]'
ROW = '[data-register-row]'
PRIVATE = 'Restore drill 4721 confirmed full recovery.'


def audit(page, shots=None, screen=None):
    page.evaluate('document.fonts.ready')
    check_width(page)
    report = page.evaluate(AUDIT)
    assert report['controls'] and report['min'] >= 4.5, report
    assert not any(report[key] for key in ('small', 'moving', 'faint')), report
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")
    if shots and screen:
        width = page.viewport_size['width']
        page.screenshot(path=shots / f'register-{screen}-{width}.png')
        if width == 728:
            style = page.add_style_tag(content='html { filter: grayscale(1) }')
            page.screenshot(path=shots / f'register-{screen}-grey.png')
            style.evaluate('e=>e.remove()')


def inventory(page):
    # Count risk records for mitigations and reviews, distinct suppliers for renewals.
    watch = page.evaluate('pulseWatch.active()')
    raw = records(page)
    today = date(2026, 12, 22)
    register = page.evaluate('riskRegister()')
    items = {s['id']: s for s in register['items']}
    assert register['today'] == str(today)
    assert len(items) == len(register['items']) == 25 and set(items) == set(watch['ids'])
    groups = dict(overdue=[], reviews=[], renewals=[], all=list(items))
    for supplier, item in items.items():
        due = date.fromisoformat(watch['renewals'][supplier])
        contract = watch['contracts'][supplier]
        notice = due - timedelta(days=contract['notice']) if contract['auto'] == 'yes' else None
        assert item['noticeBy'] == (str(notice) if notice else None)
        assert item['renewal'] == str(due)
        if 0 <= (due - today).days <= 90:
            groups['renewals'].append(supplier)
        saved = raw[supplier].get('risks', [])
        assert sorted(r['id'] for r in saved) == sorted(r['id'] for r in item['risks'])
        for risk in saved:
            if risk.get('closed'):
                continue
            if not risk.get('mitigationDone') and risk.get('mitigationDue') and risk['mitigationDue'] < str(today):
                groups['overdue'].append(supplier)
            if 0 < (date.fromisoformat(risk['reviewOn']) - today).days <= 30:
                groups['reviews'].append(supplier)
    assert set(groups['overdue']) == {'okta', 'panw', 'rubrik'}
    assert len(groups['reviews']) == 5 and len(groups['renewals']) == 8
    assert 'cyera' in set(groups['reviews']) & set(groups['renewals'])
    assert len(items['rubrik']['risks']) == 2
    assert not items['fortinet']['risks'] and 'fortinet' in groups['renewals']
    assert len(register['open']) == 13 and not register['due']
    return groups, items


def link(page, key):
    return page.locator(f'[data-register-link="{key}"]')


def shown(page):
    return page.locator(ROW + ':visible').evaluate_all('rows=>rows.map(e=>e.dataset.registerRow)')


def expect_rows(page, suppliers):
    expected = sorted(set(suppliers))
    expect(page.locator(ROW + ':visible')).to_have_count(len(expected))
    assert sorted(shown(page)) == expected


def row(page, supplier):
    return page.locator(f'[data-register-row="{supplier}"]')


def browse(page, groups, items, shots):
    find = page.locator
    audit(page, shots, 'home')
    for key in ('overdue', 'reviews', 'renewals', 'all'):
        launch = link(page, key)
        if key != 'all':
            expect(launch.locator('b').first).to_have_text(str(len(groups[key])))
        if key == 'overdue':
            find('#sample-exit').focus()
            keyboard_entry(page, launch)
        else:
            launch.tap()
        expect(find(LIST)).to_be_visible()
        expect_rows(page, groups[key])
        if key == 'all':
            break
        audit(page)
        find('.hp-brand').tap()
    audit(page, shots, 'list')
    assert shown(page)[0] == 'rubrik'
    find('[data-register-sort]').select_option('deadline')
    assert shown(page)[0] == 'okta'
    find('[data-register-sort]').select_option('priority')
    owner = items['okta']['open'][0]['owner']
    find('[data-register-owner]').select_option(owner)
    expect_rows(page, [k for k, item in items.items() if any(r['owner'] == owner for r in item['open'])])
    search = find('[data-register-search]')
    search.fill('okta')
    expect_rows(page, ['okta'])
    search.fill('no such supplier 712')
    expect_rows(page, [])
    find('[data-register-reset]').tap()
    expect_rows(page, groups['all'])
    rubrik = row(page, 'rubrik')
    rubrik.locator(':scope > summary').tap()
    for risk in items['rubrik']['open']:
        expect(rubrik).to_contain_text(risk['title'])
    empty = row(page, 'fortinet')
    empty.locator(':scope > summary').tap()
    expect(empty.locator('[data-risk-item]')).to_have_count(0)
    find('[data-register-filter=overdue]').tap()
    expect_rows(page, groups['overdue'])


def editor(page, risk):
    supplier = row(page, risk['supplier'])
    if not supplier.evaluate('el=>el.open'):
        supplier.locator(':scope > summary').tap()
    current = supplier.locator(f'[data-risk-item="{risk["id"]}"]')
    for field in ('title', 'owner', 'acceptedBy', 'plan'):
        expect(current).to_contain_text(risk[field])
    current.locator('[data-risk-update]').tap()
    form = page.locator('#risk-form')
    expect(form).to_be_visible()
    expect(form.locator('[name=mitigationDue]')).to_have_value(risk['mitigationDue'])
    return form


def complete(page, groups, items, shots):
    find = page.locator
    risk = items['okta']['overdue'][0]
    original = records(page)
    form = editor(page, risk)
    audit(page, shots, 'update')
    form.locator('[name=mitigationDone]').check()
    form.locator('[name=evidence]').fill('')
    blocked(form)
    form.locator('[name=evidence]').fill(risk['evidence'])
    blocked(form)
    submit(form, evidence=PRIVATE)
    updated = records(page)
    assert all(updated[key] == value for key, value in original.items() if key != 'okta')
    saved = next(r for r in updated['okta']['risks'] if r['id'] == risk['id'])
    assert saved['mitigationDone'] and saved['completedOn'] == '2026-12-22'
    assert not saved.get('closed') and saved['reviewOn'] == risk['reviewOn']
    assert saved['acceptedBy'] == risk['acceptedBy'] and PRIVATE in str(saved['history'])
    find('.hp-brand').tap()
    expect(link(page, 'overdue').locator('b').first).to_have_text('2')
    link(page, 'overdue').tap()
    expect_rows(page, ['panw', 'rubrik'])
    find('[data-register-filter=reviews]').tap()
    expect_rows(page, groups['reviews'])
    okta = row(page, 'okta')
    okta.locator(':scope > summary').tap()
    okta.locator('[data-risk-renew]').first.tap()
    expect(find('.ct-window')).to_contain_text('Okta')
    expect(find('[data-risk-list]')).to_contain_text(PRIVATE)
    expect(find('#ct-review [name=riskAcknowledged]')).to_be_visible()
    with page.expect_download() as pending:
        find('#ct-review [data-download]').tap()
    assert PRIVATE in pending.value.path().read_text()
    find('.hp-agent').tap()
    public = str(packet(page))
    for token in (PRIVATE, risk['acceptedBy'], risk['owner'], risk['plan']):
        assert token not in public
    find('#sample-replay').tap()
    expect(link(page, 'overdue').locator('b').first).to_have_text('3')
    assert records(page) == original


def quiet(page):
    find = page.locator
    page.goto(QUIET)
    expect(find(PANEL)).to_be_visible()
    assert not page.evaluate('riskRegister().overdue.length')
    link(page, 'all').tap()
    risk = next(r for r in page.evaluate('riskRegister().open') if r['supplier'] == 'okta')
    assert risk['mitigationDone']
    form = editor(page, risk)
    form.locator('[name=mitigationDone]').uncheck()
    submit(form, mitigationDue='2026-12-21')
    find('.hp-brand').tap()
    expect(find(PANEL)).to_be_hidden()
    expect(link(page, 'overdue').locator('b').first).to_have_text('1')
    assert next(i for i in model(page)['items'] if i['id'] == 'okta')['stale']
    link(page, 'overdue').tap()
    expect_rows(page, ['okta'])
    page.goto(HTML + '?sample=free#watchlists/register')
    expect(find('[data-register], [data-register-home], [data-risk-item]')).to_have_count(0)
    assert not page.evaluate('riskRegister()')
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')


def local_watchlist(page):
    find = page.locator
    page.goto(NORMAL)
    select_pro(page, 'okta', 'Check whether records can be restored.')
    accept(page, action(page, 'add'), 'okta')
    find('[data-open-watch]').first.tap()
    find('[href="#watchlists/register"]').first.tap()
    expect(row(page, 'okta')).to_contain_text(TITLE)
    risk = page.evaluate('riskRegister().open[0]')
    assert not risk['mitigationDue'] and not risk['mitigationOverdue']
    today = date.fromisoformat(page.evaluate('riskRegister().today'))
    submit(editor(page, risk), mitigationDue=str(today - timedelta(days=1)))
    page.reload()
    expect(find('[data-register-filter=overdue] b')).to_have_text('1')
    find('.hp-brand').tap()
    link(page, 'overdue').tap()
    expect_rows(page, ['okta'])
    expect(row(page, 'okta')).to_contain_text(TITLE)


def check(browser, width, height, shots):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(3500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    try:
        page.goto(LANDING)
        groups, items = inventory(page)
        browse(page, groups, items, shots)
        complete(page, groups, items, shots)
        quiet(page)
        if width == 1280:
            local_watchlist(page)
    finally:
        page.close()
        assert not errors, errors
    print(f'{width}px register, deadlines, mitigation, renewal and privacy passed.', flush=True)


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
