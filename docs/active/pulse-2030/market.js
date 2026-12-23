// Three views of the same grouped annual records. No totals use excerpt counts.
;(() => {
  'use strict'
  const companies = new Map(D.companies.map(c => [c.id,c]))
  const colors = ['#225cdb','#8965d3','#12a4b7','#d99124','#b35b88','#647fa2']
  const short = {ownership:'M&A',funding:'Funding',results:'Results & guidance',restructuring:'Restructuring',debt:'Debt & credit',leadership:'Leadership'}
  const names = {secops:'Security operations',exposure:'Vulnerability & exposure', 'solution-providers':'Solution providers'}
  let savedOnly = false
  const parties = event => window.marketFiles.companyIds(event)
  const monthLabel = (m,long=false) => new Date(m+'-01T00:00:00Z').toLocaleDateString('en-US',{month:long?'long':'short',year:long?'numeric':undefined,timeZone:'UTC'})
  const months = []
  let cursor = D.year.map(e=>e.date.slice(0,7)).sort()[0]
  while(cursor<=D.date.slice(0,7)) {
    months.push(cursor)
    const next = new Date(cursor+'-01T00:00:00Z'); next.setUTCMonth(next.getUTCMonth()+1);cursor=next.toISOString().slice(0,7)
  }
  // Balanced binary area partition. The event count determines every tile's area.
  function mosaic(items,x=0,y=0,w=100,h=100) {
    if(items.length===1)return [{...items[0],x,y,w,h}]
    const total=items.reduce((sum,d)=>sum+d.n,0)
    let split=1, sum=items[0].n
    while(split<items.length-1 && Math.abs(sum+items[split].n-total/2)<Math.abs(sum-total/2)){sum+=items[split].n;split++}
    const ratio=sum/total
    return w*2.5>h ? [...mosaic(items.slice(0,split),x,y,w*ratio,h),...mosaic(items.slice(split),x+w*ratio,y,w*(1-ratio),h)] : [...mosaic(items.slice(0,split),x,y,w,h*ratio),...mosaic(items.slice(split),x,y+h*ratio,w,h*(1-ratio))]
  }
  window.marketPage = (root,route,helpers) => {
    const {esc,date,coverage,link,panel}=helpers
    const view=route.split('/')[1]||'timeline'
    const watch=window.pulseWatch?.active()
    if(!watch)savedOnly=false
    const events=D.year.filter(e=>!savedOnly||parties(e).some(id=>watch.ids.includes(id)))
    const nav=`<nav class="mk-nav" aria-label="Market views">${[['timeline','Timeline'],['performance','Performance'],['domains','Domains'],['suppliers','Suppliers'],['calendar','Calendar']].map(([id,label])=>`<a href="#market/${id}" ${view===id?'aria-current="page"':''}>${label}</a>`).join('')}</nav>`
    const header=`<header class="mk-head"><div class="mk-title"><h1>Security market activity</h1>${coverage}</div>${nav}</header>`
    if(view==='performance') {
      root.innerHTML=`<div class="mk">${header}<section id="mk-performance"></section></div>`
      window.performanceView.mount(root.querySelector('#mk-performance'),undefined,{mode:route.split('/')[2]})
      return
    }
    if(view==='calendar') {
      window.explore('market')
      root.insertAdjacentHTML('afterbegin',`<div class="mk mk-calendar">${header}</div>`)
      return
    }
    const companyIds = new Set(events.flatMap(parties))
    root.innerHTML=`<div class="mk">${header}<div class="mk-context"><span><strong>${events.length}</strong> grouped events <span class="mk-divider">/</span> <strong>${companyIds.size}</strong> suppliers with events <span class="mk-divider">/</span> ${esc(monthLabel(months[0],true))} to ${esc(date(D.date))}</span>${watch?`<label class="mk-watch"><input type="checkbox" id="mk-watch" ${savedOnly?'checked':''}> My watchlist <span>${esc(watch.name)}</span></label>`:''}</div><section id="mk-view"></section><p class="mk-note">Snapshot through ${esc(date(D.date))}. Coverage is partial. Counts describe the sources checked, not all market activity. First and last months are partial. Each grouped event counts once per month and supplier. An event can appear in multiple domains.</p></div>`
    root.querySelector('#mk-watch')?.addEventListener('change',e=>{savedOnly=e.target.checked;window.marketPage(root,route,helpers)})
    const host=root.querySelector('#mk-view')
    let currentEvents=events,currentLabel=savedOnly?'Selected suppliers':'All market events'
    const handoff=document.createElement('button')
    handoff.className='mk-handoff'
    const updateHandoff=()=>{handoff.textContent=`Open ${currentEvents.length} events in agent view ↗`;handoff.setAttribute('aria-label',`${currentLabel}: open ${currentEvents.length} events in agent view`)}
    updateHandoff()
    handoff.onclick=()=>window.marketHandoff(currentEvents,currentLabel)
    root.querySelector('.mk-context').append(handoff)
    const eventTitle=e=>parties(e).map(id=>companies.get(id)?.name||id).join(' + ')
    const showEvent=e=>panel(short[e.group]+' · '+date(e.date),`<div class="mk-evidence"><h2>${esc(eventTitle(e))}</h2><p class="mk-note">${esc(date(e.date))} · ${esc(D.groups.find(g=>g.id===e.group)?.label||e.group)}</p>${e.items.map(i=>`<article><p>${esc(i.text)}</p>${link(i.url,i.source||'View source')}</article>`).join('')}<div class="mk-company-links">${parties(e).map(id=>`<a href="#company/${encodeURIComponent(id)}">${esc(companies.get(id)?.name||id)} →</a>`).join('')}</div></div>`)
    function records(target,list,title,description='') {
      let limit=8
      function draw() {
        target.innerHTML=`<div class="mk-record-head"><div><h2>${esc(title)}</h2>${description?`<p>${esc(description)}</p>`:''}</div><span>${list.length} events</span></div><div class="mk-records">${list.slice(0,limit).map((e,i)=>`<button class="mk-record" data-market-event="${i}"><time>${esc(date(e.date,false))}</time><span class="mk-event-dot" style="--event:${colors[D.groups.findIndex(g=>g.id===e.group)]}"></span><span><strong>${esc(eventTitle(e))}</strong><small>${esc(e.items[0]?.text||'View event')}</small></span><span class="mk-type">${esc(short[e.group])}</span><span aria-hidden="true">↗</span></button>`).join('')||'<p class="mk-empty">No matching events in this snapshot.</p>'}</div>${limit<list.length?`<button class="mk-more">Show more events (${list.length-limit} remaining)</button>`:''}`
        const agentButton=document.createElement('button')
        agentButton.className='mk-handoff'
        agentButton.textContent=`Open ${list.length} events in agent view ↗`
        agentButton.onclick=()=>window.marketHandoff(list,title)
        target.append(agentButton)
        target.querySelectorAll('[data-market-event]').forEach(b=>b.onclick=()=>showEvent(list[Number(b.dataset.marketEvent)]))
        target.querySelector('.mk-more')?.addEventListener('click',()=>{limit+=12;draw()})
      }
      draw()
    }
    const ordered = list=>list.slice().sort((a,b)=>b.date.localeCompare(a.date))
    if(view==='domains') {
      const data=D.domains.map((d,i)=>({...d,i,events:events.filter(e=>window.marketFiles.domainIds(e).includes(d.id))})).map(d=>({...d,n:d.events.length}))
      const large=data.filter(d=>d.n>=12).sort((a,b)=>b.n-a.n)
      const small=data.filter(d=>d.n<12)
      const palette=['#1569d5','#5750be','#1b94ab','#4a78d3','#7462c6','#287eb9','#478b9e','#5272b1','#7055a3']
      host.innerHTML=`<div class="mk-section-title"><div><h2>Events by security domain</h2><p><span class="mk-desktop-copy">Tile area shows event count. </span>Select a domain to read the evidence.</p></div><span class="mk-unit">${D.domains.length} domains</span></div><div class="mk-map" aria-label="Recorded events by security domain">${large.length?mosaic(large).map((d,i)=>`<button class="mk-tile " data-domain="${esc(d.id)}" style="--x:${d.x}%;--y:${d.y}%;--w:${d.w}%;--h:${d.h}%;--tile:${palette[i%palette.length]}" aria-pressed="false"><span class="mk-tile-name">${esc(names[d.id]||d.name)}</span><span class="mk-tile-value">${d.n}<small>events</small></span><span class="mk-tile-arrow" aria-hidden="true">↗</span></button>`).join(''):'<p class="mk-empty">No domains with 12 or more events in this selection.</p>'}</div><div class="mk-small-domains">${small.map(d=>`<button class="mk-domain-bar" data-domain="${esc(d.id)}" aria-pressed="false"><span>${esc(names[d.id]||d.name)}</span><span class="mk-mini-track"><i style="width:${d.n/12*100}%"></i></span><strong>${d.n}</strong></button>`).join('')}</div><div id="mk-domain-detail" class="mk-detail"><div class="mk-invitation"><span aria-hidden="true">↖</span><p>Choose a domain to see its dated events and sources.</p></div></div>`
      if(!large.length)host.querySelector('.mk-map').remove()
      host.querySelectorAll('.mk-tile').forEach(tile=>{tile.style.setProperty('--bar-share',data.find(d=>d.id===tile.dataset.domain).n/Math.max(1,...data.map(d=>d.n))*100+'%')})
      host.querySelectorAll('[data-domain]').forEach(button=>button.onclick=()=>{
        if(button.getAttribute('aria-pressed')==='true') {
          button.setAttribute('aria-pressed','false')
          host.querySelector('.mk-map')?.classList.remove('mk-selected')
          currentEvents=events;currentLabel=savedOnly?'Selected suppliers':'All market events';updateHandoff()
          host.querySelector('#mk-domain-detail').innerHTML='<div class="mk-invitation"><p>Choose a domain to see its dated events and sources.</p></div>'
          return
        }
        const selected=data.find(d=>d.id===button.dataset.domain)
        currentEvents=selected.events;currentLabel=selected.name;updateHandoff()
        host.querySelectorAll('[data-domain]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
        host.querySelector('.mk-map')?.classList.add('mk-selected')
        records(host.querySelector('#mk-domain-detail'),ordered(selected.events),selected.name,selected.scope)
        const detail=host.querySelector('#mk-domain-detail')
        const heading=detail.querySelector('h2');heading.tabIndex=-1
        if(detail.getBoundingClientRect().top>innerHeight-220)detail.scrollIntoView({block:'start',behavior:'instant'})
        heading.focus({preventScroll:true})
      })
    } else if(view==='timeline') {
      const counts=months.map(m=>({m,list:events.filter(e=>e.date.startsWith(m))}))
      const peak=Math.max(1,...counts.map(c=>c.list.length))
      const ceil=Math.ceil(peak/10)*10
      let selectedMonth=months.at(-1)
      host.innerHTML=`<div class="mk-section-title"><div><h2>Monthly market activity</h2><p>Recorded events over the past year. Choose a month to read its sources.</p></div><div class="mk-segments" aria-label="Timeline presentation"><button data-chart-mode="trend" aria-pressed="true">Trend</button><button data-chart-mode="types" aria-pressed="false">By event type</button></div></div><div id="mk-trend"></div><div id="mk-types" hidden><div class="mk-legend">${D.groups.map((g,i)=>`<span><i style="background:${colors[i]}"></i>${esc(short[g.id])}</span>`).join('')}</div><div class="mk-chart-scroll"><div class="mk-chart"><div class="mk-axis" aria-hidden="true">${[ceil,ceil/2,0].map(n=>`<span>${n}</span>`).join('')}</div><div class="mk-columns">${counts.map(({m,list})=>`<button class="mk-column" data-month="${m}" aria-pressed="false" aria-label="${esc(monthLabel(m,true))}, ${list.length} events"><span class="mk-stack" style="height:${list.length/ceil*100}%"><b>${list.length}</b>${D.groups.map((g,i)=>{const n=list.filter(e=>e.group===g.id).length;return n?`<i style="height:${n/list.length*100}%;background:${colors[i]}" title="${esc(g.label)}: ${n}"></i>`:''}).join('')}</span><span class="mk-month">${monthLabel(m)}${m===months[0]||m===months.at(-1)?'<sup>*</sup>':''}</span></button>`).join('')}</div></div></div></div><p class="mk-chart-caption">Dashed ends and hollow points mark partial months: Dec 22–31, ${months[0].slice(0,4)} and Dec 1–22, ${months.at(-1).slice(0,4)}. Counts reflect events in the sources checked, not financial value or all market activity.</p><div id="mk-month-detail" class="mk-detail"></div>`
      const positions=counts.map((c,i)=>({x:i/(counts.length-1)*1000,y:240-c.list.length/ceil*240}))
      const line=points=>points.map((p,i)=>(i?'L':'M')+p.x+','+p.y).join(' ')
      host.querySelector('#mk-trend').innerHTML=`<div class="mk-trend-top"><div><strong id="mk-trend-readout" aria-live="polite"></strong></div><label>Month <select id="mk-trend-month">${months.map(m=>`<option value="${m}">${esc(monthLabel(m,true))}</option>`).join('')}</select></label></div><div class="mk-trend-chart"><div class="mk-trend-axis" aria-hidden="true">${Array.from({length:ceil/10+1},(_,i)=>ceil-i*10).map(n=>`<span>${n}</span>`).join('')}</div><div class="mk-trend-plot" style="--trend-grid-step:${100/(ceil/10)}%"><svg class="mk-trend-svg" viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mk-line-color"><stop stop-color="#1675d8"/><stop offset="1" stop-color="#7954ce"/></linearGradient><linearGradient id="mk-line-area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#8ea3ef" stop-opacity=".26"/><stop offset="1" stop-color="#b8ccf5" stop-opacity=".03"/></linearGradient></defs><path d="${line(positions)} L1000,240 L0,240 Z" fill="url(#mk-line-area)"/><path d="${line(positions.slice(1,-1))}" class="mk-trend-path"/><path d="${line(positions.slice(0,2))} ${line(positions.slice(-2))}" class="mk-trend-path mk-partial-path"/></svg><div class="mk-trend-guide"></div>${counts.map(({m,list},i)=>`<button class="mk-trend-point ${i===0||i===counts.length-1?'mk-partial-point':''}" data-month="${m}" style="left:${positions[i].x/10}%;top:${positions[i].y/2.4}%" aria-label="${esc(monthLabel(m,true))}: ${list.length} recorded events${i===0||i===counts.length-1?', partial month':''}" aria-pressed="false"><span></span></button>`).join('')}<div class="mk-trend-months" aria-hidden="true">${months.map((m,i)=>`<span style="left:${positions[i].x/10}%" class="${i%3===0?'mk-major-month':''}">${monthLabel(m)}${i===0||i===counts.length-1?'*':''}</span>`).join('')}</div></div></div><div class="mk-trend-range"><span>Dec ${months[0].slice(0,4)}</span><span>Dec ${months.at(-1).slice(0,4)}</span></div>`
      const select=m=>{
        selectedMonth=m
        const row=counts.find(c=>c.m===m)
        currentEvents=row.list;currentLabel=monthLabel(m,true);updateHandoff()
        host.querySelectorAll('[data-month]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.month===m)))
        host.querySelector('#mk-trend-readout').textContent=`${row.list.length} events · ${monthLabel(m,true)}${m===months[0]||m===months.at(-1)?' (partial)':''}`
        host.querySelector('#mk-trend-month').value=m
        host.querySelector('.mk-trend-guide').style.left=positions[months.indexOf(m)].x/10+'%'
        const plot=host.querySelector('.mk-trend-chart')
        if(plot.scrollWidth>plot.clientWidth) {
          const point=plot.querySelector('[aria-pressed=true]').getBoundingClientRect()
          plot.scrollLeft+=point.left-plot.getBoundingClientRect().left+(point.width-plot.clientWidth)/2
        }
        records(host.querySelector('#mk-month-detail'),ordered(row.list),monthLabel(m,true))
      }
      host.querySelector('#mk-trend-month').onchange=e=>select(e.target.value)
      host.querySelectorAll('[data-chart-mode]').forEach(b=>b.onclick=()=>{
        const trend=b.dataset.chartMode==='trend'
        host.querySelector('#mk-trend').hidden=!trend
        host.querySelector('#mk-types').hidden=trend
        host.querySelectorAll('[data-chart-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button===b)))
        select(selectedMonth)
        const scroll=host.querySelector('.mk-chart-scroll');scroll.scrollLeft=scroll.scrollWidth
      })
      host.querySelectorAll('[data-month]').forEach(b=>b.onclick=()=>select(b.dataset.month))
      select(months.at(-1))
      const chartScroll=host.querySelector('.mk-chart-scroll')
      chartScroll.scrollLeft=chartScroll.scrollWidth
    } else {
      let query='',onlyActivity=true
      host.innerHTML=`<div class="mk-section-title"><div><h2>Who appears in the records</h2><p>Compare the timing and types of events for each supplier.</p></div></div><div class="mk-table-tools"><label class="mk-search"><span>Find a supplier</span><input id="mk-search" type="search" placeholder="Company name" autocomplete="off"></label><label><input id="mk-activity" type="checkbox" checked> With recorded events only</label></div><div id="mk-suppliers"></div><div id="mk-supplier-detail" class="mk-detail"></div>`
      const data=D.companies.filter(c=>!savedOnly||watch.ids.includes(c.id)).map(c=>({...c,list:events.filter(e=>parties(e).includes(c.id))})).sort((a,b)=>a.name.localeCompare(b.name))
      function table() {
        const rows=data.filter(c=>(!onlyActivity||c.list.length)&&c.name.toLowerCase().includes(query.toLowerCase()))
        const visibleIds=new Set(rows.map(c=>c.id))
        currentEvents=events.filter(e=>parties(e).some(id=>visibleIds.has(id)))
        currentLabel=query||savedOnly?'Selected suppliers':'All suppliers'
        updateHandoff()
        host.querySelector('#mk-suppliers').innerHTML=`<p class="mk-table-count">${rows.length} suppliers · Alphabetical · ${months[0].slice(0,4)}–${months.at(-1).slice(0,4)}</p><div class="mk-table-scroll"><table class="mk-table"><thead><tr><th scope="col">Supplier</th><th scope="col" class="mk-monthly">Monthly activity <span>${months.map(m=>`<i>${monthLabel(m).slice(0,1)}</i>`).join('')}</span></th><th scope="col">Events</th><th scope="col">Event types</th><th scope="col"><span class="hp-sr">Read evidence</span></th></tr></thead><tbody>${rows.map(c=>`<tr><th scope="row"><a href="#company/${encodeURIComponent(c.id)}">${esc(c.name)}</a></th><td class="mk-monthly"><span class="mk-spark" aria-label="${esc(months.map(m=>`${monthLabel(m,true)}: ${c.list.filter(e=>e.date.startsWith(m)).length}`).join(', '))}">${months.map(m=>{const n=c.list.filter(e=>e.date.startsWith(m)).length;return `<i style="--dot:${Math.min(1,n/6)}" title="${esc(monthLabel(m,true))}: ${n}"></i>`}).join('')}</span></td><td class="mk-numeric">${c.list.length}</td><td><span class="mk-company-types">${D.groups.filter(g=>c.list.some(e=>e.group===g.id)).map(g=>`<span>${esc(short[g.id])}</span>`).join('')||'None recorded'}</span></td><td><button data-supplier="${esc(c.id)}" aria-label="Read ${esc(c.name)} events" ${c.list.length?'':'disabled'}>Read <span aria-hidden="true">↗</span></button></td></tr>`).join('')}</tbody></table></div>${rows.length?'':'<p class="mk-empty">No suppliers match these filters.</p>'}`
        host.querySelectorAll('[data-supplier]').forEach(b=>b.onclick=()=>{
          const c=data.find(c=>c.id===b.dataset.supplier)
          panel(c.name+' · '+c.list.length+' events','<div id="mk-supplier-panel" class="mk-evidence"></div>')
          records(helpers.drawer.querySelector('#mk-supplier-panel'),ordered(c.list),c.name)
        })
      }
      host.querySelector('#mk-search').oninput=e=>{query=e.target.value;table()}
      host.querySelector('#mk-activity').onchange=e=>{onlyActivity=e.target.checked;table()}
      table()
    }
  }
})()
