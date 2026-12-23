"""Exercise both returning-reader plans after build.sh, using a disposable browser."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from frontdoor_check import PRIVATE, keyboard_entry
from overlay_check import AUDIT
from smoke import HTML, check_width, packet


HOME_AUDIT = AUDIT.replace(
    '.hp-bar,', '.hp-bar,.sample-bar,.arrival-follow,#hp-feed-scope,.front-contract,[data-front-wave],'
)
REVIEW = '#diligence/pro/renew/resume'
ANSWER = 'Sample procurement confirmation 734'
REASON = 'Request a written export extension before renewal'


def audit(page):
    page.evaluate('document.fonts.ready')
    check_width(page)
    result = page.evaluate(HOME_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[key] for key in ('small', 'faint', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")


def returning(page, plan):
    find = page.locator
    expect(find(f'.sample-bar [data-preview={plan}]')).to_have_attribute('aria-current', 'page')
    expect(find('main h1')).to_have_text('Core suppliers')
    expect(find('.rv-links > a')).to_contain_text('3 new records since Dec 7')
    expect(find('.arrival-follow')).to_contain_text('4 unread alerts')
    expect(find('.arrival-follow')).to_contain_text('3 renewals in 90 days')
    expect(find('.front-deadline')).to_have_attribute('datetime', '2026-12-31')
    expect(find('[data-feed=new]')).to_have_attribute('aria-pressed', 'true')
    expect(find('#events article')).to_have_count(3)
    assert page.evaluate('pulseWatch.localDay()') == '2026-12-22'
    if plan == 'free':
        expect(find('.front-contract')).to_have_count(0)
        expect(find('.ho-action')).to_have_attribute('href', '#watchlists/renewals')
        assert not page.evaluate('diligenceState.resume()')
    else:
        expect(find('.ho-action')).to_have_attribute('href', REVIEW)
        expect(find('.front-contract')).to_have_attribute('data-decision', 'pending')
        expect(find('.front-contract')).to_contain_text('Procurement')
        expect(find('.front-contract')).to_contain_text('15 days short')
        expect(find('.front-contract')).to_contain_text('Fictional contract terms')
        review = page.evaluate('diligenceState.summary(diligenceState.resume())')
        assert (review['id'], review['watchId'], review['gap']) == ('okta', 'sample-core', -15)
        assert not review['recorded'] and not review['stale']
    audit(page)
    return (page.evaluate('pulseWatch.active()'), find('#events article').all_text_contents())


def exercise(page, shots):
    # Trap accidental reads too, including ones hidden by a storage fallback.
    page.add_init_script("""if(new URLSearchParams(location.search).has('sample')){
      for (const k of ['localStorage','sessionStorage']) Object.defineProperty(window,k,{
        get(){ console.error('Preview accessed ' + k); throw Error(k) }
      })
    }""")
    find = page.locator
    page.goto(HTML + '#home')
    page.evaluate("""()=>{
      pulseWatch.save({name:'Personal controls 431',ids:['crwd'],groups:[]})
      sessionStorage.setItem('sentinel','Private session note')
    }""")
    original = page.evaluate(PRIVATE)
    page.goto(HTML + '?sample=1#home')
    baseline = returning(page, 'free')
    find('.sample-bar [data-preview=first]').tap()
    expect(find('[data-front=first]')).to_be_visible()
    assert page.evaluate('pulseWatch.all()') == []
    find('.sample-bar [data-preview=free]').tap()
    expect(page).to_have_url(HTML + '?sample=free#home')
    assert returning(page, 'free') == baseline
    find('.sample-bar [data-preview=first]').focus()
    keyboard_entry(page, find('.sample-bar [data-preview=pro]'))
    expect(page).to_have_url(HTML + '?sample=pro#home')
    assert returning(page, 'pro') == baseline

    wave = find('[data-front-wave]')
    wave.tap()
    expect(find('#arrival-chart')).to_be_visible()
    expect(find('#signal [data-day]')).to_have_count(3)
    wave.tap()
    expect(find('#arrival-chart')).to_be_hidden()

    find('[data-front-followup]').tap()
    question = find('[data-question="0"]')
    expect(question.locator('form')).to_be_visible()
    expect(question.locator('[name=owner]')).to_have_value('Procurement')
    question.locator('[name=note]').fill(ANSWER)
    question.locator('[name=status]').select_option('answered')
    question.locator('button[type=submit]').click()
    expect(question.locator('summary')).to_contain_text('Answered')
    find('.hp-brand').click()
    expect(find('[data-front-followup]')).to_have_count(0)
    find('.ho-action').tap()
    expect(page).to_have_url(HTML + '?sample=pro' + REVIEW)
    expect(question.locator('[name=note]')).to_have_value(ANSWER)
    find('#ct-review [name=decision]').select_option('renegotiate')
    find('#ct-review [name=reason]').fill(REASON)
    find('#ct-review button[type=submit]').click()
    find('.hp-brand').click()
    contract = find('.front-contract')
    expect(contract).to_have_attribute('data-decision', 'renegotiate')
    expect(contract).to_have_attribute('data-stale', 'false')
    audit(page)
    if shots:
        page.screenshot(path=shots / f'returning-pro-recorded-{page.viewport_size["width"]}.png')
    find('.hp-agent').click()
    exported = packet(page)
    assert len(exported['changes']) == 3
    for token in (ANSWER, REASON, 'sample-core', 'Personal controls 431', '2027-03-01', '2026-12-28'):
        assert token not in str(exported), token

    # Change the calendar after recording the decision. The old outcome needs review.
    find('.hp-brand').click()
    find('.ho-action').click()
    find('#ct-dates > summary').click()
    find('#ct-calendar [name=notice]').fill('55')
    find('#ct-calendar button[type=submit]').click()
    find('.hp-brand').click()
    expect(find('.front-deadline')).to_have_attribute('datetime', '2027-01-05')
    expect(contract).to_have_attribute('data-stale', 'true')

    # Even a second list with the same supplier and deadline has no linked contract.
    page.evaluate("""()=>{
      const {renewals,contracts}=pulseWatch.active()
      pulseWatch.save({name:'Other list',ids:['okta'],groups:[],renewals,contracts})
    }""")
    find('.arrival-follow a[href="#watchlists/renewals"]').click()
    expect(find('main')).to_contain_text('Other list')
    find('.hp-brand').click()
    expect(find('main h1')).to_have_text('Other list')
    expect(contract).to_have_count(0)
    expect(find('.ho-action')).to_have_attribute('href', '#watchlists/renewals')
    expect(find('main')).not_to_contain_text(REASON)
    find('#sample-replay').tap()
    assert returning(page, 'pro') == baseline
    find('.sample-bar [data-preview=free]').tap()
    assert returning(page, 'free') == baseline
    find('#sample-exit').tap()
    expect(find('main h1')).to_have_text('Personal controls 431')
    assert page.evaluate(PRIVATE) == original


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width, height in ((1280, 800), (728, 800), (390, 844), (320, 720)):
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion='reduce', has_touch=True)
            errors = []
            page.set_default_timeout(3500)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            exercise(page, args.shots)
            assert not errors, errors
            page.close()
            print(f'{width}px returning plan previews, review updates and isolation passed.', flush=True)
        browser.close()
