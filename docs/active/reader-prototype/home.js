/* Interface icons from lucide-react, bundled with their license.
ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR
ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

---

The following Lucide icons are derived from the Feather project:

airplay, alert-circle, alert-octagon, alert-triangle, aperture, arrow-down-circle, arrow-down-left, arrow-down-right, arrow-down, arrow-left-circle, arrow-left, arrow-right-circle, arrow-right, arrow-up-circle, arrow-up-left, arrow-up-right, arrow-up, at-sign, calendar, cast, check, chevron-down, chevron-left, chevron-right, chevron-up, chevrons-down, chevrons-left, chevrons-right, chevrons-up, circle, clipboard, clock, code, columns, command, compass, corner-down-left, corner-down-right, corner-left-down, corner-left-up, corner-right-down, corner-right-up, corner-up-left, corner-up-right, crosshair, database, divide-circle, divide-square, dollar-sign, download, external-link, feather, frown, hash, headphones, help-circle, info, italic, key, layout, life-buoy, link-2, link, loader, lock, log-in, log-out, maximize, meh, minimize, minimize-2, minus-circle, minus-square, minus, monitor, moon, more-horizontal, more-vertical, move, music, navigation-2, navigation, octagon, pause-circle, percent, plus-circle, plus-square, plus, power, radio, rss, search, server, share, shopping-bag, sidebar, smartphone, smile, square, table-2, tablet, target, terminal, trash-2, trash, triangle, tv, type, upload, x-circle, x-octagon, x-square, x, zoom-in, zoom-out

The MIT License (MIT) (for the icons listed above)

Copyright (c) 2013-present Cole Bemis

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

;(() => {
  'use strict'
  const app = document.getElementById('app')
  const drawer = document.getElementById('drawer')
  const byId = id => document.getElementById(id)
  const esc = value => String(value ?? '').replace(/[&<>"']/g, token =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[token]))
  const date = (iso, full = true) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: full ? 'numeric' : undefined, timeZone: 'UTC'
  })
  const companies = new Map(D.companies.map(c => [c.id, c]))
  const rows = D.groups.map(g => ({...g, count: D.feed.filter(e => e.group === g.id).length}))
  const labels = {ownership: 'Acquisitions & divestitures', funding:'Funding rounds', results:'Results & guidance', restructuring:'Restructuring & layoffs', debt:'Debt & credit ratings', leadership:'Leadership changes'}
  const categories = {ownership:'M&A', funding:'Funding', results:'Results', restructuring:'Restructuring', debt:'Debt & credit', leadership:'Leadership'}
  const partial = D.coverage.some(g => g.read < g.registered)
  const companyHref = id => '#company/' + encodeURIComponent(id)
  const navItems = [['home','Changes'], ['companies','Companies'], ['market','Market']]
  let filter = ''
  let opener = null
  const mark = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path fill="#7c3aed" d="M14.6 1.5 4.2 13.4c-.5.6-.1 1.5.7 1.5h5.6l-1.3 7.2c-.2.9 1 1.4 1.6.7l10.4-11.9c.5-.6.1-1.5-.7-1.5h-5.6l1.3-7.2c.2-.9-1-1.4-1.6-.7z"/></svg>'
  const paths = {
    find: 'm21 21-4.34-4.34', external:'M7 7h10v10M7 17 17 7', next:'m9 18 6-6-6-6',
    arrow:'M5 12h14m-7-7 7 7-7 7', close:'M18 6 6 18M6 6l12 12', menu:'M4 5h16M4 12h16M4 19h16',
    down:'m6 9 6 6 6-6', filter:'M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3'
  }
  // Match the event symbols in web/src/components/EventIcon.tsx.
  const events = {
    ownership:'M2 3h4l3 5-3 5H2M14 8H9',
    funding:'M3 5c0-1.1 2.2-2 5-2s5 .9 5 2-2.2 2-5 2-5-.9-5-2zm0 0v6c0 1.1 2.2 2 5 2s5-.9 5-2V5M3 8c0 1.1 2.2 2 5 2s5-.9 5-2',
    results:'M3 13V8M8 13V4M13 13V6M2 13h12', restructuring:'M2 4h4v4h4v4h4',
    debt:'M4 2h6l3 3v9H4zM6 8h5M6 11h5', leadership:'M8 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM3 14c0-2.8 2.2-5 5-5s5 2.2 5 5'
  }
  const icon = (name, size = 16) => {
    const event = events[name]
    return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 ${event ? '16 16' : '24 24'}" fill="none" stroke="currentColor" stroke-width="${event ? '1.5' : '1.9'}" stroke-linecap="round" stroke-linejoin="round"><path d="${event || paths[name]}"/>${name === 'find' ? '<circle cx="11" cy="11" r="8"/>' : ''}</svg>`
  }
  const external = (url, label, description = label) => /^https?:\/\//i.test(url)
    ? `<a class="sp-out" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(description)} (opens in a new tab)">${esc(label)} ${icon('external')}</a>` : ''
  const method = () => external('https://securitymarketpulse.com/method/','How it works')
  const coverageButton = () => `<button class="sp-coverage" data-coverage aria-haspopup="dialog"><span class="sp-dot${partial ? '' : ' complete'}"></span>${partial ? 'Partial coverage' : 'All sources read'} ${icon('next',14)}</button>`
  const badge = e => `<span class="sp-type sp-${e.group}">${icon(e.group)}${e.group === 'results' && /guidance|expects/i.test(e.title) ? 'Guidance' : categories[e.group]}</span>`
  function row(e) {
    const c = companies.get(e.company)
    const headline = c && e.title.startsWith(c.name)
      ? `<a class="sp-name" href="${companyHref(c.id)}">${esc(c.name)}</a>${esc(e.title.slice(c.name.length))}`
      : esc(e.title)
    return `<article class="sp-row">
      <div class="sp-meta"><time datetime="${e.date}">${date(e.date)}</time>${badge(e)}</div>
      <h3>${headline}</h3>
      <div class="sp-links">
        <button data-event="${esc(e.id)}" aria-haspopup="dialog" aria-label="Details for ${esc(e.title)} ${date(e.date)}">Details ${icon('next',15)}</button>
        ${external(e.url,`Source · ${e.source}`,`Source · ${e.source} for ${e.title} ${date(e.date)}`)}
      </div>
    </article>`
  }
  function activity() {
    const max = Math.max(...rows.map(g => g.count),1)
    const sec = D.coverage.find(g => g.id === 'sec')
    const news = D.coverage.find(g => g.id === 'company')
    return `<aside class="sp-side" aria-label="Activity and coverage">
      <h2>Filter by event type</h2>
      <div class="sp-breakdown">${rows.slice().sort((a,b)=>b.count-a.count).map(g => `
        <button class="sp-bar sp-${g.id}" data-group="${g.id}" aria-pressed="false" aria-controls="sp-list" aria-label="Filter by ${esc(labels[g.id])}, ${g.count} events">
          <span class="sp-bar-name">${icon(g.id)}${esc(labels[g.id])}</span><b>${g.count}</b>
          <span class="sp-track"><i style="width:${100*g.count/max}%"></i></span>
        </button>`).join('')}</div>
      <a class="sp-link" href="#market">Explore 12 months ${icon('arrow',17)}</a>
      <section class="sp-brief">
        <h2>Source coverage</h2>
        <dl>${[news,sec].filter(Boolean).map(g=>`<div><dt>${esc(g.label)}</dt><dd>${g.read} of ${g.registered} read</dd></div>`).join('')}
        <div><dt>SEC revenue checks</dt><dd>${D.passed ? `${D.checks} passed` : 'Incomplete'}</dd></div></dl>
        <button class="sp-link" data-coverage aria-haspopup="dialog">See coverage details ${icon('next',15)}</button>
      </section>
    </aside>`
  }
  function renderFeed() {
    const selected = filter ? D.feed.filter(e => e.group === filter) : D.feed
    byId('sp-list').innerHTML = selected.map(row).join('') || `<p class="sp-empty">No matching events found in the sources checked.</p>`
    byId('sp-status').textContent = `${selected.length} ${selected.length === 1 ? 'event' : 'events'}${filter ? ' · '+labels[filter] : ''}`
    byId('sp-count').textContent = selected.length
    byId('sp-filter').value = filter
    byId('sp-active').innerHTML = filter ? `<span>${labels[filter]}</span><button data-clear>Clear filter ${icon('close',14)}</button>` : ''
    for(const button of app.querySelectorAll('[data-group]')) button.setAttribute('aria-pressed',String(button.dataset.group === filter))
  }
  function home() {
    byId('page').innerHTML = `<div class="sp-home">
      <div class="sp-opening">
        <div><h1>What changed in the last 30 days</h1>
          <div class="sp-date"><span>Snapshot · <time datetime="${D.date}">${date(D.date)}</time></span>${coverageButton()}</div>
        </div>
        <div class="sp-search-area">
          <div class="sp-search">
            <label for="sp-find">${icon('find',19)}<span class="sp-sr">Search for a company</span></label>
            <input id="sp-find" placeholder="Search by company or ticker" type="text" role="combobox" aria-autocomplete="list" aria-controls="sp-results" aria-expanded="false" autocomplete="off" spellcheck="false" enterkeyhint="search">
            <kbd>/</kbd><button class="sp-cancel" aria-label="Clear search" hidden>${icon('close',18)}</button>
            <div class="sp-matches" hidden><div id="sp-results" role="listbox" aria-label="Matching companies"></div><div id="sp-missing"></div></div>
            <span id="sp-search-status" class="sp-sr" role="status"></span>
          </div>
          <a class="sp-link" href="#companies">Browse by domain ${icon('arrow',17)}</a>
        </div>
      </div>
      <div class="sp-grid">
        <section aria-labelledby="sp-heading">
          <div class="sp-head">
            <h2 id="sp-heading">Latest changes <span id="sp-count" aria-hidden="true"></span></h2>
            <label class="sp-picker">${icon('filter')} Filter <span class="sp-long">by type</span> ${icon('down',15)}
              <select id="sp-filter" aria-label="Filter by event type" aria-controls="sp-list">
                <option value="">All events (${D.feed.length})</option>
                ${rows.map(g => `<option value="${g.id}">${esc(labels[g.id])} (${g.count})</option>`).join('')}
              </select>
            </label>
            <span class="sp-sort">Newest first</span>
          </div>
          <div id="sp-active"></div><span id="sp-status" role="status" class="sp-sr"></span>
          <div id="sp-list"></div>
          <details class="sp-rules"><summary>What counts as a change?</summary>
            <p>The list groups updates on one deal or funding round together. A filing notice with no person, amount or deal stays on the company page. Quarterly results link to the filing or company release. Each item keeps its source and date.</p>
            ${external('https://securitymarketpulse.com/filings.csv','Download the filings list (CSV)')}
          </details>
          <a class="sp-link sp-phone-market" href="#market">Explore 12 months ${icon('arrow')}</a>
        </section>
        ${activity()}
      </div></div>`
    renderFeed()
    byId('sp-filter').onchange = e => {filter = e.target.value; renderFeed()}
    setupSearch()
  }


  function setupSearch() {
    const input = byId('sp-find')
    const host = input.parentElement
    const list = byId('sp-results'), missing = byId('sp-missing'), clear = host.querySelector('button')
    let matches = [], active = -1
    function close() {
      list.parentElement.hidden = true
      input.setAttribute('aria-expanded','false')
      input.removeAttribute('aria-activedescendant')
      active = -1
    }
    function update() {
      close()
      const q = input.value.trim().toLowerCase()
      host.querySelector('kbd').hidden = !!q
      clear.hidden = !q
      if (!q) return
      const score = c => Math.max(...[c.name,c.full,c.ticker,...(c.aliases||[])].filter(Boolean).map(s => {
        const name = s.toLowerCase()
        return name === q ? 3 : name.startsWith(q) ? 2 : name.includes(q) ? 1 : 0
      }))
      matches = D.companies.filter(c=>score(c)>0).sort((a,b)=>score(b)-score(a) ||
        Number(b.kind==='Company')-Number(a.kind==='Company') || a.name.localeCompare(b.name))
      byId('sp-search-status').textContent = `${matches.length} matching records`
      list.innerHTML = matches.map((c,i)=>`<a role="option" tabindex="-1" id="sp-match-${i}" aria-selected="false" href="${companyHref(c.id)}"><strong>${esc(c.name)} <small>${esc(c.ticker)}</small></strong><span>${esc(c.kind)}</span></a>`).join('')
      missing.innerHTML = matches.length ? '' : `No matching company. Try a ticker or another name.<br>${external('https://securitymarketpulse.com/','Request a company on the live site')}`
      list.parentElement.hidden = false
      input.setAttribute('aria-expanded','true')
      list.scrollTop = 0
    }
    clear.onclick = () => {input.value=''; input.focus(); update()}
    input.oninput = update
    input.onfocus = update
    input.onclick = () => {if(list.parentElement.hidden) update()}
    input.onkeydown = e => {
      if (e.key === 'Escape') {e.preventDefault(); close(); return}
      if (!input.value.trim() || e.isComposing) return
      if (e.key === 'Enter' && !list.parentElement.hidden && matches.length) {
        e.preventDefault()
        location.hash = companyHref(matches[Math.max(0,active)].id)
      } else if (['ArrowUp','ArrowDown'].includes(e.key)) {
        e.preventDefault()
        if(list.parentElement.hidden) update()
        if(!matches.length) return
        active = (active < 0 && e.key === 'ArrowUp') ? matches.length-1 :
          (active + (e.key === 'ArrowUp' ? -1 : 1) + matches.length) % matches.length
        const option = list.children[active]
        for(const o of list.children) o.setAttribute('aria-selected',String(o===option))
        input.setAttribute('aria-activedescendant',option.id)
        option.scrollIntoView({block:'nearest'})
      }
    }
    host.onfocusout = e => { if(!host.contains(e.relatedTarget)) close() }
    list.onmousedown = e => e.preventDefault()
  }
  function showPanel(title,html) {
    opener = document.activeElement
    drawer.className = 'sp-panel'
    drawer.setAttribute('aria-labelledby','sp-title')
    drawer.innerHTML = `<div class="sp-panel-top">${title}<button aria-label="Close">${icon('close',20)}</button></div>${html}`
    drawer.querySelector('button').onclick = () => drawer.close()
    drawer.onclose = () => { if(opener?.isConnected) opener.focus({preventScroll:true}); opener=null }
    drawer.onclick = event => {
      if (event.target.closest('a[href^="#"]') || (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left)) drawer.close()
    }
    drawer.showModal()
    drawer.scrollTop = 0
  }
  function coverage() {
    showPanel('Coverage report', `<h2 id="sp-title">Sources checked on ${date(D.date)}</h2>
      <p>${partial ? 'Some sources could not be read. A zero count means we found no matching events in the sources checked.' : 'All registered sources were read.'}</p>
      ${D.coverage.map(g=>`<section>
        <h3>${esc(g.label)}</h3>
        <strong>${g.read} of ${g.registered} read</strong>
        <p>${esc(g.scope)}</p>
        ${g.reasons.length ? `<details><summary>Why ${g.registered-g.read} went unread</summary><ul>${g.reasons.map(r=>`<li>${r.count} · ${esc(r.text)}</li>`).join('')}</ul></details>` : ''}
      </section>`).join('')}
      <section><h3>SEC revenue checks</h3><strong>${D.passed ? `All ${D.checks} passed` : 'Incomplete'}</strong>
      <p>Certified revenue figures are re-derived from SEC filings. These checks cover only those figures.</p>${method()}</section>`)
  }
  function detail(e) {
    const c = companies.get(e.company)
    const sources = new Map()
    for (const item of e.items) {
      if (!sources.has(item.url)) sources.set(item.url, [])
      sources.get(item.url).push(item)
    }
    const sections = [...sources.values()].map(items => {
      const first = items[0]
      const dates = [...new Set(items.map(i => date(i.date)))]
      const excerpts = items.map(i => `<p>${dates.length > 1 ? date(i.date) + ' · ' : ''}${esc(i.text)}</p>`).join('')
      return `<section><h3>${esc(first.source)}${dates.length === 1 ? ' · ' + dates[0] : ''}</h3>
        ${excerpts}${external(first.url,'View source',`View source from ${first.source} for ${dates.join(', ')}`)}</section>`
    }).join('')
    showPanel(badge(e), `<p>${date(e.date)}</p><h2 id="sp-title">${esc(e.title)}</h2>
      ${e.company==='xage' && e.group==='funding' && e.items.some(i=>i.text.includes('$155 million')) ? '<p>Total funding to date <strong>$155M</strong></p>' : ''}
      ${sections}
      <a class="sp-link" href="${companyHref(c.id)}">View ${esc(c.name)} ${icon('arrow',18)}</a>`)
  }
  function menu(open) {
    byId('sp-nav').classList.toggle('open',open)
    byId('sp-menu').setAttribute('aria-expanded',String(open))
    byId('sp-menu').innerHTML = icon(open ? 'close':'menu',21)
  }
  app.addEventListener('click',e=>{
    const button = e.target.closest('button')
    if(button?.id==='sp-menu') {menu(button.getAttribute('aria-expanded')==='false'); return}
    menu(false)
    if(!button) return
    if(button.hasAttribute('data-coverage')) coverage()
    if(button.dataset.event) detail(D.feed.find(item=>item.id===button.dataset.event))
    if(button.hasAttribute('data-clear') || button.dataset.group) {
      const old = filter
      filter = button.dataset.group && button.dataset.group!==filter ? button.dataset.group : ''
      renderFeed()
      if(button.hasAttribute('data-clear')) {
        const picker = byId('sp-filter')
        ;(picker.offsetWidth ? picker : app.querySelector(`[data-group="${old}"]`))?.focus()
      }
    }
  })
  document.addEventListener('keydown',e=>{
    if(drawer.open) return
    if(e.key==='Escape' && byId('sp-menu').getAttribute('aria-expanded')==='true'){menu(false);byId('sp-menu').focus()}
    if(e.key==='/' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.closest('input,textarea,select,[contenteditable]')) {
      e.preventDefault()
      menu(false)
      if(byId('sp-find')) byId('sp-find').focus()
      else if(byId('page').querySelector('input')) byId('page').querySelector('input').focus()
      else {location.hash='#home';window.addEventListener('hashchange',()=>byId('sp-find')?.focus(),{once:true})}
    }
  })
  function render() {
    if(drawer.open) drawer.close()
    const route = location.hash.slice(1) || 'home'
    const active = /^(company|domain)\//.test(route) ? 'companies' : route
    app.innerHTML = `<header class="sp-banner"><div class="sp-inner">
      <a class="sp-brand" href="#home">${mark}Security Market Pulse</a>
      <button id="sp-menu" aria-label="Menu" aria-controls="sp-nav" aria-expanded="false">${icon('menu',21)}</button>
      <nav aria-label="Primary" id="sp-nav">${navItems.map(([id,label])=>`<a href="#${id}" ${active===id ? 'aria-current="page"' : ''}>${label}</a>`).join('')}${method()}</nav>
    </div></header><main tabindex="-1" id="page"></main>
    <footer class="sp-end"><span>Prototype · Data through ${date(D.date)} · No investment advice</span>${method()}</footer>`
    if(route==='home') home()
    else window.explore(route)
    document.title = (byId('page').querySelector('h1')?.textContent || 'Changes') + ' | Security Market Pulse'
    window.scrollTo({top:0,behavior:'instant'})
    byId('page').focus({preventScroll:true})
  }
  window.addEventListener('hashchange',render)
  render()
})()
