"""Run after bash build.sh. Use --shots DIR to keep the reviewed Chromium frames."""
import argparse
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from smoke import HTML, check_width


# Measure labels on their rendered surfaces, including translucent backgrounds
# and any dimming applied by a parent. Ignore text links inside paragraphs.
AUDIT = """() => {
  const visible = e => e.checkVisibility({checkVisibilityCSS:true}) && e.getBoundingClientRect().width
  const rgb = s => s.match(/[.0-9]+/g).map(Number)
  const blend = (fg,bg,a=fg[3]??1) => bg.map((v,i)=>fg[i]*a+v*(1-a))
  const lum = color => color.reduce((v,n,i) => {
    const c=n/255
    return v + [.2126,.7152,.0722][i]*(c<=.04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
  }, .05)
  function ratio(e){
    let bg=[255,255,255], alpha=1
    const parents=[]
    for(let n=e;n;n=n.parentElement) parents.unshift(getComputedStyle(n))
    for(const s of parents){
      alpha*=Number(s.opacity)
      const color=rgb(s.backgroundColor)
      bg=blend(color,bg,alpha*(color[3]??1))
    }
    const fg=rgb(getComputedStyle(e).color)
    const a=lum(bg),b=lum(blend(fg,bg,alpha*(fg[3]??1)))
    return Math.max(a/b,b/a)
  }
  const small=[], faint=[], moving=[]
  let min=21, controls=0
  const parts = '.hp-bar,.hp-intro,.hp-chart-actions,.hp-coverage,.ho-card,.dd-head,.dd-cta,.tr-tools,.tr-heading,.tr-btn,.tr-matrix,.mp-point,.mk-trend-point,.mk-trend-top,.mk-nav,.mk-segments,.wl-intro,.wl-renew,.wl-tabs,.wl-actions'
  for(let e of document.querySelectorAll('button,a[href],input,select,summary')){
    if(!visible(e) || !e.closest(parts) || e.disabled)continue
    if(e.matches('a') && e.closest('p'))continue
    if(e.matches('input[type=checkbox],input[type=radio]')) e=e.labels[0]||e
    const {width:w,height:h}=e.getBoundingClientRect()
    const name=e.textContent.trim().slice(0,28)||e.getAttribute('aria-label')||e.id
    if(innerWidth<=390 && (w<44 || h<44))small.push([name,w,h])
    if(getComputedStyle(e).transitionDuration.split(',').some(t=>parseFloat(t)>.001))moving.push(name)
    controls++
    if(e.matches('[aria-current],[aria-pressed=true]'))continue
    for(const n of [e,...e.querySelectorAll('span,small,b,strong')]){
      if(!visible(n) || ![...n.childNodes].some(t=>t.nodeType===3 && t.textContent.trim()))continue
      const c=ratio(n)
      min=Math.min(min,c)
      if(c<4.5)faint.push([name,c])
    }
  }
  return {small, faint, moving, min, controls}
}"""


def tap_points(page, selector):
    """Check a 44px disc, then tap each center with real touch events."""
    points = page.locator(selector)
    errors = []
    for i in range(points.count()):
        point = points.nth(i)
        hits = point.evaluate("""e=>{
          e.scrollIntoView({block:'center',inline:'center',behavior:'instant'})
          const box=e.getBoundingClientRect(), x=box.x+box.width/2, y=box.y+box.height/2
          const misses=[]
          for (let a=0;a<2*Math.PI;a+=Math.PI/12) {
            const other=document.elementFromPoint(x+21*Math.cos(a),y+21*Math.sin(a))
            if (!e.contains(other)) misses.push(Math.round(a*180/Math.PI))
          }
          return {x,y,misses,w:box.width,h:box.height,day:e.dataset.day||e.dataset.month}
        }""")
        if min(hits['w'],hits['h'])<44 or hits['misses']:
            errors.append(hits)
        page.touchscreen.tap(hits['x'],hits['y'])
        expect(point).to_have_attribute('aria-pressed','true')
    return errors


