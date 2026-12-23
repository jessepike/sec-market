"""After build.sh, check the quiet 25-supplier sample against the busy one in Chromium."""
from datetime import date, timedelta

from playwright.sync_api import expect, sync_playwright

from frontdoor_check import PRIVATE, keyboard_entry
from portfolio_check import LANDING, audit, ids, model, records
from smoke import HTML


QUIET = HTML + '?sample=quiet#home'
PANEL = '[data-portfolio-quiet]'
WIDTHS = ((1280, 800), (728, 800), (390, 844), (320, 720))


def alerts(page):
    return page.evaluate("pulseOverlay.derive({kind:'watch', list:pulseWatch.active(), screen:'home'})")


def compare(page, busy, original):
    watch = alerts(page)
    read = watch['list'].pop('read')
    original['list'].pop('read')
    assert watch['list'] == original['list']
    assert len(set(watch['list']['ids'])) == 25
    assert watch['pending'] == 0 and watch['total'] == original['pending'] == 11
    assert set(read) == {alert['id'] for alert in original['unread']}

    quiet = model(page)
    assert quiet['today'] == busy['today']
    assert not quiet['decisions'] and not quiet['followups']
    assert ids(quiet['renewals']) == ids(busy['renewals'])
    assert len(quiet['renewals']) == 8 and quiet['renewals'][0]['id'] == 'fortinet'
    assert len(busy['decisions']) == 6 and len(busy['followups']) == 7
    saved = records(page)
    for item in busy['decisions'] + busy['renewals']:
        review = saved[item['id']]['renewalReview']
        assert review['decision'] in ('renew', 'renegotiate', 'exit') and review['reason']
    assert not any(item['stale'] for item in quiet['items'])
    for task in busy['followups']:
        answers = saved[task['id']]['followups']
        answer = next(a for key, a in answers.items() if task['ask'] in key)
        assert answer['status'] == 'answered' and answer['note'].strip()
    # Calculate the first outstanding decision independently from the saved terms.
    future = []
    for supplier, entry in saved.items():
        if not entry.get('renewalReview'):
            notice = timedelta(days=entry['notice'] or 0)
            future.append((date.fromisoformat(entry['renewal']) - notice, supplier))
    assert min(future) == (date(2027, 4, 1), 'rubrik')
    return quiet


def browse(page):
    find = page.locator
    expect(find(PANEL)).to_be_visible()
    expect(find('.front-return')).to_contain_text('25 suppliers')
    expect(find('.front-return')).to_contain_text('Partial coverage')
    expect(find('main [data-state=green]:visible')).to_have_count(0)
    expect(find('.port-tabs:visible, .port-calendar:visible, .port-alerts:visible')).to_have_count(0)
    expect(find('[data-quiet-change]').first).to_be_visible()
    audit(page)
    find('#portfolio [href="#since"]').first.tap()
    expect(find('#rv-results article')).to_have_count(3)
    find('.hp-brand').tap()
    find('#portfolio [href="#watchlists/renewals"]').first.tap()
    expect(find('[data-bucket=upcoming] b')).to_have_text('8')
    find('.hp-brand').tap()
    find('[data-quiet-decision]').tap()
    expect(find('.ct-window')).to_contain_text('Rubrik')
    expect(find('.ct-window')).to_contain_text('Apr 1, 2027')
    find('.hp-brand').tap()


def reopen(page):
    find = page.locator
    find('#sample-exit').focus()
    keyboard_entry(page, find('[data-quiet-renewal]'))
    expect(find('.ct-window')).to_contain_text('Fortinet')
    outcome = find('#ct-review [name=decision]')
    expect(outcome).to_have_value('renew')
    for choice in ('pending', 'renew'):
        outcome.select_option(choice)
        find('#ct-review [name=reason]').fill('Check the sample scope again.')
        find('#ct-review [type=submit]').tap()
        find('.hp-brand').tap()
        expect(find('#portfolio')).to_be_visible()
        if choice == 'pending':
            expect(find(PANEL)).to_be_hidden()
            assert ids(model(page)['decisions']) == ['fortinet']
            find('.ho-card .ho-action').tap()
            expect(outcome).to_have_value('pending')
    expect(find(PANEL)).to_be_visible()


def exercise(page):
    find = page.locator
    page.goto(HTML + '#home')
    page.evaluate("pulseWatch.save({name:'Personal list 972',ids:['crwd'],groups:[]})")
    private = page.evaluate(PRIVATE)
    page.goto(LANDING)
    busy, original = model(page), alerts(page)
    find('.sample-bar [data-preview=quiet]').tap()
    expect(page).to_have_url(QUIET)
    expect(find('.sample-bar [data-preview=quiet]')).to_have_attribute('aria-current', 'page')
    quiet = compare(page, busy, original)
    browse(page)
    reopen(page)
    find('.sample-bar [data-preview=portfolio]').tap()
    expect(page).to_have_url(LANDING)
    assert model(page) == busy
    page.goto(QUIET)
    assert model(page) == quiet
    find('#sample-exit').tap()
    expect(find('main h1')).to_have_text('Personal list 972')
    assert page.evaluate(PRIVATE) == private


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in WIDTHS:
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion='reduce', has_touch=True)
            errors = []
            page.set_default_timeout(3500)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            exercise(page)
            assert not errors, errors
            page.close()
            print(f'{width}px quiet portfolio, navigation, reopened decision and sample isolation passed.', flush=True)
        browser.close()
