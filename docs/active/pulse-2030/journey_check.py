"""Cross-stage choices, isolated sample storage and degraded storage recovery."""
from playwright.sync_api import expect, sync_playwright

from overlay_check import AUDIT
from smoke import HTML, check_width, packet


def run(page):
    # Share links on a fresh browser never imply the reader chose a winner.
    page.goto(HTML+'#diligence/free/renew')
    expect(page.locator('.dd-wait')).to_contain_text('Supplier A or Supplier B')
    page.locator('[data-dd-pro]').click()
    expect(page.locator('[data-dd-stage=renew]')).to_have_attribute('aria-current','page')
    page.locator('[data-dd-next]').click()
    expect(page.locator('#tr-need')).to_have_value('45')
    page.locator('[data-dd-free]').click()
    expect(page.locator('[data-dd-stage=decide]')).to_have_attribute('aria-current','page')
    expect(page.locator('[data-dd-free-confirm]')).to_be_disabled()
    page.locator('[data-dd-free-choice=sample-a]').check()
    expect(page.locator('.dd-notice')).to_contain_text('Jul 2, 2027')
    check_width(page)
    audit=page.evaluate(AUDIT.replace('.dd-cta,','.dd-cta,.dd-choice,.dd-progress,'))
    assert not any(audit[k] for k in ('faint','moving','small')), audit

    page.evaluate("""() => {
        const set=Storage.prototype.setItem
        Storage.prototype.setItem=function(key,value){
            if(key==='pulse-2030-diligence-v1'){
                Storage.prototype.setItem=set
                throw new DOMException('Full','QuotaExceededError')
            }
            set.call(this,key,value)
        }
    }""")
    page.locator('[data-dd-free-confirm]').click()
    expect(page.locator('#dd-failure .ho-card')).to_have_attribute('data-state','red')
    page.locator('[data-ho=session]').click()
    expect(page.locator('.ct-window')).to_contain_text('Jul 2, 2027')
    assert page.evaluate('pulseWatch.all()')==[]
    assert page.evaluate("localStorage.getItem('pulse-2030-diligence-v1')") is None
    original=page.evaluate("""pulseWatch.save({name:'Keep me',ids:['okta','f5'],groups:['funding'],
        renewals:{okta:'2029-03-10'},contracts:{okta:{auto:'yes',notice:90}}})""")
    page.goto(HTML+'#diligence/free/shortlist/okta/f5')
    page.locator('[data-dd-next]').click()
    page.locator('[data-dd-free-choice=okta]').check()
    page.locator('[data-dd-free-notice]').fill('60')
    page.locator('[data-dd-free-confirm]').click()
    expect(page.locator('.ct-monitor')).to_be_visible()
    assert page.evaluate('pulseWatch.all()[0]')==original
    assert page.evaluate('pulseWatch.active().contracts.okta.notice')==60
    assert 'sample-a' not in page.evaluate("localStorage.getItem('pulse-2030-diligence-v1')")
    page.reload()
    expect(page.locator('.ct-monitor')).to_contain_text('Okta')
    page.locator('.hp-brand').click()
    page.get_by_role('link',name='Resume supplier review').click()
    expect(page.locator('.ct-monitor')).to_contain_text('Okta')
    page.locator('.hp-agent').click()
    assert '2029-03-10' not in str(packet(page))
    saved=page.evaluate("localStorage.getItem('pulse-2030-diligence-v1')")
    page.goto(HTML+'?sample=1#diligence/free/decide')
    page.locator('[data-dd-free-choice=sample-b]').check()
    page.locator('[data-dd-free-confirm]').click()
    expect(page.locator('.ct-window')).to_contain_text('Aug 31, 2027')
    page.locator('#sample-exit').click()
    expect(page.locator('.sample-bar')).to_have_count(0)
    assert saved==page.evaluate("localStorage.getItem('pulse-2030-diligence-v1')")
    assert page.evaluate("pulseWatch.all()[0]")==original


if __name__=='__main__':
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width,height in ((390,844),(1280,800)):
            page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
            page.set_default_timeout(3000)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            run(page)
            page.close()
            assert not errors,errors
            print(f'Journey {width}px entry, choice, recovery, reload, privacy and replay isolation passed')
        browser.close()
