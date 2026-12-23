"""First visit, sample switch, saved review and quiet return. Run after build.sh."""
import argparse
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from overlay_check import AUDIT
from smoke import HTML, check_width

HOME = HTML + '#home'
FIRST = '[data-front=first]'
RETURN = '[data-front=return]'
MY = '#hp-feed-scope [data-feed=new]'
MARKET = '#hp-feed-scope [data-feed=market]'
EVENTS = '#events [data-event]'

# Preserve the shared contrast math while including the new entry points.
FRONT_AUDIT = AUDIT.replace(
    '.hp-bar,', '.hp-bar,.sample-bar,.arrival-follow,.arrival-actions,#hp-feed-scope,'
    '[data-front-compare],[data-front-example],[data-front-resume],[data-show-market],.hp-watch,.rv-links,'
)
GUARD_SAMPLE = """if(['first','1','free','pro'].includes(new URLSearchParams(location.search).get('sample'))){
  for (const name of ['localStorage','sessionStorage']) Object.defineProperty(window,name,{
    get() { console.error('Sample accessed ' + name); throw Error(name) }
  })
}"""
PRIVATE = """() => {
  const {['pulse-2030-visit-v1']:visit,...local} = localStorage
  return {local, session:{...sessionStorage}}
}"""


def audit(page):
    page.evaluate("document.fonts.ready")
    check_width(page)
    expect(page.locator('main h1')).to_have_count(1)
    result = page.evaluate(FRONT_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[k] for k in ('faint', 'small', 'moving')), result
    assert not page.evaluate("document.getAnimations().some(a=>a.playState==='running')")


def keyboard_entry(page, target):
    # Reach the action through the document's tab order, without forcing focus.
    for _ in range(24):
        page.keyboard.press('Tab')
        if target.evaluate("el=>el===document.activeElement"):
            break
    expect(target).to_be_focused()
    assert target.evaluate("""el=>{
      const s=getComputedStyle(el)
      return el.matches(':focus-visible') &&
        (s.outlineStyle!=='none' && parseFloat(s.outlineWidth)>=2 || s.boxShadow!=='none')
    }""")
    page.keyboard.press('Enter')


def fresh(page):
    page.goto(HOME)
    expect(page.locator(FIRST)).to_be_visible()
    expect(page.locator('.hp-intro .ho-card')).to_have_count(0)
    expect(page.locator('[data-front-resume]')).to_have_count(0)
    expect(page.locator('.hp-watch').first).to_be_visible()
    audit(page)
    keyboard_entry(page,page.locator('[data-front-compare]'))
    expect(page).to_have_url(HTML+'#diligence/free/shortlist/crwd/panw/zscaler')
    expect(page.locator('[data-dd-free]')).to_have_attribute('aria-current','page')
    expect(page.locator('[data-dd-stage=shortlist]')).to_have_attribute('aria-current','page')
    picks=page.locator('[data-dd-pick]')
    expect(picks.first).to_be_visible()
    assert picks.evaluate_all('els=>els.map(e=>e.value)') == ['crwd','panw','zscaler']
    picks.first.select_option('okta')
    expect(page.locator('.dd-profiles [data-dd-record=okta]')).to_be_visible()
    page.locator('.hp-brand').click()
    expect(page.locator(FIRST)).to_be_visible()
    page.reload()
    # A previous visit by itself should not pretend a watchlist exists.
    expect(page.locator(FIRST)).to_be_visible()
    assert not page.evaluate('pulseReviews.firstVisit')
    page.locator('.hp-watch').first.tap()
    expect(page.locator('#wl-name')).to_be_focused()
    expect(page.locator('#wl-name')).to_have_value('')
    expect(page.locator('[name=supplier]:checked')).to_have_count(0)
    page.keyboard.press('Escape')
    page.locator('.hp-brand').click()
    expect(page.locator(FIRST)).to_be_visible()
    assert not page.evaluate('pulseWatch.all()')
    page.locator('[data-front-example]').tap()
    expect(page).to_have_url(HTML+'#diligence/pro/shortlist/sample-a')
    expect(page.locator('[data-dd-pro]')).to_have_attribute('aria-current','page')
    expect(page.locator('[data-dd-stage=shortlist]')).to_have_attribute('aria-current','page')
    expect(page.locator('.dd-tools')).to_contain_text('Fictional')
    expect(page.locator('[data-dd-record=sample-a]').first).to_be_visible()
    page.locator('[data-dd-stage=decide]').click()
    page.locator('#tr-need').fill('37')
    page.locator('[data-tr-save]').click()
    page.locator('.hp-brand').click()
    draft=page.locator('[data-front-resume]')
    expect(draft).to_be_visible()
    draft.press('Enter')
    expect(page).to_have_url(HTML+'#diligence/pro/decide/draft')
    expect(page.locator('#tr-need')).to_have_value('37')
    assert page.evaluate('pulseWatch.active()') is None
    page.locator('[data-tr-decide]').click()
    page.locator('#tr-choice [name=supplier]').select_option('sample-b')
    page.locator('#tr-choice [name=rationale]').fill('Private review notes')
    page.locator('#tr-choice button[type=submit]').click()
    expect(page.locator('.ct-monitor')).to_be_visible()
    page.locator('.hp-brand').click()
    assert page.evaluate('pulseWatch.active()') is None
    resume=page.locator('[data-front-resume]')
    expect(resume).to_be_visible()
    assert 'Private review notes' not in page.locator('main').inner_text()
    audit(page)
    resume.press('Enter')
    expect(page.locator('.ct-history')).to_contain_text('Supplier B')
    expect(page.locator('.ct-history')).to_contain_text('Private review notes')