def check(page, shots, width):
    card = page.locator('main .ho-card').first
    problems = []
    minimum = 21
    def capture(name):
        if shots:
            page.screenshot(path=shots / f'ho-{name}-{width}.png', animations='disabled')

    def screen(route, name, state=None):
        nonlocal minimum
        page.goto(HTML + '#' + route)
        page.evaluate('document.fonts.ready')
        if state:
            expect(card).to_have_attribute('data-state',state)
        check_width(page)
        capture(name)
        audit = page.evaluate(AUDIT)
        assert audit['controls'] > 0
        minimum = min(minimum,audit['min'])
        for key in ['small','faint','moving']:
            if audit[key]:
                problems.append((name,key,audit[key]))
        assert not page.evaluate("document.getAnimations().some(a => a.playState==='running')")

    screen('home','home')
    expect(page.locator('#hp-search')).to_be_hidden()
    expect(page.locator('#events article:visible')).to_have_count(3 if width<=820 else 5)
    assert page.locator('#events article .hp-ext').nth(1).evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight')
    page.locator('#arrival-more').click()
    expect(page.locator('#events article:visible')).to_have_count(16)
    page.locator('#arrival-more').click()
    page.locator('#search-opener').click()
    page.keyboard.press('Escape')
    expect(page.locator('#search-opener')).to_be_focused()
    page.goto(HTML+'#companies')
    page.keyboard.press('/')
    page.locator('#hp-search a[href="#companies"]').click()
    expect(page.locator('#hp-search')).to_be_hidden()
    expect(page.locator('#xp-results .xp-row:visible')).to_have_count(10)
    page.locator('.directory-more').click()
    expect(page.locator('#xp-results .xp-row:visible')).to_have_count(20)
    page.locator('.xp-tools input').fill('okta')
    page.locator('.xp-tools input').press('Enter')
    expect(page.locator('.pf-dashboard')).to_be_visible()
    if width<=820:
        page.locator('[data-measure="stock"]').click()
        expect(page.locator('.pf-stock')).to_be_visible()
        page.locator('[data-measure="hiring"]').click()
        expect(page.locator('.pf-hiring')).to_be_visible()
    page.locator('.profile-evidence > summary').first.click()
    expect(page.locator('#xp-events')).to_be_visible()
    page.keyboard.press('/')
    expect(page.locator('#ask')).to_be_focused()
    page.locator('#ask').fill('okt')
    capture('search')
    page.locator('[data-suggestion="okta"]').click()
    expect(page.locator('.hp-comp')).to_contain_text('Okta')
    page.locator('#hp-reset-view').click()
    expect(page.locator('.hp-comp')).to_have_count(0)
    if width==390:
        problems.extend(tap_points(page,'.mp-point'))
        screen('market','market')
        expect(page.locator('.mk-trend-point')).to_have_count(13)
        problems.extend(tap_points(page,'.mk-trend-point'))
    screen('watchlists/renewals','empty','grey')
    grey = card.evaluate('el=>el.outerHTML')
    today = date.fromisoformat(page.evaluate('pulseWatch.localDay()'))
    page.evaluate("""renewal=>pulseWatch.save({name:'Core suppliers',ids:['okta'],
        renewals:{okta:renewal}, contracts:{okta:{auto:'yes', notice:60, leads:[30,60,90]}}})""",
        (today+timedelta(days=90)).isoformat())
    screen('home','notice','yellow')
    screen('watchlists/renewals','renewal','yellow')
    expect(card).to_contain_text('Okta')
    card.locator('.ho-action').click()
    expect(page.locator('#drawer [data-renewal="okta"]')).to_be_visible()
    page.keyboard.press('Escape')

    screen('diligence/free','free','yellow')
    screen('diligence/pro','pro','yellow')
    expect(page.locator('[data-tr-gap="sample-a"]')).to_contain_text('30 days short')
    yellow = card.evaluate('el=>el.outerHTML')
    # Tab through real controls to ensure the action and disclosures are reachable.
    why = card.locator('.ho-why > summary')
    receipt = card.locator('.ho-receipt > summary')
    expect(receipt).to_be_hidden()
    for _ in range(35):
        page.keyboard.press('Tab')
        if why.evaluate('e=>e===document.activeElement'):
            break
    expect(why).to_be_focused()
    assert why.evaluate("e=>e.matches(':focus-visible') && parseFloat(getComputedStyle(e).outlineWidth)>=2")
    capture('focus')
    page.keyboard.press('Enter')
    expect(receipt).to_be_visible()
    receipt.press('Enter')
    expect(card.locator('.ho-receipt')).to_have_attribute('open','')
    if width == 390:
        for control in [why,receipt]:
            box = control.bounding_box()
            assert min(box['height'],box['width']) >= 44, box
    why.press('Enter')
    card.locator('.ho-action').press('Enter')
    expect(page.locator('#drawer #tr-editor')).to_be_visible()
    page.keyboard.press('Escape')
    page.locator('#tr-need').fill('12')
    expect(card).to_have_attribute('data-state','green')
    green = card.evaluate('el=>el.outerHTML')
    screen('diligence/pro/contracts/crwd/panw','unknown')
    expect(card).to_contain_text('Unknown')
    expect(card).not_to_have_attribute('data-state','green')

    # Simulate one failed local write, then confirm a successful retry clears
    # the stop and restores the actual decision. This touches no shared profile.
    page.evaluate("""() => {
      const original=Storage.prototype.setItem
      Storage.prototype.setItem=function(...args) {
        if(args[0]!=='pulse-2030-terms-v1')return original.apply(this,args)
        Storage.prototype.setItem=original
        throw new DOMException('Test storage full','QuotaExceededError')
      }
    }""")
    save = page.locator('[data-tr-save]')
    save.click()
    expect(card).to_have_attribute('data-state','red')
    expect(card.locator('.ho-action')).to_have_text('Download brief')
    capture('storage')
    with page.expect_download() as request:
        card.locator('.ho-action').click()
    assert 'CrowdStrike' in request.value.path().read_text()
    save.click()
    expect(card).to_have_attribute('data-state','yellow')
    page.locator('.tr-options > summary').click()
    expect(page.locator('[data-tr-saved]')).to_be_visible()
    page.locator('.tr-options > summary').click()
    card.locator('.ho-action').click()
    expect(page.locator('#tr-need')).to_be_focused()

    # Exercise faults through the shared renderer in a disposable page only.
    page.evaluate("""cards=>{
      const {derive,render}=pulseOverlay
      document.querySelector('main').innerHTML = [
        render(derive({stopped:true,snoozed:true})),render(derive({syncBroken:true})),
        render(derive({stale:true})), ...cards
      ].join('')
      scrollTo(0,0)
    }""",[yellow, green, grey])
    states = page.locator('main .ho-card')
    for i, state in enumerate(('red','red','yellow','yellow','green','grey')):
        node = states.nth(i)
        expect(node).to_have_attribute('data-state',state)
        expect(node.locator('.ho-label')).to_be_visible()
        mark = node.locator('.ho-mark').bounding_box()
        assert all(10<=mark[k]<=12 for k in ['width','height']), (state,mark)
    expect(states.nth(0)).to_contain_text('Stopped, snoozed')
    for i in (0,1):
        expect(states.nth(i).locator('.ho-action')).to_be_disabled()
    for i in (1,2):
        expect(states.nth(i)).to_contain_text('Last known')
    check_width(page)
    capture('states')
    page.add_style_tag(content='html{filter:grayscale(1)}')
    if shots:
        page.screenshot(path=shots / f'ho-grey-{width}.png', full_page=True)
    print(f'{width}px minimum unselected label contrast {minimum:.2f}:1')
    return problems


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if args.shots:
        args.shots.mkdir(parents=True,exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width,height in ((1280,800),(728,800),(390,844)):
            page = browser.new_page(viewport={'width':width,'height':height}, reduced_motion='reduce', has_touch=width==390)
            page.set_default_timeout(2500)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
            page.route('**://**/*',lambda r:r.abort() if r.request.url.startswith(('http:', 'https:')) else r.continue_())
            errors.extend(check(page,args.shots,width))
            page.close()
        browser.close()
    assert not errors,errors
    print('Status, disclosure, focus, targets, contrast, reduced motion and console checks passed.')


if __name__ == '__main__':
    main()
