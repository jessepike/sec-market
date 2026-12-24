"""Exercise private post-signature reviews and renewals in the built prototype."""
import argparse
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from continuity_check import select_pro, stage
from frontdoor_check import keyboard_entry
from overlay_check import AUDIT
from pair_check import WIDTHS
from redlines_check import DEMO as CONTRACTS, residual_gap, submit
from smoke import HTML, check_width, packet


DEMO = HTML + '?sample=risks#watchlists'
NORMAL = HTML + '#diligence/pro/decide/okta/crwd'
PRIVATE = 'Dry run 6173 verified all exported records.'
ACCEPTOR = 'Mira Alvarez, CISO'
OWNER = 'Dale Chen, Operations'
TITLE = 'Temporary reliance on a manual export'
RISK_AUDIT = AUDIT.replace("const parts = '", "const parts = '[data-risk-list],#risk-form,#ct-review,").replace(
    'input,select,summary', 'input,select,textarea,summary')


def audit(page, shots=None, name=None):
    page.evaluate('document.fonts.ready')
    check_width(page)
    result = page.evaluate(RISK_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[k] for k in ('small', 'faint', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")
    if shots:
        width = page.viewport_size['width']
        page.screenshot(path=shots / f'risk-{name}-{width}.png')
        if name == 'watch' and width == 728:
            style = page.add_style_tag(content='html{filter:grayscale(1)}')
            page.screenshot(path=shots / 'risk-watch-grey.png')
            style.evaluate('e=>e.remove()')


def risk(page):
    rows = page.evaluate('residual.list()')
    assert len(rows) == 1, len(rows)
    return rows[0]


def action(page, name):
    page.locator(f'[data-risk-{name}]').first.tap()
    form = page.locator('#risk-form')
    expect(form).to_be_visible()
    return form


def blocked(form):
    button = form.locator('button[type=submit]')
    if button.is_enabled():
        button.tap()
    expect(form).to_be_visible()


def accept(page, form, supplier):
    today = date.fromisoformat(page.evaluate('(supplier)=>residual.today(supplier)', supplier))
    values = dict(title=TITLE, source='Signed master agreement §12', signedOn=str(today),
                  acceptedBy=ACCEPTOR, acceptedOn=str(today), reason='Export can run in parallel.',
                  owner=OWNER, plan='Run the export every Friday.', reviewOn=str(today+timedelta(days=10)))
    for name, value in values.items():
        form.locator(f'[name={name}]').fill(value)
    blocked(form)
    form.locator('[name=confirmed]').check()
    submit(form)
    current = risk(page)
    assert current['supplier'] == supplier
    assert all(current[k] == v for k, v in values.items())


def renewal(page, shots):
    find = page.locator
    find('[data-risk-monitor]').first.tap()
    expect(find('.ct-monitor')).to_be_visible()
    expect(find('[data-risk-list]')).to_contain_text(PRIVATE)
    expect(find('[data-risk-item]')).to_have_attribute('data-status', 'accepted')
    audit(page, shots, 'monitor')
    find('[data-risk-renew]').first.tap()
    form = find('#ct-review')
    expect(form).to_be_visible()
    expect(find('[data-risk-list]')).to_contain_text(PRIVATE)
    expect(find('[data-risk-item]')).to_have_attribute('data-status', 'accepted')
    form.locator('[name=decision]').select_option('renew')
    form.locator('[name=reason]').fill('Export rehearsal succeeded.')
    audit(page, shots, 'renew')
    blocked(form)
    expect(find('.ct-outcome')).not_to_contain_text('Recorded')
    form.locator('[name=riskAcknowledged]').check()
    form.locator('[type=submit]').tap()
    expect(find('.ct-outcome')).to_contain_text('Recorded')
    with page.expect_download() as download:
        form.locator('[data-download]').tap()
    text = download.value.path().read_text()
    current = risk(page)
    for word in (ACCEPTOR, current['owner'], PRIVATE, current['plan'], current['source'], current['nextReview']):
        assert word in text, word

    # New evidence must invalidate a prior renewal decision, without deleting it.
    submit(action(page, 'update'), evidence='Rehearsal 6174 was incomplete.')
    expect(find('.ct-outcome')).to_contain_text('Previous decision')
    expect(find('.ct-outcome')).to_contain_text('Review changed')
    expect(form.locator('[name=riskAcknowledged]')).not_to_be_checked()


def sample(page, shots):
    page.goto(DEMO)
    find = page.locator
    item = find('[data-risk-item]').first
    expect(item).to_be_visible()
    initial = risk(page)
    assert (initial['supplier'], initial['days'], initial['need'], initial['gap']) == ('sample-a', 30, 45, 15)
    assert initial['status'] == 'due' and initial['acceptedBy'] != initial['owner']
    for field in ('acceptedBy', 'owner', 'plan', 'source', 'reviewOn', 'acceptedOn'):
        assert initial[field], field
    assert '12' in initial['source']
    expect(item).to_have_attribute('data-status', 'due')
    for key in ('acceptedBy', 'owner', 'plan', 'reason'):
        expect(item.locator('.rk-people')).to_contain_text(initial[key])
    expect(item.locator('.rk-prompt')).to_contain_text('15')
    for count in ('30', '45'):
        expect(item.locator('.rk-gap')).to_contain_text(count)
    audit(page, shots, 'watch')
    keyboard_entry(page, item.locator('[data-risk-review]'))
    form = find('#risk-form')
    expect(form).to_be_visible()
    audit(page, shots, 'review')
    form.locator('[name=acceptedBy]').fill(ACCEPTOR)
    form.locator('[name=reason]').fill('Manual export works.')
    form.locator('[name=note]').fill('Recheck the export before the notice deadline.')
    form.locator('[name=reviewOn]').fill(initial['noticeBy'])
    blocked(form)
    expect(form.locator('[role=alert]')).to_contain_text('before')
    assert risk(page)['acceptedBy'] == initial['acceptedBy']
    submit(form, reviewOn='2027-06-25')
    reviewed = risk(page)
    assert reviewed['status'] == 'accepted' and reviewed['acceptedBy'] == ACCEPTOR
    assert reviewed['reviewOn'] == '2027-06-25' and reviewed['owner'] == initial['owner']
    assert initial['acceptedBy'] in str(reviewed['history'])
    submit(action(page, 'update'), progress='Export rehearsal complete.', evidence=PRIVATE)
    current = risk(page)
    assert current['owner'] == initial['owner'] and current['acceptedBy'] == ACCEPTOR
    assert current['status'] == 'accepted'
    expect(item).to_have_attribute('data-status', 'accepted')
    assert current['evidence'] == PRIVATE
    history = item.locator('[data-risk-history]')
    history.locator('summary').first.tap()
    expect(history).to_contain_text(PRIVATE)
    history.locator('summary').first.tap()
    renewal(page, shots)

    find('[data-risk-watch]').first.tap()
    expect(item.locator('.rk-calendar')).to_be_visible()
    expect(item).to_have_attribute('data-status', 'accepted')
    # A change to the underlying mitigation requires fresh acceptance.
    submit(action(page, 'update'), owner=OWNER, plan='Test the export weekly.')
    assert risk(page)['status'] == 'changed'
    expect(item).to_have_attribute('data-status', 'changed')
    expect(item.locator('.rk-people')).to_contain_text(OWNER)
    form = action(page, 'close')
    form.locator('[name=note]').fill('New addendum covers the gap.')
    form.locator('[name=evidence]').fill('')
    blocked(form)
    submit(form, evidence='Signed amendment 18.')
    closed = risk(page)
    assert closed['status'] == 'closed' and 'Signed amendment 18.' in str(closed)
    submit(action(page, 'reopen'), note='Amendment expired.')
    reopened = risk(page)
    assert reopened['status'] == 'changed' and len(reopened['history']) > len(closed['history'])
    assert PRIVATE in str(reopened['history'])
    find('[data-risk-source]').first.tap()
    expect(find('.rl-detail')).to_contain_text('15 days short')
    find('#sample-replay').tap()
    expect(item).to_be_visible()
    replay = risk(page)
    for field in ('status', 'acceptedBy', 'reviewOn', 'owner', 'evidence', 'history'):
        assert replay[field] == initial[field], field
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')


def handoff(page):
    page.goto(CONTRACTS)
    residual_gap(page)
    assert not page.evaluate('residual.list().length')
    form = action(page, 'handoff')
    audit(page)
    accept(page, form, 'sample-a')
    assert risk(page)['gap'] == 15
    assert page.evaluate('localStorage.length===0 && sessionStorage.length===0')


def persistent(page):
    find = page.locator
    page.goto(NORMAL)
    select_pro(page, 'okta', 'Check exit obligations.')
    accept(page, action(page, 'add'), 'okta')
    page.reload()
    expect(find('[data-risk-list]')).to_contain_text(TITLE)
    find('[data-open-watch]').first.tap()
    expect(find('[data-risk-list]')).to_contain_text(TITLE)
    find('[data-risk-renew]').first.tap()
    expect(find('[data-risk-list]')).to_contain_text(TITLE)
    find('[data-dd-free]').tap()
    expect(find('[data-dd-free]')).to_have_attribute('aria-current', 'page')
    expect(find('[data-risk-list],#risk-form')).to_have_count(0)
    free = find('main').inner_html()
    find('.hp-agent').tap()
    public = str(packet(page))
    for phrase in (TITLE, ACCEPTOR, OWNER):
        assert phrase not in free and phrase not in public
    page.goto(DEMO)
    assert risk(page)['supplier'] == 'sample-a'
    find('#sample-replay').tap()
    expect(find('[data-risk-item]').first).to_be_visible()
    page.goto(NORMAL)
    stage(page, 'monitor')
    expect(find('[data-risk-list]')).to_contain_text(TITLE)


def check(browser, width, shots):
    errors = []
    page = browser.new_page(viewport={'width': width, 'height': WIDTHS[width]},
                            has_touch=True, reduced_motion='reduce')
    page.set_default_timeout(3600)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    try:
        sample(page, shots)
        if width == 1280:
            handoff(page)
            persistent(page)
    finally:
        page.close()
        assert not errors, errors
    print(f'{width}px residual risk checks passed.', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--width', type=int, choices=WIDTHS)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in ([args.width] if args.width else WIDTHS):
            check(browser, width, args.shots)
        browser.close()
