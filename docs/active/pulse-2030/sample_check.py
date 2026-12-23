"""Run after build.sh to check returning-reader scope and storage isolation."""
from playwright.sync_api import expect, sync_playwright

from overlay_check import AUDIT
from smoke import HTML, check_width, packet


def replay(page):
    # Fail the test on any browser storage access in the sample, including reads.
    page.add_init_script("""if(new URLSearchParams(location.search).get('sample')==='1'){
        for(const key of ['localStorage','sessionStorage'])Object.defineProperty(window,key,{
            get(){console.error('Unexpected sample access to '+key); throw Error(key)}
        })
    }""")
    page.goto(HTML+'#watchlists')
    expect(page.locator('.wl-try-sample')).to_be_visible()
    page.evaluate("""() => {
        pulseWatch.save({name:'Personal list',ids:['crwd'],groups:[]})
        localStorage.setItem('pulse-2030-terms-v1','[]')
    }""")
    original=page.evaluate("pulseWatch.all()")
    page.locator('#settings-opener').click()
    page.locator('.sample-entry[data-preview=free]').click()
    expect(page.locator('.sample-bar')).to_contain_text('Dec 22, 2026')
    assert page.evaluate('pulseWatch.localDay()')=='2026-12-22'
    assert page.evaluate('pulseWatch.all().length')==1
    expect(page.locator('main h1')).to_have_text('Core suppliers')
    expect(page.locator('.rv-links > a')).to_contain_text('3 new records since Dec 7')
    deadline=page.locator('.ho-card .front-deadline')
    expect(deadline).to_have_attribute('datetime','2026-12-31')
    expect(deadline).to_contain_text('Dec 31')
    expect(deadline).to_contain_text('9 days left')
    expect(page.locator('.ho-card')).to_contain_text('Mar 1, 2027')
    expect(page.locator('.arrival-follow')).to_contain_text('3 renewals in 90 days')
    alerts=page.locator('.arrival-follow a[href="#watchlists/alerts"]')
    expect(alerts).to_contain_text('4 unread alerts')
    rows=page.locator('#events article')
    dates=['2026-12-17','2026-12-16','2026-12-09']
    assert rows.evaluate_all("rows=>rows.map(r=>r.querySelector('time').dateTime)")==dates
    expect(rows.locator('.hp-ext')).to_have_count(3)
    expect(page.locator('#signal [data-day]')).to_have_count(3)
    expect(page.locator('[data-feed=new]')).to_have_attribute('aria-pressed','true')
    check_width(page)
    audit=page.evaluate(AUDIT.replace('.hp-bar,', '.hp-bar,.sample-bar,#hp-feed-scope,'))
    assert not any(audit[key] for key in ('small','faint','moving')),audit

    page.locator('#signal [data-day="2026-12-16"]').click()
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text('Cyera')
    page.locator('#hp-all').click()
    page.locator('#type').select_option('results')
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text('SailPoint')
    page.locator('[data-feed=market]').click()
    expect(rows).to_have_count(16)
    expect(page.locator('#type')).to_have_value('')
    page.locator('#hp-reset-view').click()
    expect(rows).to_have_count(3)
    page.keyboard.press('/')
    page.locator('#ask').fill('F5')
    page.locator('#ask').press('Enter')
    expect(rows).to_have_count(4)
    expect(page.locator('[data-feed=market]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-feed=new]').click()
    expect(rows).to_have_count(3)
    page.locator('.rv-links > a').click()
    expect(page.locator('#rv-results article')).to_have_count(3)
    page.locator('.hp-brand').click()
    page.locator('.ho-card .ho-action').click()
    expect(page.locator('[data-renewal-id]')).to_have_count(3)
    panel=page.locator('#security-signals')
    panel.locator('summary').click()
    expect(panel.locator('a[href^="https://sec.okta.com/"]')).to_have_count(2)
    expect(panel).to_contain_text('Simulated advisory')
    panel.locator('input').check()
    check_width(page)
    page.locator('.hp-brand').click()
    alerts.click()
    expect(panel.locator('summary')).to_contain_text('Follow-up flagged')
    expect(page.locator('[data-renewal-alert]')).to_have_count(1)
    expect(page.locator('.wl-metric-results h3').last).to_have_text('Performance thresholds · 1 match')
    expect(page.locator('.ho-card')).to_have_count(0)
    page.locator('[data-watch=read]').click()
    page.locator('.hp-brand').click()
    expect(alerts).to_have_count(0)
    page.locator('#settings-opener').click()
    page.locator('#hp-settings [data-settings=edit]').click()
    page.locator('#wl-name').fill('Sample edit')
    page.locator('#drawer button[type=submit]').click()
    page.locator('.hp-brand').click()
    expect(page.locator('main h1')).to_have_text('Sample edit')
    page.locator('.hp-agent').click()
    preview=packet(page)
    assert len(preview['changes'])==3
    for field in ['Sample edit','2027-03-01','sample-core','security-signals','Personal list']:
        assert field not in str(preview)
    page.goto(HTML+'?sample=1#diligence/pro')
    page.locator('#tr-need').fill('55')
    page.locator('[data-tr-save]').click()
    expect(page.locator('main')).to_contain_text('Review saved until replay or reload.')
    page.locator('#sample-replay').click()
    expect(alerts).to_contain_text('4 unread alerts')
    expect(page.locator('main h1')).to_have_text('Core suppliers')
    assert page.evaluate("pulseSample.storage.getItem('pulse-2030-terms-v1')") is None
    page.locator('.ho-card .ho-action').click()
    expect(panel.locator('input')).not_to_be_checked()
    page.locator('#sample-exit').click()
    expect(page.locator('.sample-bar')).to_have_count(0)
    expect(page.locator('main h1')).to_have_text('Personal list')
    assert page.evaluate('pulseWatch.all()')==original
    assert page.evaluate("localStorage.getItem('pulse-2030-terms-v1')")=='[]'


if __name__=='__main__':
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width,height in ((1280,800),(728,800),(390,844),(320,720)):
            page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
            page.set_default_timeout(3500)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            replay(page)
            page.close()
            assert not errors,errors
            print(f'{width}px sample scope, alerts, evidence, replay, privacy and exit passed.')
        browser.close()
