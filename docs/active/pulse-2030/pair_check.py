"""Check the two fictional agreement drafts and buyer questions after build.sh."""
import argparse
from datetime import date, timedelta

from playwright.sync_api import expect, sync_playwright

from frontdoor_check import keyboard_entry
from overlay_check import AUDIT
from smoke import HTML, check_width, packet


ROUTE = HTML + '?sample=contracts#diligence/pro/decide/sample-a'
ENTRY = HTML + '#diligence/pro/shortlist/sample-a'
PRIVATE = 'Our service desk requests a revised trigger 3218.'
OWNER = 'Trial reviewer 6681'
PAIR_AUDIT = AUDIT.replace("const parts = '", "const parts = '.tr,#drawer:has(pre),")
WIDTHS = {1280: 800, 728: 800, 390: 844, 320: 720}


def review(page):
    return page.evaluate("termReview.read(['sample-a','sample-b'])")


def rows(page):
    return {row['key']: row for row in page.evaluate(
        "agreementPair.compare(termReview.read(['sample-a','sample-b']))")}


def audit(page):
    page.evaluate('document.fonts.ready')
    check_width(page)
    result = page.evaluate(PAIR_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[key] for key in ('small', 'faint', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")


def documents(page, initial):
    sources = page.evaluate('agreementPair.documents')
    assert set(sources) == {'sample-a', 'sample-b'}
    for key, title, days, notice in [('sample-a', 'Supplier A', 15, 90), ('sample-b', 'Supplier B', 60, 30)]:
        body = sources[key]
        assert title in body and 'fictional' in body.lower()
        terms = initial['terms'][key]
        assert terms['days'] == days and terms['notice'] == notice
        assert terms['renewal'] == '2027-09-30'
        for field, quote in terms.items():
            if field.endswith('Quote') and quote:
                assert quote in body, (field, quote)
        page.locator(f'[data-pair-doc={key}]').tap()
        drawer = page.locator('#drawer')
        expect(drawer.locator('pre')).to_have_text(body)
        assert drawer.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        audit(page)
        with page.expect_download() as request:
            drawer.locator('[data-pair-download]').tap()
        assert request.value.path().read_text().strip() == body.strip()
        page.keyboard.press('Escape')
        expect(drawer).to_be_hidden()


def compare(page):
    find = page.locator
    expect(find('#tr-need')).to_have_value('45')
    expect(find('[data-tr-gap=sample-a]')).to_contain_text('30 days short')
    expect(find('[data-tr-gap=sample-b]')).to_contain_text('15 days extra')
    model = rows(page)
    assert {key: r['kind'] for key, r in model.items()} == {
        'exit': 'gap', 'renewal': 'different', 'incident': 'different',
        'deletion': 'unknown', 'support': 'unknown', 'data': 'same'}
    for side, notice in [('a', 90), ('b', 30)]:
        by = date(2027, 9, 30) - timedelta(days=notice)
        deadline = by.strftime('%b %-d, %Y')
        expect(find(f'[data-tr-deadline=sample-{side}]')).to_contain_text(deadline)
    for side, hours, trigger in [('a', 24, 'confirm'), ('b', 48, 'susp')]:
        summary = model['incident'][side].lower()
        assert str(hours) in summary and trigger in summary, summary
    expect(find('[data-pair-topic=data]')).to_be_hidden()
    expect(find('[data-pair-topic]:visible')).to_have_count(5)
    find('[data-pair-filter=all]').tap()
    expect(find('[data-pair-topic]:visible')).to_have_count(6)
    sources = page.evaluate('agreementPair.documents')
    terms = review(page)['terms']
    for key, row in model.items():
        summary = find(f'[data-pair-topic={key}] > summary')
        for text in (row['a'], row['b']):
            expect(summary).to_contain_text(text)
        assert summary.evaluate('e=>e.scrollWidth<=e.clientWidth+1'), key
        sections = find(f'[data-pair-note={key}] .pair-sources > div')
        expect(sections).to_have_count(2)
        for index, supplier in enumerate(['sample-a', 'sample-b']):
            section = sections.nth(index)
            if key == 'deletion' and supplier == 'sample-a':
                expect(section.locator('q')).to_have_count(0)
                expect(section).to_contain_text('Source unknown')
                continue
            clause = section.locator('q').text_content()
            assert clause in sources[supplier] and terms[supplier][key+'Quote'] in clause
    audit(page)
    find('[data-pair-filter=different]').tap()
    expect(find('[data-pair-topic=data]')).to_be_hidden()
    return model


def expand(page, key):
    group = page.locator(f'[data-pair-topic={key}]')
    if not group.evaluate('el=>el.open'):
        group.locator('summary').first.tap()
    return group


def negotiate(page, row):
    find = page.locator
    find('[data-pair-filter=different]').focus()
    summary = find('[data-pair-topic=exit] > summary')
    if summary.evaluate('e=>e.parentElement.open'):
        summary.tap()
    keyboard_entry(page, summary)
    note = find('[data-pair-note=exit]')
    expect(note).to_be_visible()
    for value in [row['impact'], row['ask']]:
        assert value
        expect(note).to_contain_text(value)
    audit(page)
    add = find('[data-pair-add=exit]')
    before = len(review(page)['tasks'])
    add.tap()
    expect(add).to_be_disabled()
    current = review(page)['tasks']
    assert len(current) == before + 1
    task = next(t for t in current if t['ask'] == row['ask'])
    assert task['owner'] == row['owner'] and task['supplier'] == row['supplier']
    index = current.index(task)
    find('[data-dd-tab=brief]').tap()
    expect(find('.tr-tasks')).to_contain_text(row['ask'])
    find('[data-tr-actions]').tap()
    field = find('#tr-followups fieldset').nth(index)
    expect(field.locator('[name=ask]')).to_have_value(row['ask'])
    field.locator('[name=owner]').fill(OWNER)
    find('#tr-followups [type=submit]').tap()
    expect(find('.tr-tasks')).to_contain_text(OWNER)
    with page.expect_download() as request:
        find('[data-tr-download]').tap()
    report = request.value.path().read_text()
    assert OWNER in report and row['ask'] in report and 'fictional' in report.lower()
    find('[data-dd-tab=contracts]').tap()
    expand(page, 'exit')
    expect(add).to_be_disabled()
    assert sum(t['ask'] == row['ask'] for t in review(page)['tasks']) == 1


def edit(page, previous):
    find = page.locator
    find('#tr-need').fill('55')
    expect(find('[data-tr-gap=sample-a]')).to_contain_text('40 days short')
    assert rows(page)['exit']['impact'] != previous['exit']['impact']
    find('[data-tr-edit=sample-a]').tap()
    form = find('#tr-editor')
    form.locator('[name=days]').fill('70')
    form.locator('[name=exit]').fill('Additional time to export.')
    form.locator('[name=exitRef]').fill('Extension signed in trial')
    form.locator('[name=incident]').fill(PRIVATE)
    form.locator('[name=notice]').fill('45')
    form.locator('[type=submit]').tap()
    expect(find('[data-tr-gap=sample-a]')).to_contain_text('15 days extra')
    expect(find('[data-tr-deadline=sample-a]')).to_contain_text('Aug 16, 2027')
    updated = rows(page)
    assert updated['exit']['kind'] != 'gap'
    assert PRIVATE in updated['incident']['a']
    assert previous['incident']['impact'] != updated['incident']['impact']
    incident = expand(page, 'incident')
    expect(incident).to_contain_text(PRIVATE)
    expect(incident).not_to_contain_text('after confirming unauthorized access')
    find('[data-tr-save]').tap()
    find('[data-dd-free]').tap()
    expect(find('main')).not_to_contain_text(PRIVATE)
    find('.hp-agent').tap()
    public = str(packet(page))
    assert OWNER not in public and PRIVATE not in public
    find('#sample-replay').tap()
    expect(page).to_have_url(ROUTE)
    expect(find('#tr-need')).to_have_value('45')
    assert review(page)['need'] == 45
    assert PRIVATE not in str(review(page)) and OWNER not in str(review(page))


def check(browser, width):
    errors = []
    page = browser.new_page(viewport={'width': width, 'height': WIDTHS[width]},
                            reduced_motion='reduce', has_touch=True)
    page.set_default_timeout(3600)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    page.goto(ENTRY)
    storage = page.evaluate('JSON.stringify(localStorage)')
    page.locator('[data-pair-entry]').first.tap()
    expect(page).to_have_url(ROUTE)
    initial = review(page)
    audit(page)
    documents(page, initial)
    model = compare(page)
    negotiate(page, model['exit'])
    edit(page, model)
    assert page.evaluate('JSON.stringify(localStorage)') == storage
    assert not errors, errors
    page.close()
    print(f'{width}px agreement excerpts, comparison, negotiation, recalculation and privacy passed.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--width', type=int, choices=WIDTHS)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in ([args.width] if args.width else WIDTHS):
            check(browser, width)
        browser.close()
