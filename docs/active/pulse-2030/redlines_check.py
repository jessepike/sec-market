"""Run after build.sh. Exercise the Pro redline tracker locally in Chromium."""
import argparse

from playwright.sync_api import expect, sync_playwright

from frontdoor_check import keyboard_entry
from overlay_check import AUDIT
from pair_check import WIDTHS, expand, review
from smoke import HTML, check_width, packet


DEMO = HTML + '?sample=contracts#diligence/pro/redlines/sample-a'
NORMAL = HTML + '#diligence/pro/decide/sample-a'
TAB = '[data-dd-tab=redlines]'
DETAIL = '.rl-detail'
PRIVATE = 'Customer may download a test export under provision 5149.'
OWNER = 'Procurement reviewer 6721'
RECEIPT = 'Final draft v9, section 12'
EXIT = ('sample-a', 'exit')
REMOVAL = ('sample-a', 'deletion')
RL_AUDIT = AUDIT.replace("const parts = '", "const parts = 'main,#rl-form,#rl-new,").replace(
    'input,select,summary', 'input,select,textarea,summary')


def audit(page):
    page.evaluate('document.fonts.ready')
    check_width(page)
    result = page.evaluate(RL_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[k] for k in ('small', 'faint', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")


def record(page, key=EXIT):
    rows = page.evaluate("redlines.list(termReview.read(['sample-a','sample-b']))")
    chosen = [entry for entry in rows if (entry['supplier'], entry['topic']) == key]
    assert len(chosen) == 1, (key, len(chosen))
    return chosen[0]


def row(page, key=EXIT):
    supplier, topic = key
    return page.locator(f'[data-rl-row][data-supplier={supplier}][data-topic={topic}]')


def form_for(page, action):
    page.locator(DETAIL + f' [data-rl-{action}]').tap()
    form = page.locator('#rl-form')
    expect(form).to_be_visible()
    return form


def submit(form, **data):
    for field, value in data.items():
        form.locator(f'[name={field}]').fill(value)
    form.locator('button[type=submit]').tap()
    expect(form).to_be_hidden()


def change(page, action, status, **data):
    submit(form_for(page, action), **data)
    expect(row(page)).to_have_attribute('data-status', status)
    assert record(page)['status'] == status


def cannot_close(page, form, text, reference, confirm=True):
    form.locator('[name=final]').fill(text)
    form.locator('[name=receipt]').fill(reference)
    if confirm:
        form.locator('[name=confirmed]').check()
    button = form.locator('button[type=submit]')
    if button.is_enabled():
        button.tap()
    expect(form).to_be_visible()
    assert record(page)['status'] == 'agreed'


def demo(page):
    find = page.locator
    page.goto(DEMO)
    expect(find(DETAIL)).to_be_visible()
    state = review(page)
    original = page.evaluate('agreementPair.documents')
    initial = record(page)
    assert initial['status'] == 'counter'
    expect(find('.rl-list h2')).to_contain_text('3 open · 1 resolved')
    assert '15' in initial['original'] and initial['original'] in original['sample-a']
    assert '45' in initial['proposal'] and '30' in initial['counter']
    assert initial['counterGap'] == 15
    assert record(page, ('sample-b', 'incident'))['status'] == 'agreed'
    assert record(page, ('sample-b', 'support'))['status'] == 'resolved'
    audit(page)
    diff = find(DETAIL + ' .rl-diff')
    expect(diff.locator('del').first).to_be_visible()
    expect(diff.locator('ins').first).to_be_visible()
    for omitted, expected in [('ins', initial['original']), ('del', initial['proposal'])]:
        content = diff.evaluate('(e, tag) => {const n=e.cloneNode(true); n.querySelectorAll(tag).forEach(el=>el.remove()); return n.textContent}', omitted)
        assert content == expected

    # A missing provision is an insertion. No invented original text.
    find('[data-dd-tab=contracts]').tap()
    expand(page, 'deletion').locator('[data-pair-redline=deletion]').tap()
    expect(find(DETAIL)).to_contain_text('Supplier A')
    deletion = record(page, REMOVAL)
    assert deletion['status'] == 'draft' and not deletion['original'] and deletion['proposal']
    expect(diff.locator('ins').first).to_be_visible()
    expect(diff.locator('del')).to_have_count(0)

    find('[data-dd-tab=contracts]').tap()
    # Hash navigation replaces the tab bar. Focus the new tab after it is active.
    find('[data-dd-tab=contracts][aria-current=page]').focus()
    keyboard_entry(page, find(TAB))
    row(page).tap()
    expect(find(DETAIL)).to_contain_text('Supplier A')
    updated = initial['proposal'] + ' ' + PRIVATE
    form = form_for(page, 'edit')
    audit(page)
    submit(form, owner=OWNER, due='2027-05-11', proposal=updated)
    item = record(page)
    assert item['status'] == 'draft' and item['owner'] == OWNER and item['due'] == '2027-05-11'
    assert item['proposal'] == updated and item['original'] == initial['original']
    counter = updated.replace('45', '40')
    change(page, 'waiting', 'waiting')
    change(page, 'counter', 'counter', counter=counter)
    assert record(page)['counter'] == counter
    change(page, 'agree', 'agreed', agreed=updated)
    assert record(page)['agreed'] == updated

    # Agreement alone cannot resolve the item. Require the final words and receipt.
    verify = form_for(page, 'verify')
    cannot_close(page, verify, updated, RECEIPT, confirm=False)
    cannot_close(page, verify, counter, RECEIPT)
    cannot_close(page, verify, updated, '')
    verify.locator('[name=final]').fill(updated)
    verify.locator('[name=receipt]').fill(RECEIPT)
    verify.locator('[name=confirmed]').check()
    submit(verify)
    item = record(page)
    assert item['status'] == 'resolved' and item['final'] == updated and item['receipt'] == RECEIPT
    assert record(page, REMOVAL) == deletion
    expect(find('.rl-list h2')).to_contain_text('2 open · 2 resolved')
    with page.expect_download() as download:
        find('[data-rl-download]').tap()
    assert download.value.path().read_text() == updated
    assert page.evaluate('agreementPair.documents') == original
    assert review(page)['terms'] == state['terms']
    history = find('[data-rl-history]')
    if not history.evaluate('node=>node.open'):
        history.locator(':scope > summary').tap()
    assert len(item['history']) >= len(initial['history']) + 5
    assert any(event['counter'] == counter for event in item['history'])
    audit(page)

    find('[data-dd-tab=brief]').tap()
    expect(find('[data-rl-brief]')).to_contain_text('Supplier A')
    with page.expect_download() as download:
        find('[data-tr-download]').tap()
    body = download.value.path().read_text()
    assert PRIVATE in body and RECEIPT in body
    find(TAB).tap()
    row(page).tap()
    change(page, 'reopen', 'draft', note='Review the updated contract appendix.')
    assert any(event['receipt'] == RECEIPT for event in record(page)['history'])

    find('[data-dd-tab=contracts]').tap()
    find('#tr-need').fill('60')
    find(TAB).tap()
    expect(row(page)).to_have_attribute('data-status', 'stale')
    assert record(page)['status'] == 'stale'
    expect(find('[data-rl-agree]')).to_have_count(0)
    change(page, 'refresh', 'draft')
    assert '60 calendar days' in record(page)['proposal']
    assert any(event['receipt'] == RECEIPT for event in record(page)['history'])
    find('[data-dd-free]').tap()
    expect(find(TAB)).to_have_count(0)
    expect(find('main')).not_to_contain_text(PRIVATE)
    find('.hp-agent').tap()
    public = str(packet(page))
    assert all(token not in public for token in (PRIVATE, OWNER, RECEIPT))
    find('#sample-replay').tap()
    expect(find('#tr-need')).to_have_value('45')
    find(TAB).tap()
    assert record(page)['status'] == 'counter' and PRIVATE not in str(review(page))

    # The sample final clause can be inspected without inventing a document.
    key = ('sample-b', 'incident')
    row(page, key).tap()
    form = form_for(page, 'verify')
    form.locator('[data-rl-sample]').tap()
    expect(form.locator('[name=final]')).to_have_value(record(page, key)['agreed'])
    expect(form.locator('[name=confirmed]')).not_to_be_checked()
    form.locator('[name=confirmed]').check()
    submit(form)
    expect(row(page, key)).to_have_attribute('data-status', 'resolved')
    assert record(page, key)['receipt']


def residual_gap(page):
    # The final document can match an agreement that still misses our target.
    row(page).tap()
    offer = record(page)['counter']
    form = form_for(page, 'agree')
    form.locator('[data-rl-theirs]').tap()
    expect(form.locator('[name=agreed]')).to_have_value(offer)
    submit(form)
    expect(page.locator(DETAIL)).to_contain_text('15 days short')
    verify = form_for(page, 'verify')
    verify.locator('[name=final]').fill(offer)
    verify.locator('[name=receipt]').fill(RECEIPT)
    verify.locator('[name=confirmed]').check()
    submit(verify)
    assert record(page)['status'] == 'resolved'
    expect(page.locator(DETAIL)).to_contain_text('15 days short')


def persistent(page):
    find = page.locator
    page.goto(NORMAL)
    expand(page, 'exit').locator('[data-pair-redline=exit]').tap()
    form = form_for(page, 'edit')
    proposed = form.locator('[name=proposal]').input_value()
    assert '45' in proposed
    submit(form, proposal=proposed+' '+PRIVATE, owner=OWNER, due='2027-05-10')
    find('[data-tr-save]').tap()
    page.reload()
    expect(row(page)).to_have_attribute('data-status', 'draft')
    saved = record(page)
    assert PRIVATE in saved['proposal'] and OWNER == saved['owner']
    find('[data-dd-tab=contracts]').tap()
    find('[data-tr-edit=sample-a]').tap()
    editor = find('#tr-editor')
    editor.locator('[name=days]').fill('20')
    editor.locator('[type=submit]').tap()
    find(TAB).tap()
    expect(row(page)).to_have_attribute('data-status', 'stale')
    assert record(page)['status'] == 'stale'


def check(browser, width):
    errors = []
    page = browser.new_page(viewport={'width': width, 'height': WIDTHS[width]},
                            has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(3600)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    demo(page)
    if width == 1280:
        residual_gap(page)
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')
    persistent(page)
    assert not errors, errors
    page.close()
    print(f'{width}px redlines, final wording, history, saved drafts and privacy passed.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--width', type=int, choices=WIDTHS)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in ([args.width] if args.width else WIDTHS):
            check(browser, width)
        browser.close()
