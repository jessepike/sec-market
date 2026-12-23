/* A visit is one page load. Changing views never advances the saved comparison. */
;(() => {
  'use strict'
  const key='pulse-2030-visit-v1'
  const storage=()=>window.pulseSample?.storage||window.localStorage
  const current={at:new Date().toISOString(),through:D.date,ids:D.feed.map(e=>e.id)}
  let previous=null, saved=false
  try {
    const raw=storage().getItem(key)
    const baseline=raw && JSON.parse(raw)
    if(baseline && Number.isFinite(Date.parse(baseline.at)) && Number.isFinite(Date.parse(baseline.through))
        && Array.isArray(baseline.ids) && baseline.ids.every(id=>typeof id==='string')) previous=baseline
  } catch { /* Invalid or unavailable storage can't establish a previous visit. */ }
  try {
    storage().setItem(key,JSON.stringify(current))
    saved=true
  } catch { /* Keep date browsing available without browser storage. */ }
  const seen=new Set(previous?.ids)
  const scope=list=>list?window.pulseWatch.events(list):D.feed
  const changes=list=>previous?scope(list).filter(e=>!seen.has(e.id)):[]
  const start=days=>new Date(Date.parse(D.date)-(days-1)*86400000).toISOString().slice(0,10)
  const stamp=iso=>new Date(iso).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'})
  const paths={
    visit:'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20',
    calendar:'M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 2v4M16 2v4M3 10h18M9 15l2 2 4-4',
    chart:'M3 3v18h18M7 16v-4M12 16V6M17 16V9',
  }
  function shortcuts(icon,{list,due:notices,upcoming},firstAction,watchLink,route='diligence/free/shortlist',alerts=0,quiet=false) {
    const available=list&&Object.keys(list.renewals||{}).length
    const due=notices.length
    const entry=(route,symbol,label,caption)=>`<a href="#${route}"><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[symbol]}"/></svg><span>${label}</span>${caption?`<small>${caption}</small>`:''}${icon('next',15)}</a>`
    const n=changes(list).length
    const subject=list?'':' across the market'
    const period=window.pulseSample?.enabled&&previous?new Date(previous.at).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'}):'your last visit'
    const since=entry('since','visit',previous?
      `${n||'No'} new ${n===1?'record':'records'}${subject} since ${period}`:'Since my last visit')
    return `<nav class="rv-links" aria-label="Supplier reviews">
      ${firstAction||quiet?'':since}
      ${alerts?`<a class="port-alerts" href="#watchlists/alerts">${icon('bell',17)}${alerts} unread ${alerts===1?'alert':'alerts'}</a>`:''}
      <details class="arrival-more"><summary>Review tools ${icon('next',16)}</summary><div>
      ${firstAction?since:watchLink}
      ${entry('watchlists/renewals','calendar','Upcoming renewals',due?due+(due===1?' notice':' notices'):available?upcoming.length+' in 90 days':'')}
      ${entry('compare','chart','Compare suppliers','')}
      ${entry(route,'chart','Supplier due diligence','')}
      </div></details>
    </nav>`
  }
  function mount(root,{row,esc,date,coverage}) {
    const list=window.pulseWatch.active()
    let tracked=!!list, mode=previous?'new':'date'
    const previousLabel=window.pulseSample?.enabled&&previous?
      `Your sample visit was on ${date(previous.through)}. These records were added by ${date(D.date)}.`:previous?`Last visit on ${stamp(previous.at)}. Comparing records with the snapshot through ${date(previous.through)}.`:
      saved?'This is your first visit. On your next visit you’ll see which records were added. Explore recent changes by date below.':'No visit history is available. Explore recent changes by date below.'
    root.innerHTML=`<div class="hp-home rv-page">
      <a href="#home">← Pulse</a>
      <div class="hp-topline"><h1>Since my last visit</h1><div class="hp-context">Snapshot · ${date(D.date)}${coverage}</div></div>
      <p class="rv-status">${previousLabel} ${saved?'':'This browser could not save this visit.'}</p>
      <div class="rv-controls">
        <div class="rv-line">
          <div role="group" aria-label="Review period" class="rv-modes">
            ${previous?'<button data-rv="new">New this visit</button>':''}
            <button data-rv="7">Last 7 days</button><button data-rv="30">Last 30 days</button>
          </div>
          <label>From <input type="date" id="rv-date" min="${start(30)}" max="${D.date}" value="${start(7)}"></label>
        </div>
        ${list?`<label>Suppliers <select id="rv-scope"><option value="tracked">${esc(list.name)}</option><option value="all">Entire market</option></select></label>`:'<a href="#watchlists">Set up a watchlist →</a>'}
      </div>
      <div class="rv-summary" role="status"></div>
      <div id="rv-results"></div>
      <p class="rv-note">Only the latest 30 days of the snapshot are available. ${window.pulseSample?.enabled?'Replay or reload to restore the sample.':'Visit history stays in this browser.'}</p>
    </div>`
    const input=root.querySelector('#rv-date')
    function draw() {
      const active=tracked?list:null
      const events=mode==='new'?changes(active):scope(active).filter(e=>e.date>=input.value)
      const count=events.length, windowLabel=mode==='new'?'Added since your last visit':date(input.value,false)+' to '+date(D.date)
      const source=active?esc(active.name):'Entire market'
      root.querySelector('.rv-summary').innerHTML=`<h2>${count} ${mode==='new'?'new ':''}${count===1?'change':'changes'}</h2><span>${windowLabel} · ${source}</span>`
      for(const b of root.querySelectorAll('[data-rv]')) {
        b.setAttribute('aria-pressed',String(b.dataset.rv==='new'?mode==='new':mode==='date'&&start(+b.dataset.rv)===input.value))
      }
      input.value=mode==='date'?input.value:''
      const empty=mode==='new'?'No new records in this snapshot. Select a date to review earlier changes.':'No changes found for these suppliers and dates in the sources checked.'
      root.querySelector('#rv-results').innerHTML=events.map(row).join('')||`<p class="rv-none">${empty}</p>`
    }
    for(const b of root.querySelectorAll('[data-rv]'))b.onclick=()=>{
      mode=b.dataset.rv==='new'?'new':'date'
      if(mode==='date') input.value=start(+b.dataset.rv)
      draw()
    }
    input.onchange=()=>{
      if(!input.value||!input.validity.valid) {
        input.value=mode==='date'?start(7):''
      } else mode='date'
      draw()
    }
    const select=root.querySelector('#rv-scope')
    if(select)select.onchange=()=>{tracked=select.value==='tracked';draw()}
    draw()
  }
  window.pulseReviews={shortcuts,mount,changes,previousThrough:previous?.through,firstVisit:!previous}
})()
