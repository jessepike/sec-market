"""Local Chromium checks for the handoff from Decide into Monitor and Renew."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

HTML = Path(__file__).with_name("index.html").resolve().as_uri()


def select_free(page, supplier):
    page.locator(f'[data-dd-free-choice="{supplier}"]').check()
    page.locator('[data-dd-free-confirm]').click()
    expect(page.locator('.ct-monitor')).to_be_visible()


def select_pro(page, supplier, reason):
    page.locator('[data-tr-decide]').click()
    page.locator('#tr-choice [name=supplier]').select_option(supplier)
    page.locator('#tr-choice [name=rationale]').fill(reason)
    page.locator('#tr-choice button[type=submit]').click()
    expect(page.locator('.ct-monitor')).to_be_visible()


def stage(page, name):
    page.locator(f'[data-dd-stage="{name}"]').click()
    expect(page.locator(f'[data-dd-stage="{name}"]')).to_have_attribute("aria-current", "page")


def capture(page, shots, name):
    page.evaluate("document.fonts.ready")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
    width = page.viewport_size["width"]
    if width == 390:
        small = page.evaluate("""() => [...document.querySelectorAll('.ct button,.ct a,.ct summary,.ct input,.ct textarea,.ct select')]
        .filter(e=>e.checkVisibility() && e.getBoundingClientRect().width)
        .map(e=>e.type==='checkbox'?e.labels[0]:e)
        .filter(e=>e.offsetHeight<44 || e.offsetWidth<44).map(e=>[e.outerHTML.slice(0,100),e.offsetWidth,e.offsetHeight])""")
        assert not small, small
    if shots:
        page.screenshot(path=shots / f"room-{name}-{width}.png")


def sample(page, shots):
    page.goto(HTML + '#diligence/free/decide')
    select_free(page,'sample-a')
    expect(page.locator('.ct-window')).to_contain_text('Jul 2, 2027')
    expect(page.locator('.ct-window')).to_contain_text('17 days left')
    expect(page.locator('.ct-event')).to_contain_text('Jun 8, 2027')
    expect(page.locator('.ct-reminders>.ct-dates li')).to_have_count(3)
    capture(page,shots,'free-monitor')
    stage(page,'renew')
    capture(page,shots,'free-renew')
    page.locator('[data-next-date]').click()
    form = page.locator('#ct-calendar')
    expect(form.locator('input[name=renewal]')).to_be_focused()
    form.locator('[name=notice]').fill('45')
    form.locator('[value="60"]').uncheck()
    expect(form.locator('[data-preview]')).to_contain_text('Aug 16, 2027')
    form.locator('button[type=submit]').click()
    expect(form.locator('[name=confirm]')).to_be_focused()
    form.locator('[name=confirm]').check()
    form.locator('button[type=submit]').click()
    expect(page.locator('.ct-window')).to_contain_text('Aug 16, 2027')
    expect(page.locator('.ct-reminders>p')).to_contain_text('30, 90 days before Aug 16, 2027')
    page.locator('[data-dd-pro]').click()
    expect(page.locator('.ct-terms')).to_contain_text('no contract review')
    expect(page.locator('.ct-window')).to_contain_text('Aug 16, 2027')
    stage(page,'decide')
    select_pro(page,'sample-a','Keep support continuity during the acquisition.')
    expect(page.locator('.ct-history')).to_contain_text('Keep support continuity')
    expect(page.locator('.ct-window')).to_contain_text('Aug 16, 2027')
    expect(page.locator('.ct-history h3')).to_contain_text('Supplier A')
    expect(page.locator('#ct-questions')).to_contain_text('Overdue since May 10')
    assert page.locator('.ct-window h2').bounding_box()['y'] < page.viewport_size['height'] - 50
    capture(page,shots,'pro-monitor')
    task=page.locator('[data-question="0"]')
    task.locator('summary').press('Enter')
    task.locator('[name=owner]').fill('Procurement')
    task.locator('[name=note]').fill('Escalation owner confirmed on the review call.')
    task.locator('[name=status]').select_option('answered')
    task.locator('button').click()
    expect(task.locator('summary')).to_contain_text('Answered')
    stage(page,'renew')
    expect(page.locator('.ct-terms')).to_contain_text('30 days short')
    expect(page.locator('.ct-latest')).to_contain_text('Jun 8, 2027')
    capture(page,shots,'pro-renew')
    review=page.locator('#ct-review')
    review.locator('[name=decision]').select_option('renegotiate')
    review.locator('[name=reason]').fill('Need a longer export window.')
    task.locator('summary').click()
    task.locator('[name=note]').fill('Escalation owner confirmed by email.')
    task.locator('button').click()
    expect(review.locator('[name=reason]')).to_have_value('Need a longer export window.')
    review.locator('[type=submit]').click()
    expect(page.locator('.ct-outcome')).to_contain_text('Recorded')
    with page.expect_download() as dl:
        review.locator('[data-download]').click()
    text=dl.value.path().read_text()
    for phrase in ['2027-06-08','Procurement','Escalation owner confirmed','Renegotiate','Need a longer export','Aug 16, 2027']:
        assert phrase in text, phrase
    page.locator('[data-dd-free]').click()
    expect(page.locator('[data-dd-free]')).to_have_attribute('aria-current','page')
    for phrase in ['Escalation owner confirmed','Need a longer export','Keep support continuity']:
        assert phrase not in page.locator('#dd-stage').inner_html()
    assert not page.locator('[data-download],.ct-task,.ct-outcome,.ct-terms').count()
    assert page.evaluate('pulseWatch.all().length') == 0
    page.locator('[data-dd-pro]').click()
    expect(review.locator('[name=decision]')).to_have_value('renegotiate')
    stage(page,'decide')
    page.locator('[data-tr-edit="sample-a"]').first.click()
    page.locator('#tr-editor [name=days]').fill('55')
    page.locator('#tr-editor button[type=submit]').click()
    select_pro(page,'sample-a','Check the new migration commitment.')
    stage(page,'renew')
    expect(page.locator('.ct-terms')).to_contain_text('10 days to spare')
    expect(page.locator('.ct-outcome')).to_contain_text('Review changed')
    stage(page,'decide')
    select_pro(page,'sample-b','Check funding.')
    expect(page.locator('.ct-history')).to_contain_text('$5M')
    stage(page,'renew')
    expect(page.locator('.ct-window')).to_contain_text('Aug 31, 2027')
    expect(review.locator('[name=decision]')).to_have_value('pending')


def public(page):
    page.goto(HTML + '#diligence/free/decide/okta/f5')
    select_free(page,'okta')
    expect(page.locator('.ct-event a[href^="https://"]').first).to_be_visible()
    page.locator('#ct-dates summary').click()
    form=page.locator('#ct-calendar')
    form.locator('[name=renewal]').fill('2028-09-30')
    form.locator('[name=auto]').select_option('yes')
    form.locator('[name=notice]').fill('60')
    form.locator('[value="90"]').check()
    form.locator('button[type=submit]').click()
    assert page.evaluate('pulseWatch.active().contracts.okta.leads') == [90]
    stage(page,'renew')
    expect(page.locator('.ct-window')).to_contain_text('Aug 1, 2028')
    page.locator('[data-open-watch]').click()
    expect(page.locator('.wl-title')).to_contain_text('Okta')
    page.evaluate("""()=>{const l=pulseWatch.active();l.contracts.okta.notice=30;pulseWatch.save(l)}""")
    page.go_back()
    expect(page.locator('.ct-window')).to_contain_text('Aug 31, 2028')
    page.locator('[data-dd-pro]').click()
    stage(page,'decide')
    select_pro(page,'okta','Ask for evidence.')
    stage(page,'renew')
    expect(page.locator('.ct-window')).to_contain_text('Aug 31, 2028')
    assert 'Fictional' not in page.locator('#dd-stage').inner_text()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width in (390,728,1280):
            errors=[]
            page=browser.new_page(viewport={'width':width,'height':844 if width==390 else 800},reduced_motion='reduce')
            page.set_default_timeout(3500)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            sample(page,args.shots)
            if width==1280:
                public(page)
            assert not errors,errors
            page.close()
            print(f'Continuity {width}px passed')
        browser.close()


if __name__=='__main__':
    main()
