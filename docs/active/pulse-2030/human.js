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
  const demo=window.pulseSample?.enabled
  const preview=window.pulseSample?.mode
  const app = document.getElementById('app')
  const drawer = document.getElementById('drawer')
  const byId = id => document.getElementById(id)
  const esc = value => String(value ?? '').replace(/[&<>"']/g, token =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[token]))
  const date = (iso, full = true) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: full ? 'numeric' : undefined, timeZone: 'UTC'
  })
  const companies = new Map(D.companies.map(c => [c.id, c]))
  const labels = {ownership: 'Acquisitions & divestitures', funding:'Funding rounds', results:'Results & guidance', restructuring:'Restructuring & layoffs', debt:'Debt & credit ratings', leadership:'Leadership changes'}
  const categories = {ownership:'M&A', funding:'Funding', results:'Results', restructuring:'Restructuring', debt:'Debt & credit', leadership:'Leadership'}
  const overlay = window.pulseOverlay
  const companyHref = id => '#company/' + encodeURIComponent(id)
  const mark = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24"><path fill="#7c3aed" d="M14.6 1.5 4.2 13.4c-.5.6-.1 1.5.7 1.5h5.6l-1.3 7.2c-.2.9 1 1.4 1.6.7l10.4-11.9c.5-.6.1-1.5-.7-1.5h-5.6l1.3-7.2c.2-.9-1-1.4-1.6-.7z"/></svg>'
  const paths = {
    settings:'M10 2h4l.65 2.4 1.8 1.04 2.45-.6 2 3.46-1.77 1.86v3.68l1.77 1.86-2 3.46-2.45-.6-1.8 1.04L14 22h-4l-.65-2.4-1.8-1.04-2.45.6-2-3.46 1.77-1.86v-3.68L3.1 8.3l2-3.46 2.45.6 1.8-1.04L10 2ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
    reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
    find: 'm21 21-4.34-4.34', external:'M7 7h10v10M7 17 17 7', next:'m9 18 6-6-6-6',
    arrow:'M5 12h14m-7-7 7 7-7 7', close:'M18 6 6 18M6 6l12 12', menu:'M4 5h16M4 12h16M4 19h16',
    save:'M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z',
    code:'m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16', filter:'M2 5h20M6 12h12M9 19h6',
    bell:'M6 8a6 6 0 0 1 12 0c0 5.5 2.5 7 2.5 9h-17C3.5 15 6 13.5 6 8M10 20a2.25 2.25 0 0 0 4 0',
  }
  const icon = (name, size=17) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/>${name==='find'?'<circle cx="11" cy="11" r="8"/>':''}</svg>`
  const link = (url,text,desc=text) => /^https?:\/\//i.test(url) ? `<a class="hp-ext" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(desc)} (opens in a new tab)">${esc(text)}${icon('external',15)}</a>` : ''
  const company = c => `<a href="${companyHref(c.id)}">${esc(c.name)}</a>`
  const coverage = `<button data-coverage class="hp-coverage">${overlay.label(overlay.derive({kind:'coverage'}))}${icon('next',14)}</button>`
  const sample = ['Who raised funding?', 'Compare CrowdStrike and Zscaler', 'What changed at F5?']
  const saved = new Set()
  const brief = () => D.feed.filter(e=>saved.has(e.id))
  const normalize = s => String(s||'').toLowerCase().replace(/[’']s\b/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  const has = (q,term) => (' '+q+' ').includes(' '+term+' ')
  const names = c => [c.name, c.full, c.ticker?.split(' ')[0], ...c.aliases, c.name.replace(/ (Security|Networks|Systems|Enterprises)$/,'')].map(normalize).filter(Boolean)
  const domainNames = {
    'endpoint-xdr':['xdr','endpoint'], secops:['security operations','siem','soar'], 'managed-security':['mdr'],
    'network-sase':['sase','network security'], cloud:['cloud'], identity:['iam'], exposure:['vulnerability','exposure'],
    appsec:['appsec'], 'ot-iot':['ot','iot'], 'ai-security':['ai'], 'solution-providers':['solution providers']
  }
  const topics = {
    ownership:/\b(acquir\w*|acquisitions?|mergers?|divest\w*|m a|buys?|bought|takeovers?|deals?)\b/,
    funding:/\b(funding|financing|fundrais\w*|rais\w*|rounds?|venture)\b/,
    results:/\b(results?|guidance|growth|revenues?|earnings|quarters?|filings?|grew|reported)\b/,
    restructuring:/\b(restructur\w*|layoffs?|job cuts?|downsizing|shutdowns?)\b/,
    debt:/\b(debt|credit|loans?|ratings?|borrow\w*)\b/,
    leadership:/\b(leadership|boards?|executives?|appoint\w*|ceo|cfo)\b/
  }
  function suggestions(q) {
    const key = normalize(q)
    if (!key) return []
    const score = c => Math.max(...names(c).map(n=>n===key ? 3 : n.startsWith(key) ? 2 : n.includes(key) ? 1 : 0))
    return D.companies.filter(c=>score(c)>0).sort((a,b)=>score(b)-score(a)||
      Number(a.kind!=='Company')-Number(b.kind!=='Company')||a.name.localeCompare(b.name))
  }
  function match(text,explicit) {
    let q = normalize(text)
    const people = []
    // Match the longest company name first, so a product never silently becomes its parent.
    const candidates = D.companies.flatMap(c=>names(c).map(n=>({n,c})))
      .sort((a,b)=>b.n.length-a.n.length || Number(a.c.kind!=='Company')-Number(b.c.kind!=='Company'))
    if (explicit) { people.push(explicit); q='' }
    else for(const {n,c} of candidates) {
      if((n.length===1&&q!==n) || !has(q,n)) continue
      if(!people.includes(c)) people.push(c)
      q=(' '+q+' ').replace(' '+n+' ',' ').trim()
    }
    const domain=D.domains.find(d=>[d.name,d.id,...(domainNames[d.id]||[])].some(k=>has(q,normalize(k))))
    const group=Object.keys(topics).find(id=>topics[id].test(q)) || ''
    if (!group && !domain && !people.length && q) {
      const first=suggestions(q)[0]
      if(first && q.length>=3) people.push(first)
    }
    const unknown = text.trim() && !people.length && !domain && !group && !/^(what changed|recent changes|all|all changes|all events|latest changes|market|show all)$/.test(q)
    return {people,domain,group,questionGroup:group,unknown}
  }
  let question='', selection=match(''), selectedDay='', pulseView='wave'
  const concerns=(event,c)=>event.items.some(i=>i.company===c.id)||event.company===c.id||has(normalize(event.title),normalize(c.name))
  // The listing, daily plot and selection sent to the agent share this scope.
  let showMarket=false
  function scope() {
    const {people,domain,group,unknown}=selection
    const list=window.pulseWatch.active()
    const recent=list?window.pulseReviews.changes(list):[]
    const scoped=!!list && !showMarket && !question
    const newOnly=scoped&&recent.length>0
    const feed=newOnly?recent:scoped?window.pulseWatch.events(list):D.feed
    const base=unknown?[]:feed.filter(e=>(!people.length||people.some(c=>concerns(e,c)))
      &&(!domain||D.companies.some(c=>c.domains.includes(domain.id)&&concerns(e,c))))
    const plot=base.filter(e=>!group||e.group===group)
    const events=plot.filter(e=>!selectedDay||e.date===selectedDay)
    const label=[unknown?'No match':'', people.map(c=>c.name).join(', '),domain?.name,labels[group],selectedDay?date(selectedDay):newOnly?'New records':'Last 30 days'].filter(Boolean).join(' · ')
    return {base,plot,events,label,scoped,newOnly,canSwitch:!!list,hasNew:recent.length>0}
  }
  function comparison(people) {
    if (!people.length) return ''
    return `<div class="hp-comp">${people.map(c=>{
      const r=c.revenue
      const f=c.funding
      return `<div><h3>${company(c)} ${icon('next',14)}</h3>${r?`
        <span>Revenue ${esc(r.value)} <strong>${esc(r.growth)}</strong> year over year</span>
        <small>${esc(r.period)} · ${link(r.url,c.certified?'SEC filing':'Company report')}</small>` :
        f ? `<span>Funding round <strong>${esc(f.amount)}</strong></span><small>${date(f.date)} · ${link(f.url,'Source')}</small>` :
        '<span>No separate revenue or funding figure on file.</span>'}</div>`
    }).join('')}</div>`
  }
  function save(e) {
    const active=saved.has(e.id)
    return `<button data-save="${esc(e.id)}" aria-pressed="${active}" aria-label="${active?'Remove from':'Add to'} brief, ${esc(e.title)}">${icon('save',17)}<span>${active?'Saved':'Save'}</span></button>`
  }
  const category = e => (e.group==='results' && /guidance|expects/.test(e.title)) ? 'Guidance' : categories[e.group]
  function row(e,hidden=false) {
    const c=companies.get(e.company)
    const title=e.title.startsWith(c.name)?company(c)+esc(e.title.slice(c.name.length)):esc(e.title)
    return `<article class="hp-event"${hidden===true?" hidden":""}>
      <div class="hp-time"><time datetime="${e.date}">${date(e.date,false)}</time><span>${category(e)}</span></div>
      <h3>${title}</h3>
      <div class="hp-tools"><button data-event="${esc(e.id)}" aria-label="Details for ${esc(e.title)} ${date(e.date)}">Details ${icon('next',14)}</button>
      ${link(e.url,e.source,'Source · '+e.source+' for '+e.title)}
      ${save(e)}</div></article>`
  }
  // The key matches the Market timeline. A bar counts the same records as its day in the feed.
  const typeColors={ownership:'#225cdb',funding:'#8965d3',results:'#12a4b7',restructuring:'#d99124',debt:'#b35b88',leadership:'#647fa2'}
  const typeLabel=id=>id==='results'?labels[id]:categories[id]
  function filterType(group) {
    if(selection.questionGroup&&selection.questionGroup!==group) {
      // Keep the resolved suppliers and domain visible in the caption.
      selection.questionGroup=''
      question=''
      byId('ask').value=''
    }
    selection.group=group
    selectedDay=''
    update()
  }
  function byType(host,base,plot) {
    const previous=host.contains(document.activeElement)?document.activeElement.dataset:null
    const groups=D.groups.map(({id})=>({id,count:base.filter(e=>e.group===id).length})).filter(g=>g.count)
    const days=new Map()
    for(const event of plot) {
      if(!days.has(event.date))days.set(event.date,[])
      days.get(event.date).push(event)
    }
    const max=Math.max(...Array.from(days.values(),items=>items.length))
    const key=groups.map(({id,count})=>`<button data-pulse-group="${id}" aria-pressed="${selection.group===id}" style="--hp-key:${typeColors[id]}"><i></i>${esc(typeLabel(id))} <b>${count}</b></button>`).join('')
    const rows=Array.from(days,([iso,items])=>{
      const names=[...new Set(items.map(e=>companies.get(e.company).name))]
      const label=names.length>2?names.length+' companies':names.join(' + ')
      const sizes=groups.map(({id})=>({id,n:items.filter(e=>e.group===id).length})).filter(g=>g.n)
      const breakdown=sizes.map(({id,n})=>labels[id]+' '+n).join(', ')
      const detail=selectedDay===iso?`<span class="hp-breakdown">${esc(sizes.map(({id,n})=>typeLabel(id)+' '+n).join(' · '))}</span>`:''
      const description=`${date(iso,false)}, ${items.length} ${items.length===1?'change':'changes'}, ${names.join(', ')}, ${breakdown}`
      const segments=sizes.map(({id,n})=>`<i data-group="${id}" data-count="${n}" style="width:${100*n/max}%;background:${typeColors[id]}"></i>`).join('')
      return `<button class="hp-day-row" data-day="${iso}" aria-pressed="${selectedDay===iso}" aria-label="${esc(description)}" title="${esc(breakdown)}">
        <time datetime="${iso}">${date(iso,false)}</time><span>${esc(label)}</span>
        <span class="hp-day-track" aria-hidden="true">${segments}</span>
        <b>${items.length}</b>${icon('next',14)}${detail}</button>`
    }).join('')
    host.innerHTML=`<div class="hp-key" role="group" aria-label="Filter by event type">${key}</div><div class="hp-day-list" role="group" aria-label="Days with matching changes">${rows}</div>`
    for(const b of host.querySelectorAll('[data-pulse-group]')) {
      const id=b.dataset.pulseGroup
      b.onclick=()=>filterType(selection.group===id?'':id)
      if(previous?.pulseGroup===id)b.focus({preventScroll:true})
    }
    for(const b of host.querySelectorAll('[data-day]')) {
      b.onclick=()=>chooseDay(selectedDay===b.dataset.day?'':b.dataset.day)
      b.onkeydown=e=>{if(e.key==='Escape'&&selectedDay)chooseDay('')}
      if(previous?.day===b.dataset.day)b.focus({preventScroll:true})
    }
  }
  let showAll=false
  function syncReset() {
    if(!byId('hp-reset-view')) return
    const active=(showMarket&&!byId('hp-feed-scope').hidden)||question||selectedDay||selection.group||selection.people.length||selection.domain||pulseView!=='wave'
    byId('hp-reset-view').hidden=!active
    const filtering=!!(question||selectedDay||selection.group||selection.people.length||selection.domain)
    byId('arrival-body').classList.toggle('filtered',filtering)
    byId('page').querySelector('.arrival').classList.toggle('front-searching',filtering)
  }
  function update() {
    const {people,domain,group,unknown}=selection
    const {base,events,plot,scoped,newOnly,canSwitch,hasNew}=scope()
    const picker=byId('hp-feed-scope')
    picker.hidden=!canSwitch
    picker.querySelector('[data-feed=new]').textContent=hasNew?'New for you':'My suppliers'
    for(const btn of picker.querySelectorAll('button'))btn.setAttribute('aria-pressed',String(scoped===(btn.dataset.feed==='new')))
    const caption=[people.map(c=>c.name).join(', '),domain?.name,labels[group]].filter(Boolean).join(' · ')
    byId('hp-answer').innerHTML=unknown?
      `<p>No match for “${esc(question)}”. Try a company name, a market domain or an event type.</p>`:
      `${caption?`<div class="hp-match">${esc(caption)} <button data-reset>Clear ${icon('close',14)}</button></div>`:''}
      ${comparison(people)}`
    const agreement = base.find(e=>e.group==='ownership'&&e.company==='crwd')
    const announcement = agreement?.items.find(i=>i.source==='CrowdStrike announcement')
    if (announcement && people.some(c=>c.id==='crwd') && people.some(c=>c.id==='zscaler')) {
      byId('hp-answer').insertAdjacentHTML('beforeend', `<div class="hp-deal"><span>CrowdStrike described a single Falcon Flex contract as an option <strong>after closing</strong>. ${link(announcement.url,'Announcement')}</span><button data-event="${agreement.id}">Review the agreement ${icon('next')}</button></div>`)
    }
    byId('hp-clear').hidden=!byId('ask').value
    syncReset()
    byId('hp-vis').hidden=!plot.length
    const toggle=document.querySelector('[data-front-wave]')
    const contract=document.querySelector('.front-contract')
    const expanded=toggle?.getAttribute('aria-expanded')==='true'
    const overview=scoped&&!byId('arrival-body').classList.contains('filtered')
    const activity=document.querySelector('[data-portfolio-activity]')
    if(activity&&(!overview||pulseView!=='wave'))activity.open=true
    const showPlot=plot.length&&(!contract||expanded||!overview)&&(!activity||activity.open)
    byId('arrival-chart').hidden=!showPlot
    if(contract){
      contract.hidden=!!showPlot||!overview
      toggle.hidden=!plot.length||!overview
      toggle.textContent=expanded?'Show contract terms':'Show activity chart'
    }
    byId('arrival-body').classList.toggle('without-plot',!plot.length)
    byId('arrival-body').classList.toggle('by-type',!!showPlot&&pulseView==='types')
    byId('hp-views').hidden=!plot.length
    for(const button of document.querySelectorAll('[data-pulse-view]'))button.setAttribute('aria-pressed',String(pulseView===button.dataset.pulseView))
    byId('hp-chart-hint').textContent=!plot.length?'':pulseView==='wave'
      ?'Select a day to filter the list.'
      :'Select a type to filter or a day to see its changes.'
    byId('hp-chart-info').textContent=`${plot.length} ${plot.length===1?'change':'changes'} ${newOnly?'since last visit':'in 30 days'}`
    byId('hp-results-title').textContent=selectedDay?`${date(selectedDay)} · ${events.length} ${events.length===1?'change':'changes'}`:caption?'Matching changes':newOnly?'New watchlist changes':scoped?'Watchlist · last 30 days':'Market · last 30 days'
    byId('hp-results-title').classList.toggle('hp-sr',canSwitch&&!selectedDay)
    byId('hp-all').hidden=!selectedDay
    byId('type').innerHTML=`<option value="">All event types (${base.length})</option>`+D.groups.map(g=>`<option value="${g.id}" ${group===g.id?'selected':''}>${esc(g.label)} (${base.filter(e=>e.group===g.id).length})</option>`).join('')
    byId('hp-type-label').textContent=(categories[group]||'All types')+' ('+plot.length+')'
    const compact=!question && !selectedDay && !group && !domain && !people.length && !showAll
    const limit=matchMedia('(max-width:820px)').matches?3:5
    const more=byId('arrival-more')
    more.hidden=events.length<=limit || (!compact && !showAll) || !!(question || selectedDay || group || domain || people.length)
    more.textContent=showAll?'Show fewer changes':'Show all '+events.length+' changes'
    more.setAttribute('aria-expanded',String(showAll))
    byId('events').innerHTML=events.map((e,i)=>row(e,i>=limit&&compact)).join('')||`<p>${unknown?'Search matches only the terms in this snapshot.':'No matching changes found in the sources checked over the last 30 days.'} ${scoped?'<button data-show-market>Show full market</button>':'<button data-reset>Show all changes</button>'}</p>`
    byId('hp-status').textContent=`${events.length} matching changes. ${caption}`
    const host=byId('signal')
    if(showPlot&&pulseView==='wave')window.drawPulse(host,plot,selectedDay,chooseDay,newOnly?window.pulseReviews.previousThrough:null)
    else {
      host._pulseCleanup?.()
      if(showPlot)byType(host,base,plot)
      else host.replaceChildren()
    }
  }
  function chooseDay(day) {
    selectedDay=day||''
    update()
    const el=byId('hp-event-head')
    const rect=el.getBoundingClientRect()
    if(rect.top<0 || rect.bottom>innerHeight-120) el.scrollIntoView({block:'start'})
  }
  function submit(text, c) {
    if(byId('hp-search').open)byId('hp-search').close()
    showAll=false
    question=text.trim()
    if(question)showMarket=true
    selection=match(question,c)
    selectedDay=''
    if(!byId('hp-results-title')) {location.hash='#home';return}
    byId('ask').value=question
    byId('hp-complete').hidden=true
    byId('hp-complete').replaceChildren()
    byId('ask').removeAttribute('aria-activedescendant')
    byId('ask').setAttribute('aria-expanded','false')
    update()
    if(question){byId('page').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'})}
  }
  function wireInput() {
    const input=byId('ask'), menu=byId('hp-complete')
    let matches=[], active=-1
    function close() {
      menu.hidden=true
      active=-1
      input.removeAttribute('aria-activedescendant')
      input.setAttribute('aria-expanded','false')
    }
    function suggest() {
      close()
      byId('hp-clear').hidden=!input.value
      matches=suggestions(input.value).slice(0,8)
      if(!matches.length) return
      menu.innerHTML=matches.map((c,i)=>`<button type="button" tabindex="-1" id="hp-opt-${i}" data-suggestion="${c.id}" role="option" aria-selected="false"><span>${esc(c.name)} <small>${esc(c.ticker)}</small></span><small>${c.kind}</small></button>`).join('')
      menu.hidden=false
      input.setAttribute('aria-expanded','true')
    }
    const dialog=byId('hp-search')
    byId('search-opener').onclick=()=>{dialog.showModal();input.focus();input.select()}
    dialog.onclose=()=>{close();input.value=question;byId('hp-clear').hidden=!question}
    dialog.onclick=e=>{if(e.target===dialog||e.target.closest('[data-search-close],a[href]'))dialog.close()}
    byId('hp-clear').onclick=()=>{input.value='';suggest();input.focus()}
    byId('hp-form').onsubmit=e=>{e.preventDefault();close();submit(input.value)}
    input.oninput=suggest
    input.onkeydown=e=>{
      if(e.key==='Escape') {close();return}
      if(menu.hidden||e.isComposing) return
      if(e.key==='Enter'&&active>=0) {
        e.preventDefault()
        const c=matches[active]
        close()
        submit(c.name,c)
      } else if(e.key==='ArrowDown'||e.key==='ArrowUp') {
        e.preventDefault()
        active=e.key==='ArrowUp'?(active<=0?matches.length-1:active-1):(active+1)%matches.length
        Array.from(menu.children).forEach((el,i)=>el.setAttribute('aria-selected',i===active))
        input.setAttribute('aria-activedescendant',menu.children[active].id)
        menu.children[active].scrollIntoView({block:'nearest'})
      }
    }
    menu.onmousedown=e=>e.preventDefault()
    byId('hp-form').onfocusout=e=>{if(!byId('hp-form').contains(e.relatedTarget)) close()}
  }
  let pendingCompany = null, pendingSettings = null
  function watchLink({list,status}) {
    const title = list ? `${esc(list.name)} · ${status}` : 'Track suppliers'
    const label = list ? `<span>${esc(list.name)}</span><b>${status}</b>` : title
    return `<a class="hp-watch" href="#watchlists" title="${title}" aria-label="${title}">${icon('bell',16)}${label}</a>`
  }
  function companyWatchLink(route) {
    const company = D.companies.find(c=>companyHref(c.id)==='#'+route)
    if(!company) return
    const tracked = window.pulseWatch.active()?.ids.includes(company.id)
    const action = tracked ? '<a class="hp-watch" href="#watchlists">View watchlist</a>' :
      `<button class="hp-watch" data-track="${esc(company.id)}">${icon('bell',16)}Track supplier</button>`
    document.querySelector('#page .xp-crumb')?.insertAdjacentHTML('beforeend',action+
      `<a class="rv-company" href="#compare/${encodeURIComponent(company.id)}">Compare suppliers ${icon('next',15)}</a>`)
  }
  function previewLinks() {
    return `<nav class="preview-links" aria-label="Preview a visit">${[
      ['first','First<span>&nbsp;visit</span>'],['free','Free'],['pro','Pro · 5'],
      ['portfolio','Pro · 25<span>&nbsp;Busy</span>'],['quiet','<span>Pro · 25&nbsp;</span>Quiet']
    ].map(([id,title])=>`<a class="sample-entry" data-preview="${id}" href="${id===preview?'':'?sample='+id}#home" ${id===preview?'aria-current="page"':''}>${title}</a>`).join('')}</nav>`
  }
  function openSettings() {
    const dialog=byId('hp-settings'), store=window.pulseWatch
    const lists=store.all(), selected=store.active()||lists[0]
    const action=(intent,label,hint='')=>`<button data-settings="${intent}"><span>${label}${hint?`<small>${esc(hint)}</small>`:''}</span>${icon('next',17)}</button>`
    dialog.innerHTML=`<div class="search-panel">
      <div class="search-head"><strong id="settings-title">Settings</strong>
        <button data-settings-close aria-label="Close settings">${icon('close',20)}</button></div>
      ${selected?lists.length>1?`<label>Watchlist<select id="settings-list">${lists.map(l=>`<option value="${esc(l.id)}" ${l.id===selected.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`:`<h3>${esc(selected.name)}</h3>`:
        '<p>Choose suppliers to track their changes, set alerts and add renewal dates.</p>'}
      <div id="settings-actions"></div>
      ${action('new','Create watchlist')}
      ${demo?'':`<div class="sample-settings"><h3>Try a sample visit</h3>${previewLinks()}</div>`}
      <p>${demo?'Sample edits reset on replay or reload.':store.persistent()?'Your watchlists stay in this browser.':'Storage unavailable. Changes last only until you reload.'}</p>
    </div>`
    const picker=byId('settings-list')
    const selectedList=()=>picker?lists.find(l=>l.id===picker.value):selected
    function actions(){
      const list=selectedList()
      if(!list)return
      const state=overlay.derive({kind:'watch',list,screen:'home'})
      const dated=state.rows.filter(r=>r.date).length
      byId('settings-actions').innerHTML=action('edit','Suppliers and list name',list.ids.length+' tracked')+
        action('rules','Alert rules and thresholds',list.paused?'Alerts paused':state.status)+
        action('dates','Renewal dates and reminders',dated?`${dated} of ${list.ids.length} dates saved`:'No dates saved')
    }
    if(picker)picker.onchange=actions
    actions()
    dialog.onclick=e=>{
      if(e.target===dialog||e.target.closest('[data-settings-close]')) dialog.close()
      const intent=e.target.closest('[data-settings]')?.dataset.settings
      if(!intent)return
      dialog.close()
      // A watchlist is private. Pass its ID in memory and let Save commit any selection.
      pendingSettings={intent,id:intent==='new'?undefined:selectedList().id}
      if(location.hash==='#watchlists')render()
      else location.hash='#watchlists'
    }
    dialog.showModal()
  }
  function searchBox() {
    return `<dialog id="hp-search" class="hp-drawer" aria-label="Search supplier changes"><div class="search-panel">
        <div class="search-head"><strong>Search supplier changes</strong>
          <button data-search-close aria-label="Close search">${icon('close',20)}</button></div>
        <form id="hp-form" role="search">
          ${icon('find',19)}
          <input id="ask" type="text" value="${esc(question)}" role="combobox" aria-autocomplete="list" autocomplete="off" spellcheck="false" aria-controls="hp-complete" aria-expanded="false" aria-describedby="hp-help" aria-label="Search by company, domain or event type" placeholder="Company, domain or event">
          <button type="button" id="hp-clear" aria-label="Clear search" ${question?'':'hidden'}>${icon('close')}</button>
          <button id="hp-go" aria-label="Find changes">${icon('arrow',19)}</button>
          <div id="hp-complete" role="listbox" aria-label="Company matches" hidden></div>
        </form>
        <p id="hp-help">Search the 30 days through ${date(D.date)} or try a question.</p>
        <div class="hp-samples">${[1,0,2].map(i=>`<button data-query="${i}">${esc(sample[i])}${icon('next')}</button>`).join('')}</div>
        <a href="#companies">Browse all companies ${icon('next')}</a>
      </div></dialog>`
  }
  function exampleCard(){
    const draft=window.termReview.example()
    const suppliers=draft.ids.map((id,i)=>({id,name:'Supplier '+String.fromCharCode(65+i)}))
    const {rows}=overlay.derive({kind:'contracts',sample:true,suppliers,...draft})
    const maximum=Math.max(draft.need,...rows.map(r=>r.n))
    return `<section class="front-example" aria-label="Fictional contract comparison" style="--target:${100*draft.need/maximum}%">
      <div><span>Fictional contracts</span>
        <a data-front-example href="#diligence/pro/shortlist/sample-a">Try example ${icon('next',15)}</a></div>
      <h2>Who allows at least ${draft.need} days to move data?</h2>
      <div class="front-plot">${rows.map(r=>`<button type="button" data-front-clause="${r.id}" aria-expanded="false" aria-controls="front-clause">
        <span>${r.name}</span>
        <span class="front-track"><i style="width:${100*r.n/maximum}%"></i></span>
        <strong>${r.n} days</strong>${icon('next',14)}
      </button>`).join('')}</div>
      <p id="front-clause" hidden></p>
    </section>`
  }
  function wireExample(root){
    const buttons=root.querySelectorAll('[data-front-clause]')
    if(!buttons.length)return
    const draft=window.termReview.example()
    const detail=byId('front-clause')
    for(const button of buttons)button.onclick=()=>{
      const expand=button.getAttribute('aria-expanded')!=='true'
      for(const other of buttons)other.setAttribute('aria-expanded',String(other===button&&expand))
      const offer=draft.terms[button.dataset.frontClause]
      const gap=offer.days-draft.need
      detail.textContent=`${offer.exitRef} · ${offer.exitQuote}. ${gap===0?'Exact fit.':Math.abs(gap)+' days '+(gap<0?'short.':'extra.')}`
      detail.hidden=!expand
    }
  }
  function firstVisit(watch){
    return `<div class="front-start">
      <div class="front-purpose">
        <h1>Which supplier would you sign with?</h1>
        <p>Compare the companies behind the products. Track changes and notice deadlines through renewal.</p>
        <div class="front-start-actions">
          <a data-front-compare href="#diligence/free/shortlist/crwd/panw/zscaler">Compare suppliers ${icon('arrow',18)}</a>
          <button class="hp-watch" data-front-track>${icon('bell',18)}Track suppliers</button>
        </div>
      </div>
      ${exampleCard()}
    </div>
    <div class="front-meta"><div class="hp-context">${demo?`<time>Through ${date(D.date)}</time>`:'Through '+date(D.date)} ${coverage}</div>
      ${window.pulseReviews.shortcuts(icon,watch,true,'')}
    </div>`
  }
  function contractPanel(review){
    const {id,days,need,gap,decision,stale,recorded,followups,href,followupHref}=review
    const supplier=esc(companies.get(id)?.name)
    const question=followups[0]
    const outcome=({renew:'Renew',renegotiate:'Renegotiate',exit:'Exit',pending:'Pending'})[decision]
    const count=n=>n+(n===1?' day':' days')
    const known=Number.isInteger(days)&&Number.isInteger(need)&&need>0&&Number.isInteger(gap)
    const width=known?100*Math.min(days,need)/Math.max(days,need):0
    const comparison=known?(gap===0?'Exact match':count(Math.abs(gap))+(gap<0?' short':' extra')):'Unknown'
    const status=stale?`Last decision · ${outcome} · Review changes`:recorded?`Decision · ${outcome}`:''
    return `<section class="front-contract" data-decision="${esc(decision)}" data-stale="${!!stale}" aria-labelledby="contract-title">
      <div class="contract-source">${supplier} · ${review.fictional?'Fictional contract terms':'Saved contract terms'}</div>
      <h2 id="contract-title">Export access · ${comparison}</h2>
      ${known?`<div class="contract-window" aria-hidden="true" data-gap="${gap<0?'short':'met'}"><i style="width:${width}%"></i></div>`:''}
      <div class="contract-span"><span>${Number.isInteger(days)?count(days):'Unknown'} allowed</span>
        <span>${Number.isInteger(need)?count(need):'Unknown'} needed</span></div>
      ${status?`<strong class="contract-status">${esc(status)}</strong>`:''}
      ${question?`<div class="contract-task">
        <strong>${esc(question.owner||'Unassigned')} · ${question.due?'Due '+date(question.due,false):'No due date'}</strong>
        <p id="contract-request">${esc(question.ask)}</p>
        <a data-front-followup aria-describedby="contract-request" href="${esc(followupHref)}">${followups.length===1?'Review follow-up':'Review '+followups.length+' follow-ups'} ${icon('next',15)}</a>
      </div>`:`<div class="contract-task"><strong>No open follow-ups</strong>
        <a href="${esc(href)}">View renewal record ${icon('next',15)}</a></div>`}
      ${preview==='pro'?'<a class="rk-example" href="?sample=risks#watchlists">Try a signed agreement with an open risk →</a>':''}
    </section>`
  }
  function reviewContext(){
    const list=window.pulseWatch.active()
    const saved=window.diligenceState.resume()
    const unrelated=list&&saved?.watchId&&saved.watchId!==list.id
    const review=unrelated||(saved?.pro&&preview==='free')?null:saved
    const portfolio=list&&preview!=='free'?window.diligenceState.portfolio(list):null
    const contract=!portfolio&&review?.pro?window.diligenceState.summary(review):null
    const draftIds=!saved&&preview!=='free'?window.termReview.latestIds():null
    const choice=portfolio?.decisions[0]||portfolio?.items.find(i=>i.href.startsWith('#diligence/'))||contract
    const route=choice?choice.href.slice(1):['pro','portfolio','quiet'].includes(preview)?
      ['diligence/pro/shortlist',...(list?.ids||[]).slice(0,4).map(encodeURIComponent)].join('/'):'diligence/free'
    return {list,review,contract,draftIds,route,portfolio}
  }
  function returning(watch,{review,draftIds,route,contract,portfolio}){
    const {list,status,pending,upcoming,card}=watch
    const pause=status==='Paused'?'Alerts paused':status==='Alerts off'?status:''
    const title=list?.name||(review?'Supplier review':'Saved contract review')
    const resume=contract||portfolio?'':review?`#diligence/${review.pro?'pro':'free'}/monitor/resume`:draftIds?'#diligence/pro/decide/draft':''
    const count=list?list.ids.length:''
    const sampleId=review?.id
    const supplier=companies.get(sampleId)?.name||({'sample-a':'Supplier A','sample-b':'Supplier B'})[sampleId]
    return `<div class="front-return">
      <div class="hp-topline"><div>
        <h1>${esc(title)}</h1>
        <div class="hp-context">
          ${list?`<span>${count} ${count===1?'supplier':'suppliers'}${pause?' · '+pause:''}</span>`:''}
          ${demo?portfolio?'<span>Fictional terms and risks</span>':'':`<span>Through ${date(D.date)}</span>`} ${coverage}
        </div>
      </div>${window.pulseReviews.shortcuts(icon,watch,false,watchLink(watch),route==='diligence/free'?undefined:route,portfolio?pending:0,portfolio?.quiet)}</div>
      <nav class="arrival-follow" aria-label="Watchlist activity">
        ${!portfolio&&pending&&card?.href!=='#watchlists/alerts'?`<a href="#watchlists/alerts">${icon('bell',18)} ${pending} unread ${pending===1?'alert':'alerts'} ${icon('next',14)}</a>`:''}
        ${!portfolio&&upcoming.length?`<a href="#watchlists/renewals">${upcoming.length} ${upcoming.length===1?'renewal':'renewals'} in 90 days ${icon('next',14)}</a>`:''}
        ${resume?`<a data-front-resume href="${resume}">Resume supplier review${supplier?' · '+esc(supplier):''} ${icon('next',15)}</a>`:''}
      </nav>
    </div>`
  }
  function home(root,context) {
    const {list,review,draftIds,contract,portfolio}=context
    const watch=overlay.derive({kind:'watch',list,screen:'home',review:contract})
    const register=window.riskRegister()
    const riskReviews=register?[...register.due,...register.overdue]:window.residual.list().filter(window.riskView.due)
    const showRegister=register&&(portfolio||register.risks.length)
    if(portfolio)portfolio.quiet=!riskReviews.length && portfolio.caughtUp && !watch.pending && watch.card?.state!=='red' && watch.today===D.date
    const first=!watch.list&&!review&&!draftIds
    root.innerHTML=`<div class="hp-home arrival" data-front="${first?'first':'return'}">
      <section class="hp-intro">
        ${first?firstVisit(watch):returning(watch,context)}
        ${!showRegister&&riskReviews.length?`<a class="rk-alert" href="#watchlists">${overlay.label({state:'yellow',label:riskReviews.length===1?'Risk review due':riskReviews.length+' risk reviews due'})} ${esc(riskReviews[0].name)} · ${esc(riskReviews[0].title)} →</a>`:''}
        ${!portfolio&&watch.card&&(!riskReviews.length||watch.card.state!=='green')?overlay.render(watch.card):''}
        ${!portfolio&&showRegister&&watch.card?.state!=='red'?window.priorityView.focus(register,{esc,date}):''}
        ${!portfolio&&showRegister?window.registerView.home(register,{esc,date,icon}):''}
        <div id="hp-answer"></div>
        <button id="hp-reset-view">${icon('reset',16)}Reset view</button>
        <span id="hp-status" role="status" class="hp-sr"></span>
      </section>
      ${portfolio?`<section id="portfolio" aria-label="Supplier decisions and deadlines"></section>
        <details data-portfolio-activity><summary>Supplier activity ${icon('next',16)}</summary>`:''}
      <div id="arrival-body">
        ${contract?contractPanel(contract):''}
        <section class="arrival-list" aria-labelledby="hp-results-title">
          <div id="hp-event-head">
          <div id="hp-feed-scope" role="group" aria-label="Changes to display" hidden>
            <button data-feed="new">New for you</button><button data-feed="market">Full market</button>
          </div>
          <h2 id="hp-results-title"></h2><button id="hp-all" hidden>All days ${icon('close',14)}</button>
          <label class="hp-types">${icon('filter')}<span id="hp-type-label" aria-hidden="true"></span><select id="type" aria-label="Filter by event type"></select></label></div>
          <div id="events"></div>
          <button id="arrival-more" aria-controls="events"></button>
        </section>
        <div class="arrival-side">
          <section id="arrival-chart" aria-label="Daily changes">
            <div class="hp-line">
              <div class="hp-chart-title"><strong id="hp-chart-info"></strong></div>
              <div class="hp-chart-actions">
                <div id="hp-views" role="group" aria-label="Daily chart view"><button data-pulse-view="wave">Wave</button><button data-pulse-view="types">By type</button></div>
              </div>
            </div>
            <div id="hp-vis"><div id="signal"></div></div>
            <span id="hp-chart-hint"></span>
          </section>
          <div class="arrival-actions">
            ${contract?`<button type="button" data-front-wave aria-controls="arrival-chart" aria-expanded="false">Show activity chart</button>`:''}
            <a href="#market">Explore market activity ${icon('next',15)}</a></div>
        </div>
      </div>
      ${portfolio?'</details>':''}
    </div>`
    if(portfolio){
      window.portfolioHome.mount(byId('portfolio'),{list,portfolio,watch,esc,date,icon,overlay,categories,register})
      const activity=root.querySelector('[data-portfolio-activity]')
      activity.ontoggle=()=>{if(activity.open)update()}
    }
    wireExample(root)
    const wave=root.querySelector('[data-front-wave]')
    if(wave)wave.onclick=()=>{
      const open=wave.getAttribute('aria-expanded')==='true'
      wave.setAttribute('aria-expanded',String(!open))
      pulseView='wave'
      update()
    }
    byId('arrival-more').onclick=()=>{
      showAll=!showAll
      const articles=byId('events').querySelectorAll('article')
      const limit=matchMedia('(max-width:820px)').matches?3:5
      articles.forEach((el,i)=>el.hidden=!showAll&&i>=limit)
      byId('arrival-more').setAttribute('aria-expanded',String(showAll))
      byId('arrival-more').textContent=showAll?'Show fewer changes':'Show all '+articles.length+' changes'
      if(showAll) articles[limit]?.querySelector('a,button')?.focus({preventScroll:true})
      else byId('hp-event-head').scrollIntoView({block:'start'})
    }
    byId('type').onchange=e=>filterType(e.target.value)
    for(const button of root.querySelectorAll('[data-pulse-view]'))button.onclick=()=>{
      pulseView=button.dataset.pulseView
      update()
      if(pulseView==='types') byId('arrival-chart').scrollIntoView({block:'start'})
    }
    for(const btn of root.querySelectorAll('[data-feed]'))btn.onclick=()=>{
      showMarket=btn.dataset.feed==='market'
      submit('')
    }
    byId('hp-reset-view').onclick=()=>{
      wave?.setAttribute('aria-expanded','false')
      if(portfolio)root.querySelector('[data-portfolio-activity]').open=false
      showMarket=false
      pulseView='wave'
      submit('')
      root.focus({preventScroll:true})
      window.scrollTo({top:0,behavior:'instant'})
    }
    byId('hp-all').onclick=()=>chooseDay('')
    update()
  }

  // Questions are prompts for the reader, never sourced findings.
  const questions={
    ownership:[
      ['Who handles urgent support under our current contract?', 'Which licensing or pricing changes depend on the deal closing?'],
      ['Which products and renewal dates should we price under today’s terms?', 'Which proposed changes need written confirmation after closing?']
    ],
    results:['Which figures apply to the product we use, and which describe the company overall?', 'Which figures can we tie to the customer’s product? What evidence would confirm that?'],
    funding:['What support or delivery commitments are in writing for the next term?', 'Which commitments are documented independently of the funding announcement?'],
    leadership:['Who owns our support escalations and renewal today?', 'Who can confirm the current escalation path in writing?'],
    restructuring:['Has the supplier confirmed support staffing for our region?', 'Which named support contacts and response times can we confirm?'],
    debt:['Which service obligations are guaranteed through the renewal period?', 'Which service commitments can we document for the customer?'],
    guidance:['What has the supplier delivered so far, and what is still a forecast?', 'Which results are reported and which figures are management projections?']
  }
  let audience=0
  let openRows=[]
  const modes=['Renewal review','Customer meeting']
  const prompts=list=>[...new Set(list.flatMap(e=>questions[category(e)==='Guidance'?'guidance':e.group][audience]))]
  const ordered=e=>e.items.slice().sort((a,b)=>Number(b.source==='CrowdStrike announcement')-Number(a.source==='CrowdStrike announcement'))
  function meeting() {
    return `<section id="hp-meeting"><h3>Questions for the meeting</h3>
      <div class="hp-modes">${modes.map((m,i)=>`<button data-mode="${i}" aria-pressed="${i===audience}">${m}</button>`).join('')}</div>
      <ul>${prompts(openRows).map(q=>`<li>${q}</li>`).join('')}</ul></section>`
  }
  function panel(title,content) {
    const opener=document.activeElement
    drawer.className='hp-drawer'
    drawer.setAttribute('aria-labelledby','hp-title')
    drawer.innerHTML=`<div class="hp-cap"><strong id="hp-title">${esc(title)}</strong><button data-close aria-label="Close">${icon('close',21)}</button></div>${content}`
    if(!drawer.open) {
      drawer.onclose=()=>{if(opener?.isConnected) opener.focus({preventScroll:true})}
      drawer.showModal()
      drawer.scrollTop=0
    }
  }
  function sources(e,skip) {
    const groups=new Map()
    for(const i of ordered(e)) if(i!==skip) groups.set(i.url,[...(groups.get(i.url)||[]),i])
    return [...groups.values()].map(([i,...rest])=>`<div class="hp-source">
      <strong>${esc(i.source)} · ${date(i.date)}</strong>
      ${[i,...rest].map(s=>`<p>${esc(s.text)}</p>`).join('')}
      ${link(i.url,'View source',i.source)}</div>`).join('')
  }
  function detail(e) {
    openRows=[e]
    const terms=e.items.find(i=>i.source==='CrowdStrike announcement')
    panel(category(e)+' · '+date(e.date),`${terms?`<h2>CrowdStrike and Zscaler</h2>
      <p>${esc(terms.text)}</p>${link(terms.url,terms.source)}`:`<h2>${esc(e.title)}</h2>`}
      ${e.company==='xage'&&e.group==='funding'?'<p>Total funding to date <strong>$155M</strong></p>':''}
      <div class="hp-actions">${save(e)}<button data-brief>Open brief</button>${company(companies.get(e.company))}</div>
      ${meeting()}<h3>Public records</h3>${terms?`<p>${esc(e.title)}</p>`:''}${sources(e,terms)}`)
  }
  function showCoverage() {
    panel('Source coverage',`<h2>Last known coverage through ${date(D.date)}</h2>
      <p>A zero count means no matching events were found in the sources checked. Some sources could not be read.</p>
      ${D.coverage.map(g=>`<section class="hp-source"><h3>${esc(g.label)}</h3>
        <strong>${g.read} of ${g.registered} read</strong><p>${esc(g.scope)}</p>
        ${g.reasons.length?`<details><summary>Why ${g.registered-g.read} went unread</summary><ul>${g.reasons.map(r=>`<li>${r.count} · ${esc(r.text)}</li>`).join('')}</ul></details>`:''}</section>`).join('')}
      <h3>SEC revenue checks</h3><strong>${D.passed?`All ${D.checks} passed`:'Incomplete'}</strong>
      <p>Certified revenue figures are re-derived from SEC filings. These checks cover only those figures.</p>
      ${link('https://securitymarketpulse.com/method/','How it works')}`)
  }
  const limits=()=>`Snapshot through ${date(D.date)}. ${D.coverage.map(g=>g.label+' '+g.read+' of '+g.registered+' read').join('. ')}.`
  const facts=e=>[date(e.date)+' · '+e.title,...ordered(e).flatMap(i=>[
    ...(i.source==='CrowdStrike announcement'||i.text.includes('total funding')?[i.text]:[]),i.source+' · '+date(i.date)+' '+i.url
  ])]
  function briefText() {
    return ['Security Market Pulse','https://securitymarketpulse.com/',limits(),'',
      ...brief().flatMap(e=>[...new Set(facts(e)),'']),
      'Open questions for the '+modes[audience].toLowerCase(),...prompts(brief())].join('\n')
  }
  function showBrief() {
    openRows=brief()
    panel('Meeting brief',openRows.length?`<h2>${openRows.length} saved ${openRows.length===1?'change':'changes'}</h2>
      <p>${esc(limits())} Your selections last until you reload.</p>
      <div class="hp-actions"><button class="hp-primary" data-copy>Copy brief</button><a href="#agents">Open in agent view</a><button data-clear-all>Clear all</button></div>
      <p id="hp-copy-status" role="status"></p>
      ${meeting()}<h3>Selected facts</h3>
      ${openRows.map(e=>`<div class="hp-source"><strong>${date(e.date)} · ${esc(e.title)}</strong>
        ${ordered(e).filter(i=>i.source==='CrowdStrike announcement'||i.text.includes('total funding')).map(i=>`<p>${esc(i.text)}</p>`).join('')}
        <div class="hp-actions">${[...new Map(ordered(e).map(i=>[i.url,link(i.url,i.source)])).values()].join('')}
        <button data-remove="${e.id}">Remove</button></div></div>`).join('')}`:
      `<h2>Choose facts for a meeting</h2><p>Use Save beside a change to collect its source and date. Choose questions for a renewal review or customer meeting, then copy the brief. Your selections stay in this tab until you reload.</p><button data-view>Browse changes</button>`)
  }
  function updateSaved() {
    byId('hp-number').textContent=saved.size
    for(const btn of document.querySelectorAll('[data-save]')) {
      const e=D.feed.find(x=>x.id===btn.dataset.save)
      const active=saved.has(e.id)
      btn.setAttribute('aria-pressed',active)
      btn.setAttribute('aria-label',(active?'Remove from':'Add to')+' brief, '+e.title)
      btn.querySelector('span').textContent=active?'Saved':'Save'
    }
  }
  drawer.onclick=async e=>{
    if(e.target.closest('a[href^="#"],[data-close]')||e.target===drawer&&e.clientX<drawer.getBoundingClientRect().left) drawer.close()
    const b=e.target.closest('button')
    if(!b) return
    if(b.hasAttribute('data-view')) { drawer.close();location.hash='#home' }
    if(b.hasAttribute('data-clear-all')||b.dataset.remove) {
      if(b.dataset.remove) saved.delete(b.dataset.remove)
      else saved.clear()
      updateSaved()
      showBrief()
      drawer.querySelector('[data-close]').focus({preventScroll:true})
      if(location.hash==='#agents') agentPage()
    }
    if(b.dataset.mode) {
      audience=Number(b.dataset.mode)
      if(location.hash==='#agents') agentPage()
      byId('hp-meeting').outerHTML=meeting()
      drawer.querySelector(`[data-mode="${audience}"]`).focus({preventScroll:true})
      if(byId('hp-copy-status')) byId('hp-copy-status').textContent=''
    }
    if(b.hasAttribute('data-copy')) {
      const box=byId('hp-copy-status'), text=briefText()
      try { await navigator.clipboard.writeText(text);box.textContent='Brief copied with sources and open questions.' }
      catch { box.innerHTML=`Select and copy the brief below.<textarea readonly aria-label="Meeting brief text">${esc(text)}</textarea>`;box.firstElementChild.select() }
    }
  }
  const narrow=matchMedia('(max-width:630px)')
  function placeBrief() {
    const brief=document.querySelector('.hp-bar .hp-brief')
    if(narrow.matches) byId('hp-nav').append(brief)
    else byId('settings-opener').before(brief)
  }
  narrow.addEventListener('change',placeBrief)
  function menu(open) {
    byId('hp-nav').classList.toggle('open',open)
    byId('hp-menu').setAttribute('aria-expanded',open)
    if(open)byId('hp-nav').firstElementChild.focus()
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button')
    if(b?.id==='hp-menu') {menu(b.getAttribute('aria-expanded')!=='true');return}
    menu(false)
    const reviews=document.querySelector('.arrival-more[open]')
    if(reviews&&!reviews.contains(e.target))reviews.open=false
    if(!b) return
    if(b.id==='settings-opener') openSettings()
    if(b.hasAttribute('data-show-market'))byId('hp-feed-scope').querySelector('[data-feed=market]').click()
    if(b.hasAttribute('data-front-track')){
      pendingSettings={intent:'new'}
      location.hash='#watchlists'
    }
    if(b.dataset.track) {
      pendingCompany=b.dataset.track
      location.hash='#watchlists'
      return
    }
    if(b.hasAttribute('data-brief')) {
      if(b.closest('#hp-nav'))byId('hp-menu').focus()
      showBrief()
    }
    if(b.dataset.save) {
      const id=b.dataset.save
      if(saved.has(id)) saved.delete(id)
      else saved.add(id)
      updateSaved()
    }
    if(b.dataset.event) detail(D.feed.find(i=>i.id===b.dataset.event))
    if(b.hasAttribute('data-coverage')||b.dataset.ho==='coverage') showCoverage()
    if(b.dataset.query) submit(sample[b.dataset.query])
    if(b.hasAttribute('data-reset')) submit('')
    if(b.dataset.suggestion) {
      const c=companies.get(b.dataset.suggestion)
      submit(c.name,c)
    }
  })
  document.addEventListener('keydown',e=>{
    if(drawer.open||byId('hp-search').open||byId('hp-settings').open) return
    const tools=document.querySelector('.arrival-more[open]')
    if(e.key==='Escape'&&tools){tools.open=false;tools.querySelector('summary').focus()}
    if(e.key==='Escape'&&byId('hp-menu').getAttribute('aria-expanded')==='true'){menu(false);byId('hp-menu').focus()}
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,textarea,select,[contenteditable]')&&byId('ask')){
      e.preventDefault();byId('search-opener').click()
    }
  })
  let handoff = null
  window.marketHandoff = (events,label) => {
    handoff = {market:true,name:'Market selection',rows:events.slice(),detail:label}
    location.hash='#agents'
  }
  function watchHandoff(events,matches) {
    const name = matches ? 'Matching alerts' : 'Watchlist changes'
    const facts = new Map(matches?.map(({event,facts})=>[event.id,facts]))
    handoff = {name,rows:events.slice(),detail:name,facts}
    location.hash='#agents'
  }
  function agentPage() {
    const {events,label}=scope()
    window.agentEntry(byId('page'), {events,label,saved:brief(),purpose:modes[audience],questions:prompts(brief()),handoff})
  }
  // The directory has one filter for domain. Profiles keep the comparison
  // charts available and place the larger evidence lists behind disclosures.
  function directory(root) {
    const container=root.querySelector('.xp-dir')
    if(!container)return
    const input=container.querySelector('input')
    const list=container.querySelector('#xp-results')
    const more=document.createElement('button')
    more.className='directory-more'
    more.setAttribute('aria-controls','xp-results')
    list.after(more)
    function limit(count) {
      const rows=list.querySelectorAll('.xp-row')
      rows.forEach((row,i)=>row.hidden=i>=count)
      more.hidden=count>=rows.length
      more.textContent='Show '+Math.min(10,rows.length-count)+' more'
    }
    more.onclick=()=>{
      const shown=list.querySelectorAll('.xp-row:not([hidden])').length
      limit(shown+10)
      list.children[shown]?.focus({preventScroll:true})
    }
    input.addEventListener('input',()=>limit(10))
    limit(10)
  }
  function profile(root) {
    const dashboard=root.querySelector('.pf-dashboard')
    if(!dashboard)return
    const parts=[['financial','Financials'],['stock','Stock'],['hiring','Open jobs']]
      .filter(([id])=>dashboard.querySelector('.pf-'+id))
    if(parts.length>1) {
      const tabs=document.createElement('div')
      tabs.className='profile-modes'
      tabs.setAttribute('role','group')
      tabs.setAttribute('aria-label','Performance measure')
      tabs.innerHTML=parts.map(([id,label],i)=>`<button data-measure="${id}" aria-pressed="${i===0}">${label}</button>`).join('')
      dashboard.before(tabs)
      const choose=key=>{
        dashboard.dataset.measure=key
        for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.measure===key))
      }
      tabs.onclick=e=>{if(e.target.dataset.measure)choose(e.target.dataset.measure)}
      choose(parts[0][0])
    }
    const evidence=root.querySelector('.xp-details')
    const sections=['#xp-events','#xp-peers','#xp-filings'].map(id=>root.querySelector(id)).filter(Boolean)
    for(const section of sections) {
      const disclosure=document.createElement('details')
      disclosure.className='profile-evidence'
      const title=section.querySelector('h2')
      const n=section.querySelectorAll('.xp-event,.xp-peer').length
      disclosure.innerHTML=`<summary>${esc(title.textContent)}${n&&section.id!=='xp-peers'?' · '+n:''}</summary>`
      title.hidden=true
      disclosure.append(section)
      evidence.append(disclosure)
    }
    const foot=root.querySelector('.pf-company-foot')
    if(foot) {
      const tools=document.createElement('details')
      tools.className='profile-evidence profile-tools'
      tools.innerHTML='<summary>Market comparison and downloads</summary>'
      const note=foot.querySelector('span')
      if(note) {note.className='profile-note';foot.before(note)}
      tools.append(foot)
      evidence.append(tools)
    }
  }
  function render() {
    if(drawer.open) drawer.close()
    let route=location.hash.slice(1)||'home'
    if(route==='home'&&preview==='risks'){
      route='watchlists'
      history.replaceState(null,'','#watchlists')
    }
    if(route==='renewal') {
      route='home'
      question=sample[1]
      selection=match(question)
      audience=0
      selectedDay=''
    }
    if(route!=='agents') handoff = null
    const active=route==='since'?'home':/^(company|domain|compare|diligence)(\/|$)/.test(route)?'companies':route.split('/')[0]
    const onReview=/^diligence(\/|$)/.test(route)
    const context=reviewContext()
    const nav=[['home','Pulse'],['watchlists','Watchlists'],['companies','Companies'],['market','Market'],[context.route,'Due diligence']]
    app.innerHTML=`<header class="hp-bar"><div>
      <a class="hp-brand" href="#home">${mark}Security Market Pulse</a>
      <nav aria-label="Primary" id="hp-nav">${nav.map(([id,title])=>`<a href="#${id}" ${(onReview?context.route:active)===id?'aria-current="page"':''}>${title}</a>`).join('')}</nav>
      <button id="search-opener" aria-label="Search" aria-haspopup="dialog" aria-keyshortcuts="/" title="Search (/)">${icon('find',18)}<span>Search</span><kbd>/</kbd></button>
      <button class="hp-brief" data-brief aria-label="Meeting brief" title="Meeting brief">${icon('save',18)}<span>Meeting brief</span><b id="hp-number">${saved.size}</b></button>
      <button id="settings-opener" aria-label="Settings" aria-haspopup="dialog" title="Settings">${icon('settings',19)}</button>
      <a href="#agents" class="hp-agent" title="For agents" aria-label="For agents" ${active==='agents'?'aria-current="page"':''}>${icon('code',18)}<span>For agents</span></a>
      <button id="hp-menu" aria-label="Menu" aria-controls="hp-nav" aria-expanded="false">${icon('menu',20)}</button>
    </div></header>
    ${demo?`<aside class="sample-bar" aria-label="Sample visit"><div>
      ${preview==='risks'?`<strong class="pair-sandbox">Sample · ${date(window.residual.today('sample-a'))}</strong><small>Signed agreement · Replay resets changes.</small>`:
        preview==='contracts'?'<strong class="pair-sandbox">Sample contracts</strong><small>Reload to reset both drafts.</small>':`<strong>Sample <time datetime="${D.date}">${date(D.date,false)}<span>, ${D.date.slice(0,4)}</span></time></strong>
      ${previewLinks()}
      <small>Switching resets this preview.</small>`}
      <button id="sample-replay" aria-label="Replay sample" title="Replay sample">${icon('reset',17)}<span>Replay</span></button>
      <a href="${esc(location.pathname)}#home" id="sample-exit" aria-label="Exit sample" title="Exit sample"><span>Exit</span> ${icon('close',17)}</a>
    </div></aside>`:''}
    ${searchBox()}
    <dialog id="hp-settings" class="hp-drawer" aria-labelledby="settings-title"></dialog>
    <main id="page" tabindex="-1"></main>
    <footer class="hp-foot"><span>Prototype · Public data through ${date(D.date)}</span>${link('https://securitymarketpulse.com/method/','How it works')}</footer>`
    if(demo)byId('sample-replay').onclick=()=>{
      history.replaceState(null,'',preview==='contracts'?(location.hash.startsWith('#diligence/pro/redlines')?'#diligence/pro/redlines/sample-a':'#diligence/pro/decide/sample-a'):'#home')
      location.reload()
    }
    placeBrief()
    wireInput()
    const settings=pendingSettings
    pendingSettings=null
    if(route==='home') home(byId('page'),context)
    else if(route==='since') window.pulseReviews.mount(byId('page'),{row,date,esc,coverage})
    else if(onReview) window.diligencePage(byId('page'),{esc,date,icon,link,row,coverage,panel,drawer},route)
    else if(/^compare(\/|$)/.test(route)) {
      const ids=route.split('/').slice(1).filter(id=>companies.has(id))
      window.compareSuppliers(byId('page'),{esc,date,icon,link,row,coverage},ids.length?ids:undefined)
    }
    else if(route==='agents') agentPage()
    else if(active==='market') window.marketPage(byId('page'),route,{esc,date,icon,coverage,link,panel,drawer})
    else if(/^watchlists\/register(\/|$)/.test(route)) {
      window.registerView.mount(byId('page'),{panel,drawer,esc,date,icon},route.split('/')[2])
    }
    else if(route==='watchlists'||route==='watchlists/renewals'||route==='watchlists/alerts') {
      const addId = pendingCompany
      pendingCompany = null
      window.watchPage(byId('page'),{row,panel,drawer,esc,date,icon,coverage,watchHandoff},addId,settings?'settings':route.split('/')[1],settings?.intent,settings?.id)
    } else {
      window.explore(route)
      directory(byId('page'))
      if(route.startsWith('company/')) {
        companyWatchLink(route)
        let id=route.split('/')[1]
        try {id=decodeURIComponent(id)} catch {}
        const company=companies.get(id)
        if(company) {window.performanceView?.company(byId('page'),company);profile(byId('page'))}
      }
    }
    window.scrollTo({top:0,behavior:'instant'})
    if(!drawer.open)byId('page').focus({preventScroll:true})
    document.title=(byId('page').querySelector('h1')?.textContent||'Pulse')+' | Security Market Pulse'
  }
  window.addEventListener('hashchange',render)
  render()
})()
