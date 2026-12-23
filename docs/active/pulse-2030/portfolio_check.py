"""Run after build.sh to check a fictional 25-supplier portfolio in Orb Chromium."""
import argparse
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from frontdoor_check import PRIVATE, keyboard_entry
from overlay_check import AUDIT
from smoke import HTML, check_width, packet


LANDING = HTML + '?sample=portfolio#home'
PORTFOLIO_AUDIT = AUDIT.replace('.hp-bar,', '.hp-bar,.sample-bar,#portfolio,[data-portfolio-activity]>summary,')
ANSWER = 'Procurement confirmed the sample handover schedule 731'
REASON = 'Renew after written confirmation of the migration window 734'
ROW = '[data-portfolio-id]'
PRIMARY = '.ho-card .ho-action'


def audit(page):
    page.evaluate('document.fonts.ready')
    check_width(page)
    result = page.evaluate(PORTFOLIO_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[key] for key in ('small', 'faint', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")


def model(page):
    return page.evaluate('diligenceState.portfolio(pulseWatch.active())')


def ids(rows):
    return [row['id'] for row in rows]


def view(page, key):
    return page.locator(f'[data-portfolio-view="{key}"]')


def totals(page, data):
    work = set(ids(data['decisions']) + ids(data['renewals']) + ids(data['followups']))
    for key in ('all', 'decisions', 'renewals', 'followups'):
        count = len(work if key == 'all' else data[key])
        expect(view(page, key).locator('b')).to_have_text(str(count))
    return work


def shown(page):
    return page.locator(ROW).evaluate_all('rows=>rows.map(e=>e.dataset.portfolioId)')


def expand(page):
    more = page.locator('[data-portfolio-more]')
    if more.is_visible():
        more.tap()
    check_width(page)


def filters(page):
    container = page.locator('[data-portfolio-filters]')
    if not container.evaluate('el=>el.open'):
        container.locator('summary').tap()


def clear(page):
    reset = page.locator('[data-portfolio-clear]')
    if not reset.is_visible():
        filters(page)
    reset.tap()
    expect(page.locator(PRIMARY)).to_be_visible()


def records(page):
    return page.evaluate("""() => Object.fromEntries(pulseWatch.active().ids.map(
        id=>[id,diligenceState.forSupplier(id)]))""")


def inventory(page, data):
    watch = page.evaluate('pulseWatch.active()')
    assert len(set(watch['ids'])) == len(data['items']) == 25
    assert set(ids(data['items'])) == set(watch['ids'])
    raw = records(page)
    today = date.fromisoformat(data['today'])
    assert today == date(2026, 12, 22)
    # Recompute explicitly from the saved contracts, rather than comparing two UI labels.
    due = {key: date.fromisoformat(value) for key, value in watch['renewals'].items()}
    renewal_ids = {k for k, d in due.items() if today <= d <= today + timedelta(days=90)}
    assert len(renewal_ids) == 8 and renewal_ids == set(ids(data['renewals']))
    notices = {key: d - timedelta(days=watch['contracts'][key]['notice'])
               for key, d in due.items() if watch['contracts'][key]['auto'] == 'yes'}
    assert notices['okta'] == today + timedelta(days=5)
    for row in data['decisions']:
        target = notices.get(row['id'], due[row['id']])
        assert row['target'] == target.isoformat()
    decisions = ids(data['decisions'])
    assert decisions[0] == 'okta'
    assert set(decisions) == {'okta', 'crwd', 's1', 'panw', 'zscaler', 'cyera'}
    assert raw['s1']['renewalReview']['decision'] == 'pending'
    assert raw['fortinet']['renewalReview']['decision'] != 'pending'
    assert next(row for row in data['decisions'] if row['id'] == 'crwd')['stale']
    tasks = data['followups']
    assert len(tasks) == 7 and ids(tasks).count('okta') == 2
    assert {q['owner'] for q in tasks} == {'Procurement', 'Legal', 'IT', 'Finance', 'Security'}
    assert len([q for q in tasks if q['due'] < data['today']]) == 1
    assert 'f5' == ids(tasks)[0]
    assert [q['due'] for q in tasks] == sorted(q['due'] for q in tasks)
    return notices


def browse(page, data, notices, shots):
    find = page.locator
    work = totals(page, data)
    assert len(work) == 10
    expect(find('.front-return')).to_contain_text('25 suppliers')
    expect(find(PRIMARY)).to_have_attribute('href', '#diligence/pro/renew/review/okta')
    expect(find('.front-deadline')).to_have_attribute('datetime', notices['okta'].isoformat())
    assert len(shown(page)) == 4
    audit(page)
    featured_task(page)
    activity = find('[data-portfolio-activity] > summary')
    expect(find('#arrival-body')).to_be_hidden()
    activity.tap()
    expect(find('#events article').first).to_be_visible()
    activity.tap()
    expand(page)
    assert sorted(shown(page)) == sorted(work - {'okta'})
    find('[data-portfolio-more]').tap()
    assert len(shown(page)) == 4
    for key in ('decisions', 'renewals', 'followups'):
        view(page, key).tap()
        expect(find(PRIMARY)).to_be_hidden()
        expand(page)
        assert Counter(shown(page)) == Counter(ids(data[key]))
        field = {'decisions':'target', 'renewals':'renewal', 'followups':'due'}[key]
        dates = find(ROW + ' time').evaluate_all('els=>els.map(e=>e.dateTime)')
        assert dates == sorted(item[field] for item in data[key])
        if key == 'followups':
            expect(find(ROW).first).to_contain_text('Overdue')
        audit(page)
    clear(page)
    for value, lo, hi in [('7', 0, 7), ('30', 8, 30), ('90', 31, 90)]:
        find(f'[data-portfolio-window="{value}"]').tap()
        expand(page)
        today = date.fromisoformat(data['today'])
        wanted = {i for i in ids(data['decisions'])
                  if i in notices and lo <= (notices[i] - today).days <= hi}
        assert wanted == set(shown(page)), (wanted, shown(page))
        clear(page)
    owner_filters(page, data, shots)
    quiet = next(i for i in ids(data['items']) if i not in work and i != 'fortinet')
    for supplier in ('fortinet', quiet):
        filters(page)
        find('#portfolio-supplier').select_option(supplier)
        assert shown(page) == [supplier]
        expect(find(PRIMARY)).to_be_hidden()
        clear(page)


def featured_task(page):
    link = page.locator('[data-featured-task]')
    expect(link).to_contain_text('Procurement')
    link.tap()
    expect(page.locator('[data-question][open] [name=owner]')).to_have_value('Procurement')
    expect(page.locator('.ct-window')).to_contain_text('Okta')
    page.locator('.hp-brand').click()
    expect(page.locator(PRIMARY)).to_be_visible()


def owner_filters(page, data, shots):
    find = page.locator
    for owner in ('Procurement', 'Legal'):
        filters(page)
        find('#portfolio-owner').select_option(owner)
        expand(page)
        assert Counter(shown(page)) == Counter(q['id'] for q in data['followups'] if q['owner'] == owner)
        audit(page)
        assert find('[data-portfolio-filters] select').evaluate_all("""fields=>fields.every(e=>{
          const ctx=document.createElement('canvas').getContext('2d')
          const style=getComputedStyle(e)
          ctx.font=style.font
          const text=ctx.measureText(e.selectedOptions[0].textContent).width
          return e.clientWidth >= text + parseFloat(style.paddingLeft) + 18
        })"""), 'The selected filter is obscured by the dropdown arrow'
        if shots and owner == 'Procurement':
            page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
            page.mouse.move(1,1)
            page.wait_for_timeout(400)  # Let Chromium clear the touch highlight before capture.
            page.screenshot(path=shots / f'portfolio-filtered-{page.viewport_size["width"]}.png')
        clear(page)


def update(page, initial):
    find = page.locator
    original = records(page)
    view(page, 'all').focus()
    keyboard_entry(page, view(page, 'decisions'))
    expand(page)
    stale = find('[data-portfolio-id="crwd"][data-portfolio-review]')
    expect(stale).to_have_attribute('href', '#diligence/pro/renew/review/crwd')
    stale.tap()
    expect(find('.ct-window')).to_contain_text('CrowdStrike')
    expect(find('.ct-outcome')).to_contain_text('Review changed')
    find('#ct-review [name=decision]').select_option('renew')
    find('#ct-review [name=reason]').fill(REASON)
    find('#ct-review [type=submit]').click()
    find('.hp-brand').click()
    after = model(page)
    assert sorted(ids(after['decisions'])) == sorted(set(ids(initial['decisions'])) - {'crwd'})
    assert ids(after['renewals']) == ids(initial['renewals'])
    assert after['followups'] == initial['followups']
    totals(page, after)
    expect(find('[data-portfolio-id="crwd"]')).to_have_count(0)
    saved = records(page)
    assert saved['crwd']['renewalReview']['reason'] == REASON
    assert all(saved[k] == original[k] for k in saved if k != 'crwd')

    # Address an individual question, independently of the most recently edited review.
    view(page, 'followups').tap()
    expand(page)
    task = initial['followups'][0]
    action = find('[data-portfolio-id="f5"][data-portfolio-task]').first
    expect(action).to_have_attribute('href', task['href'])
    action.tap()
    form = find('[data-question][open] form')
    expect(form.locator('[name=owner]')).to_have_value(task['owner'])
    form.locator('[name=note]').fill(ANSWER)
    form.locator('[name=status]').select_option('answered')
    form.locator('button[type=submit]').click()
    find('.hp-brand').click()
    final = model(page)
    assert final['followups'] == initial['followups'][1:]
    assert ids(final['renewals']) == ids(initial['renewals'])
    assert set(ids(final['decisions'])) == set(ids(after['decisions'])) | {'f5'}
    totals(page, final)
    expect(find('[data-portfolio-id="f5"]')).to_have_count(0)
    updated = records(page)
    assert ANSWER in str(updated['f5']['followups'])
    assert all(updated[k] == saved[k] for k in saved if k != 'f5')
    page.evaluate("location.hash='#diligence/pro/renew/review/missing'")
    expect(find('main h1')).to_have_text('Review unavailable')
    expect(find('#ct-review')).to_have_count(0)
    find('.hp-brand').click()
    expect(find('#portfolio')).to_be_visible()
    find('.hp-agent').click()
    export = packet(page)
    assert export['changes']
    for token in (ANSWER, REASON, task['ask'], 'sample-portfolio', 'Personal list 834'):
        assert token not in str(export)
    find('#sample-replay').tap()
    expect(page).to_have_url(LANDING)
    assert records(page) == original
    assert model(page) == initial


def exercise(page, shots):
    page.add_init_script("""if(new URLSearchParams(location.search).has('sample')){
      for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{
        get(){ console.error('Unexpected preview access to '+k); throw Error(k) }
      })
    }""")
    find = page.locator
    page.goto(HTML + '#home')
    page.evaluate("""()=>{
      pulseWatch.save({name:'Personal list 834',ids:['crwd'],groups:[]})
      sessionStorage.setItem('sentinel','Private session 834')
    }""")
    original = page.evaluate(PRIVATE)
    page.goto(LANDING)
    expect(find('#portfolio')).to_be_visible()
    initial = model(page)
    notices = inventory(page, initial)
    browse(page, initial, notices, shots)
    update(page, initial)
    for mode in ('pro', 'free', 'first'):
        find(f'.sample-bar [data-preview="{mode}"]').tap()
        expect(page).to_have_url(HTML + f'?sample={mode}#home')
        expect(find('#portfolio')).to_have_count(0)
        if mode == 'first':
            expect(find('[data-front=first]')).to_be_visible()
        else:
            expect(find('.front-deadline')).to_have_attribute('datetime', '2026-12-31')
            assert len(page.evaluate('pulseWatch.active().ids')) == 5
            expect(find('.front-contract')).to_have_count(int(mode == 'pro'))
    find('#sample-exit').tap()
    expect(find('main h1')).to_have_text('Personal list 834')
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
            print(f'{width}px portfolio views, direct edits, replay and privacy passed.', flush=True)
        browser.close()
