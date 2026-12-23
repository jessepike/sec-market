// The same records back the directory, the company reading view and the monthly counts.
;(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, ch =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[ch])
  const fmt = (str, options) => new Date(str).toLocaleDateString('en-US', {timeZone:'UTC', ...options})
  const day = str => /^\d{4}-\d{2}-\d{2}$/.test(str)
    ? fmt(str, {month:'short', day:'numeric', year:'numeric'}) : escape(str)
  const monthName = str => fmt(str + '-01', {month:'long', year:'numeric'})
  const link = (url, label) => /^https?:\/\//i.test(url)
    ? `<a class="xp-out" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)} <span aria-hidden="true">↗</span></a>` : ''
  const names = new Map(D.companies.map(c => [c.id, c]))
  const domains = new Map(D.domains.map(d => [d.id, d]))
  const group = id => D.groups.find(g => g.id === id)?.label || ''
  const recordLink = c => `<a class="xp-name" href="#company/${encodeURIComponent(c.id)}">${escape(c.name)}</a>`
  const domainLink = id => `<a href="#domain/${encodeURIComponent(id)}">${escape(domains.get(id)?.name)}</a>`
  const sorted = [...D.companies].sort((a,b) => a.name.localeCompare(b.name))
  const members = id => sorted.filter(c => !id || c.domains.includes(id))
  const excerpts = unit => unit.group === 'funding' && unit.items.length > 1
    ? [{...unit.items[0], round:unit.items}] : unit.items
  const recorded = id => D.year.flatMap(unit => excerpts(unit).filter(i => i.company === id)
    .map(i => ({...i, group:unit.group}))).sort((a,b) => b.date.localeCompare(a.date))
  const period = str => escape(str).replace(/\d{4}-\d{2}-\d{2}/g, day)
  const wrap = html => `<div class="xp">${html}</div>`
  const allCompanies = '<a href="#companies">All companies</a>'
  const request = link('https://securitymarketpulse.com/', 'Request a company on the live site')

  function directory(root, domain) {
    const rows = members(domain?.id)
    const choice = (name,id='') => `<option value="${escape(id)}" ${domain?.id === id ? 'selected' : ''}>${escape(name)} (${members(id).length})</option>`
    const active = id => domain?.id === id ? 'aria-current="page"' : ''
    root.innerHTML = wrap(`
      <div class="xp-crumb">${domain ? allCompanies : '<a href="#home">Changes</a>'} <span>/</span> ${domain ? 'By domain' : 'Directory'}</div>
      <h1>${escape(domain?.name || 'Companies')}</h1>
      <p class="xp-sub">${domain ? escape(domain.scope) : `Browse ${rows.length} tracked records across ${D.domains.length} security domains.`}</p>
      <div class="xp-dir">
        <div>
          <div class="xp-tools">
            <input type="search" aria-label="Search this directory" placeholder="Search by name or ticker" autocomplete="off">
            <select aria-label="Browse by domain">${choice('All domains')}${D.domains.map(d=>choice(d.name,d.id)).join('')}</select>
          </div>
          <div class="xp-cap"><strong role="status"></strong><span>Latest on file</span></div>
          <div id="xp-results"></div>
          <p>${request}</p>
        </div>
        <aside aria-label="Browse by domain">
          <h2>Browse by domain</h2>
          <a href="#companies" ${active(undefined)}>All domains <span>${D.companies.length}</span></a>
          ${D.domains.map(d=>`<a href="#domain/${encodeURIComponent(d.id)}" ${active(d.id)}>${escape(d.name)} <span>${members(d.id).length}</span></a>`).join('')}
        </aside>
      </div>`)
    const input = root.querySelector('.xp-tools input')
    const list = root.querySelector('#xp-results')
    function update() {
      const query = input.value.trim().toLowerCase()
      const matches = rows.filter(c => [c.name,c.ticker,c.full,...(c.aliases||[])].join(' ').toLowerCase().includes(query))
      root.querySelector('.xp-cap strong').textContent = matches.length === 1 ? '1 record' : matches.length + ' records'
      list.innerHTML = matches.map(c => {
        const latest = recorded(c.id)[0]
        const metric = c.revenue ? `<b>${escape(c.revenue.growth)} revenue growth</b><small>Year over year · ${period(c.revenue.period)}</small>`
          : c.funding ? `<b>${escape(c.funding.amount)} funding</b><small>${day(c.funding.date)}</small>`
          : latest ? `<b>${escape(group(latest.group))}</b><small>${day(latest.date)}</small>` : '<small>No recent figure on file</small>'
        return `<a class="xp-row" href="#company/${encodeURIComponent(c.id)}">
          <span><strong>${escape(c.name)}</strong><small>${escape([c.kind,c.ticker].filter(Boolean).join(' · '))}</small></span>
          <span>${metric}</span><span aria-hidden="true">›</span></a>`
      }).join('') || `<p class="xp-empty">No matches ${domain ? 'in this domain. Try ' + allCompanies + '.' : 'in this directory. Try another company name or ticker.'}</p>`
    }
    input.oninput = update
    input.onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) list.querySelector('.xp-row')?.click()
    }
    root.querySelector('.xp-tools select').onchange = e => {
      location.hash = e.target.value ? 'domain/' + encodeURIComponent(e.target.value) : 'companies'
    }
    update()
  }

  function eventRow(item, showCompany = false) {
    const c = names.get(item.company)
    const text = escape(item.text)
    const split = text.length > 330 ? text.indexOf('. ',65) : -1
    const recent = D.feed.find(event => event.items.some(i =>
      i.date === item.date && i.company === item.company && i.url === item.url && i.text === item.text))
    const body = recent
      ? `<p>${escape(recent.title)}</p>
        ${link(item.url, 'Source · ' + item.source)}
        <details><summary>${item.round ? 'One funding round · ' + item.round.length + ' excerpts' : 'Supporting entry'}</summary>
          ${(item.round || [item]).map(i => `<p>${escape(i.text)} ${i.url !== item.url ? link(i.url,i.source) : ''}</p>`).join('')}
        </details>`
      : item.round
      ? `<p class="xp-round">One funding round · ${item.round.length} excerpts</p>` +
        item.round.map(i=>`<p>“${escape(i.text)}” ${link(i.url,i.source || 'Source')}</p>`).join('')
      : (split > 0 ? `<p>${text.slice(0,split+1)}</p><details><summary>Read more</summary><p>${text.slice(split+2)}</p></details>` : `<p>${text}</p>`) + link(item.url,item.source || 'Source')
    return `<article class="xp-event">
      <time datetime="${escape(item.date)}">${day(item.date)}</time>
      <div>${showCompany && c ? recordLink(c) : `<strong>${escape(group(item.group))}</strong>`}
      ${body}</div>
    </article>`
  }
  function summary(c) {
    const r = c.revenue
    if (!r) return c.funding ? `
      <div class="xp-stat"><span>Reported funding · ${day(c.funding.date)}</span>
      <b>${escape(c.funding.amount)}</b>${link(c.funding.url,'Funding source')}</div>` :
      '<p class="xp-empty">No separately reported revenue or funding figure on file for this record.</p>'
    const numeric = n => /^[-+−]?[\d.]+%$/.test(n) ? parseFloat(n.replace('−','-')) : NaN
    const change = Math.round((numeric(r.growth) - numeric(r.prior))*10)/10
    const delta = Number.isFinite(change)
      ? `<strong>${change > 0 ? '+' : ''}${change.toFixed(1)} percentage ${Math.abs(change) === 1 ? 'point' : 'points'}</strong><br>Prior quarter ${escape(r.prior)}` : ''
    return `<div class="xp-figures">
      <div class="xp-stat"><span>Revenue growth · year over year</span>
        <b>${escape(r.growth)}</b><div>${delta || period(r.period)}</div></div>
      <div class="xp-stat"><span>Revenue · ${period(r.period)}</span>
        <b>${escape(r.value)}</b>${link(r.url, c.certified ? 'SEC filing' : 'Reported figures')}</div>
    </div>
    <p class="xp-note">${c.certified ? 'Revenue and growth re-derived from SEC filings.' : 'Company-reported figures. Outside the certified SEC checks.'}</p>`
  }
  function company(root, c) {
    const events = recorded(c.id)
    const peerIds = c.domains.filter(id => domains.has(id))
    const peerList = id => members(id).map(other => {
      const r = other.revenue
      const f = other.funding
      const metric = r ? `${link(r.url,r.growth) || escape(r.growth)}<small>${period(r.period)}</small>`
        : f ? `${link(f.url,f.amount) || escape(f.amount)}<small>Funding · ${day(f.date)}</small>` : '<small>No figure on file</small>'
      return `<div class="xp-peer" ${c.id === other.id ? 'data-current' : ''}>
        ${c.id === other.id ? `<strong>${escape(c.name)}</strong>` : recordLink(other)}
        <div>${metric}</div>
      </div>`
    }).join('')
    const hasFilings = c.filings.length > 0
    root.innerHTML = wrap(`
      <div class="xp-crumb">${allCompanies} <span>/</span> ${escape([c.kind,c.ticker].filter(Boolean).join(' · '))}</div>
      <h1>${escape(c.name)}</h1>
      <p class="xp-sub">${peerIds.map(domainLink).join(' · ')}</p>
      <nav aria-label="Jump to section" class="xp-jump">
        ${peerIds.length ? '<button data-jump="xp-peers">Peers</button>' : ''}
        ${hasFilings ? '<button data-jump="xp-filings">Filings</button>' : ''}
        <button data-jump="xp-events">Events</button>
      </nav>
      ${summary(c)}
      <div class="xp-details">
        <section id="xp-events" tabindex="-1"><h2>Events</h2>
          <p class="xp-note">12 months through ${day(D.date)} · ${events.length} ${events.length === 1 ? 'entry' : 'entries'}</p>
          ${events.slice(0,5).map(i=>eventRow(i)).join('') || '<p class="xp-empty">No matching events found in the sources checked.</p>'}
          ${events.length > 5 ? `<details><summary>Show ${events.length - 5} older entries</summary>${events.slice(5).map(i=>eventRow(i)).join('')}</details>` : ''}
        </section>
        <div>
          ${peerIds.length ? `<section id="xp-peers" tabindex="-1">
            <h2>Peers</h2><p class="xp-note">Year-over-year revenue growth where reported. Other rows show funding when available.</p>
            <select aria-label="Compare peers by domain">${peerIds.map(id => `<option value="${escape(id)}">${escape(domains.get(id).name)}</option>`).join('')}</select>
            <div id="xp-compare">${peerList(peerIds[0])}</div>
          </section>` : ''}
          ${hasFilings ? `<section id="xp-filings" tabindex="-1">
            <h2>SEC filings</h2>
            ${c.filings.map(f => `<div class="xp-peer">${link(f.url,f.form)}<div>${day(f.date)}<small>Period ended ${day(f.period)}</small></div></div>`).join('')}
          </section>` : ''}
        </div>
      </div>`)
    const select = root.querySelector('#xp-peers select')
    if (select) select.onchange = () => { root.querySelector('#xp-compare').innerHTML = peerList(select.value) }
    for (const button of root.querySelectorAll('[data-jump]')) button.onclick = () => {
      const target = root.querySelector('#' + button.dataset.jump)
      target.focus({preventScroll:true})
      target.scrollIntoView({block:'start'})
    }
  }

  function market(root) {
    const start = new Date(Date.parse(D.date) - 365*86400000).toISOString().slice(0,10)
    const months = []
    for (const date = new Date(start.slice(0,7)+'-01'); date <= new Date(D.date); date.setUTCMonth(date.getUTCMonth()+1)) {
      months.push(date.toISOString().slice(0,7))
    }
    root.innerHTML = wrap(`
      <div class="xp-crumb"><a href="#home">Changes</a> <span>/</span> Market</div>
      <div class="xp-band"><h1>12 months of events</h1><a href="#companies">Browse by domain →</a></div>
      <p class="xp-sub">${day(start)} to ${day(D.date)} · ${D.year.length} events. The first and last months are partial.</p>
      <div class="xp-calendar">
        <div class="xp-dates">
          <button id="xp-older">‹ Older months</button>
          <button id="xp-newer">Newer months ›</button>
        </div>
        <div id="xp-grid"></div>
      </div>
      <p class="xp-note">Choose a count for sources. One transaction counts once, in the first month on file. A dot means no matching events in the sources checked.</p>
      <section id="xp-month" tabindex="-1"></section>`)
    const grid = root.querySelector('#xp-grid')
    const older = root.querySelector('#xp-older')
    const newer = root.querySelector('#xp-newer')
    const entries = root.querySelector('#xp-month')
    let end = months.length
    let current = months.at(-1)
    let type = ''
    const counts = (month,id) => D.year.filter(item => item.date.startsWith(month) && (!id || id === item.group))
    const ncols = () => Math.max(2,Math.min(months.length, Math.floor((grid.clientWidth - (grid.clientWidth < 530 ? 136 : 196))/47)))
    function render() {
      const n = ncols()
      end = Math.max(n, Math.min(end,months.length))
      const visible = months.slice(end-n,end)
      if (!visible.includes(current)) { current = visible.at(-1); type = '' }
      older.parentElement.hidden = n === months.length
      older.disabled = end === n
      newer.disabled = end === months.length
      const cell = (g,m) => {
        const count = counts(m,g.id).length
        if (!count) return '<td><span aria-label="No events">·</span></td>'
        const level = count > 6 ? 4 : count > 3 ? 3 : count > 1 ? 2 : 1
        return `<td><button aria-label="${escape(g.label)}, ${monthName(m)}, ${count} ${count===1?'event':'events'}"
          aria-pressed="${type === g.id && current === m}" aria-controls="xp-month"
          data-level="${level}" data-month="${m}" data-type="${escape(g.id)}">${count}</button></td>`
      }
      const groups = [...D.groups,{id:'',label:'All events'}]
      grid.innerHTML = `<table aria-label="Events by month">
        <thead><tr><th scope="col">Event type</th>${visible.map(m=>`<th scope="col">${fmt(m+'-01',{month:'short'})}<br>${m.slice(0,4)}</th>`).join('')}</tr></thead>
        <tbody>${groups.map(g => `<tr><th scope="row">${escape(g.label)}</th>${visible.map(m=>cell(g,m)).join('')}</tr>`).join('')}</tbody></table>`
      const selected = counts(current,type)
      entries.innerHTML = `<h2 aria-live="polite">${escape(group(type) || 'All events')} · ${monthName(current)} (${selected.length})</h2>
        ${selected.sort((a,b)=>b.date.localeCompare(a.date)).map(event =>
          `<div class="xp-unit">${excerpts(event).map(item=>eventRow(item,true)).join('')}</div>`).join('') || '<p class="xp-empty">No matching events found in the sources checked.</p>'}`
    }
    older.onclick = () => { end -= ncols(); render(); if (older.disabled) newer.focus() }
    newer.onclick = () => { end += ncols(); render(); if (newer.disabled) older.focus() }
    grid.onclick = e => {
      const cell = e.target.closest('button')
      if (!cell) return
      current = cell.dataset.month
      type = cell.dataset.type
      render()
      grid.querySelector('button[aria-pressed=true]')?.focus({preventScroll:true})
      if (entries.getBoundingClientRect().top > innerHeight - 175) {
        entries.scrollIntoView({block:'start'})
      }
    }
    render()
    let size = ncols()
    const resize = () => {
      if (!grid.isConnected) { window.removeEventListener('resize',resize); return }
      if (size !== ncols()) { size = ncols(); end = months.length; render() }
    }
    window.addEventListener('resize',resize)
    window.addEventListener('hashchange',() => window.removeEventListener('resize',resize),{once:true})
  }

  window.explore = route => {
    const [page,raw] = route.split('/')
    const root = document.getElementById('page')
    let id = raw
    try { id = decodeURIComponent(raw) } catch { id = '' }
    if (page === 'market') market(root)
    else if (page === 'company' && names.has(id)) company(root,names.get(id))
    else directory(root,domains.get(id))
  }
})();