def tracked_ids(page):
    return page.evaluate('pulseWatch.events(pulseWatch.active()).map(e=>e.id)')


def shown(page):
    # Include rows behind Show more so a wrong scope cannot hide in the tail.
    return page.locator(EVENTS).evaluate_all('els=>els.map(e=>e.dataset.event)')


def quiet(page,shots):
    page.goto(HOME)
    page.evaluate("""()=>{
      const ids=['okta','cyera','sailpoint','s1','fortinet']
      const later=new Date(Date.parse(pulseWatch.localDay())+180*86400000).toISOString().slice(0,10)
      pulseWatch.save({name:'Identity and access',ids,groups:[],
        renewals:Object.fromEntries(ids.map(id=>[id,later])),
        contracts:Object.fromEntries(ids.map(id=>[id,{auto:'no'}]))})
    }""")
    page.reload()
    expect(page.locator(RETURN+' h1')).to_have_text('Identity and access')
    expect(page.locator('.front-return .hp-context')).to_contain_text('Alerts off')
    expect(page.locator('.rv-links [href="#since"]').first).to_contain_text('No new records')
    expect(page.locator('.arrival-follow a[href="#watchlists/alerts"]')).to_have_count(0)
    expect(page.locator('.hp-intro .ho-card')).to_have_count(0)
    expect(page.locator(MY)).to_contain_text('My suppliers')
    expect(page.locator(MY)).to_have_attribute('aria-pressed','true')
    assert shown(page)==tracked_ids(page) and shown(page)
    assert 'No new records' not in page.locator('h1').inner_text()
    audit(page)
    if shots:
        page.screenshot(path=shots/f'front-quiet-{page.viewport_size["width"]}.png')
    page.locator(MARKET).tap()
    expect(page.locator(MARKET)).to_have_attribute('aria-pressed','true')
    assert shown(page)==page.evaluate('D.feed.map(e=>e.id)')
    page.locator('#hp-reset-view').press('Enter')
    assert shown(page)==tracked_ids(page)
    page.locator('#settings-opener').tap()
    expect(page.locator('#hp-settings')).to_contain_text('Identity and access')
    page.keyboard.press('Escape')
    expect(page.locator('#settings-opener')).to_be_focused()
    page.locator('.rv-links [href="#since"]').first.click()
    expect(page.locator('#rv-results')).to_contain_text('No new records')
    expect(page.locator('#rv-results article')).to_have_count(0)
    page.locator('.hp-brand').click()
    expect(page.locator(RETURN)).to_be_visible()


def previews(page):
    page.evaluate("""()=>{
      sessionStorage.setItem('personal','private session value')
      localStorage.setItem('sentinel','private local value')
    }""")
    original=page.evaluate(PRIVATE)
    page.goto(HTML+'?sample=first#home')
    expect(page.locator(FIRST)).to_be_visible()
    expect(page.locator('[data-front-resume]')).to_have_count(0)
    assert page.evaluate('pulseWatch.all()') == []
    audit(page)
    page.locator('[data-front-clause=sample-a]').press('Enter')
    first=page.locator('#front-clause').inner_text()
    page.locator('[data-front-clause=sample-b]').tap()
    second=page.locator('#front-clause').inner_text()
    assert '30 days short' in first and '15 days extra' in second, (first,second)
    expect(page.locator('[data-front-clause=sample-a]')).to_have_attribute('aria-expanded','false')
    expect(page.locator('[data-front-clause=sample-b]')).to_have_attribute('aria-expanded','true')
    page.locator('[data-preview=free]').tap()
    expect(page).to_have_url(HTML+'?sample=free#home')
    expect(page.locator(RETURN+' h1')).to_have_text('Core suppliers')
    expect(page.locator('.rv-links [href="#since"]').first).to_contain_text('3 new records')
    expect(page.locator('.front-deadline')).to_have_attribute('datetime','2026-12-31')
    expect(page.locator('.front-deadline')).to_contain_text('9 days left')
    assert len(shown(page))==3
    assert 'Identity and access' not in page.locator('main').inner_text()
    audit(page)
    page.locator('.arrival-follow [href="#watchlists/alerts"]').tap()
    expect(page.locator('[data-watch=alerts]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-watch=read]').click()
    page.locator('.hp-brand').click()
    expect(page.locator(RETURN)).to_be_visible()
    expect(page.locator('.arrival-follow [href="#watchlists/alerts"]')).to_have_count(0)
    page.locator('[data-preview=first]').press('Enter')
    expect(page).to_have_url(HTML+'?sample=first#home')
    expect(page.locator(FIRST)).to_be_visible()
    assert page.evaluate('pulseWatch.active()') is None
    page.locator('#sample-exit').click()
    expect(page.locator(RETURN+' h1')).to_have_text('Identity and access')
    assert page.evaluate(PRIVATE)==original


def edges(page):
    # The selected supplier has no changes. Never silently substitute the market.
    page.evaluate("""()=>{
      const id=D.companies.find(c=>!pulseWatch.events({ids:[c.id]}).length).id
      pulseWatch.save({name:'Market <test> & suppliers', ids:[id],paused:true,groups:['results']})
    }""")
    page.reload()
    expect(page.locator(RETURN+' h1')).to_have_text('Market <test> & suppliers')
    expect(page.locator('.front-return .hp-context')).to_contain_text('Alerts paused')
    assert shown(page)==[]
    expect(page.locator('.arrival-follow [href="#watchlists/alerts"]')).to_have_count(0)
    audit(page)
    page.locator('[data-show-market]').tap()
    assert shown(page)==page.evaluate('D.feed.map(e=>e.id)')
    page.locator(MY).click()
    assert shown(page)==[]
    # Missing history is unknown. It must not convert every saved event into a new one.
    page.evaluate("""()=>{
      localStorage.setItem('pulse-2030-visit-v1','{')
      pulseWatch.select(pulseWatch.all()[0].id)
    }""")
    page.reload()
    expect(page.locator('.rv-links [href="#since"]').first).to_contain_text('Since my last visit')
    assert shown(page)==tracked_ids(page)
    check_width(page)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--shots',type=Path)
    args=parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        for width,height in ((390,844),(728,800),(1280,800)):
            errors=[]
            for scenario in (fresh,quiet):
                page=browser.new_page(viewport={'width':width,'height':height},has_touch=True,reduced_motion='reduce')
                page.set_default_timeout(3500)
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
                page.add_init_script(GUARD_SAMPLE)
                if scenario is fresh:
                    fresh(page)
                else:
                    quiet(page,args.shots)
                    previews(page)
                    edges(page)
                assert not errors,errors
                page.close()
            print(f'Front door {width}px passed',flush=True)
        browser.close()


if __name__=='__main__':
    main()
