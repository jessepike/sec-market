/* Local sourced performance views. Unavailable observations remain unavailable. */
;(() => {
  'use strict'
  const E = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const money = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:1}).format(n)
  const pct = n => Number.isFinite(n) ? `${n>0?'+':''}${n.toFixed(1)}%` : 'Unavailable'
  const num = v => {const n=parseFloat(String(v??'').replace(/[, $−]/g,c=>c==='−'?'-':''));return Number.isFinite(n)?n:null}
  const amount = v => {const n=num(v);return n===null?null:n*(/billion|\bb\b/i.test(v)?1e9:/million|\bm\b/i.test(v)?1e6:1)}
  const perf = c => D.performance?.companies?.[c.id] || {}
  const fundingValue = c => Number.isFinite(perf(c).fundingMillions) ? perf(c).fundingMillions*1e6 : null
  const date = d => {if(!d)return 'Date unavailable';const monthOnly=/^\d{4}-\d{2}$/.test(d),yearOnly=/^\d{4}$/.test(d),full=d+(yearOnly?'-01-01':monthOnly?'-01':'');const parsed=new Date(full+'T00:00:00Z');return Number.isNaN(parsed.valueOf())?String(d):parsed.toLocaleDateString('en-US',{month:yearOnly?undefined:'short',day:monthOnly||yearOnly?undefined:'numeric',year:'numeric',timeZone:'UTC'})}
  const source = (url,label,d) => `<span class="pf-source">${/^https?:\/\//.test(url||'')?`<a href="${E(url)}" target="_blank" rel="noopener noreferrer">${E(label)} ↗</a>`:E(label)}${d?` · ${E(date(d))}`:''}</span>`
  const segments = (items,current,attr) => `<div class="pf-segments">${items.map(([id,label])=>`<button ${attr}="${id}" aria-pressed="${current===id}">${label}</button>`).join('')}</div>`
  const careers = h => h.url.replace('https://boards-api.greenhouse.io/v1/boards/','https://boards.greenhouse.io/').replace(/\/jobs$/, '').replace('https://api.ashbyhq.com/posting-api/job-board/','https://jobs.ashbyhq.com/')
  const stockPoints = (s,period) => {const start=Date.parse(s.date)-Number(period)*86400000,list=s.series||[],base=list.filter(p=>Date.parse(p.date)<=start).at(-1);return [...(base?[base]:[]),...list.filter(p=>Date.parse(p.date)>start)]}
  function spark(points,label,kind='line') {
    const p=points.filter(p=>Number.isFinite(p.value))
    if(!p.length)return '<p class="pf-unavailable">No dated series on file.</p>'
    const max=Math.max(1,...p.map(p=>p.value)),min=kind==='bars'?0:Math.min(...p.map(p=>p.value)),span=max-min||max*.1||1
    const x=i=>24+i/Math.max(1,p.length-1)*552,y=v=>118-(v-min)/span*96
    const path=p.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+','+y(p.value).toFixed(1)).join(' ')
    const values=p.map(o=>o.value),range=kind==='bars'&&/revenue/i.test(label)?`${money(p[0].value)} first quarter → ${money(p.at(-1).value)} latest quarter`:kind==='bars'?`Peak: ${Math.max(...values)} open jobs in one posting week`:`Closing-price range: ${Math.min(...values).toLocaleString('en-US',{maximumFractionDigits:2})}–${Math.max(...values).toLocaleString('en-US',{maximumFractionDigits:2})}`
    return `<svg class="pf-chart" viewBox="0 0 600 155" role="img" aria-label="${E(label)}"><title>${E(label)}. ${E(p.map(o=>`${o.date}: ${o.value}`).join('; '))}</title>${[22,70,118].map(y=>`<line x1="24" x2="576" y1="${y}" y2="${y}" stroke="#dce6f0" stroke-dasharray="3 5"/>`).join('')}${kind==='bars'?p.map((o,i)=>`<rect x="${24+i*(552/p.length)}" y="${y(o.value)}" width="${Math.max(3,552/p.length-8)}" height="${118-y(o.value)}" rx="3" fill="currentColor"><title>${E(o.date)}: ${o.value}</title></rect>`).join(''):`<path d="${path} L576,118 L24,118Z" fill="currentColor" opacity=".08"/><path d="${path}" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(p.length-1)}" cy="${y(p.at(-1).value)}" r="4" fill="currentColor"/>`}<text x="24" y="146">${E(p[0].date)}</text><text x="576" y="146" text-anchor="end">${E(p.at(-1).date)}</text></svg><span class="pf-chart-range">${E(range)}</span>`
  }
  function growth(c,sharedScale) {
    if(!c.revenue)return ''
    const r=c.revenue,a=num(r.prior),b=num(r.growth),max=sharedScale||Math.max(1,Math.abs(a||0),Math.abs(b||0))
    return `<div class="pf-growth pf-signed">${[[/year ended/i.test(r.period)?'Prior period':'Prior quarter',a],[/year ended/i.test(r.period)?'Latest year':'Latest quarter',b]].map(([label,v])=>`<div><span>${label}</span><i><em></em><b style="left:${v<0?50-Math.abs(v)/max*50:50}%;width:${v===null?0:Math.abs(v)/max*50}%" class="${v<0?'pf-down':''}"></b></i><strong>${pct(v)}</strong></div>`).join('')}</div>`
  }
  function fundingPeers(c) {
    const peers=D.companies.filter(o=>o.funding&&o.domains.some(d=>c.domains.includes(d))).map(o=>({c:o,n:fundingValue(o)})).filter(o=>o.n!==null).sort((a,b)=>b.n-a.n)
    const current=peers.find(o=>o.c.id===c.id),others=peers.filter(o=>o.c.id!==c.id).slice(0,4),list=[...others,...(current?[current]:[])].sort((a,b)=>b.n-a.n),max=Math.max(1,...list.map(o=>o.n))
    return `<div class="pf-funding-bars">${list.map(({c:o,n})=>`<div class="${o.id===c.id?'pf-current':''}"><a href="#company/${encodeURIComponent(o.id)}">${E(o.name)}</a><span><i style="width:${n/max*100}%"></i></span><strong>${E(money(n))}</strong><small>${E(date(o.funding.date))}</small></div>`).join('')}</div><p class="pf-note">Last reported funding amounts in this domain. Dates and funding types differ; these are separate observations.</p>`
  }
  function financial(c) {
    const p=perf(c),r=c.revenue,f=c.funding
    return `<article class="pf-card pf-financial"><div class="pf-card-heading"><h2>${r?'Financial performance':'Funding on file'}</h2><span class="pf-badge">${r?'Revenue':f?'Private funding':'Unavailable'}</span></div>${r?`<div class="pf-big">${E(r.value)}<span>${E(r.growth)}<small>year over year</small></span></div><p class="pf-period">${E(r.period)}</p><p class="pf-growth-summary">${/year ended/i.test(r.period)?'Prior period':'Prior quarter'} <b>${r.prior?E(r.prior):'Unavailable'}</b>${num(r.growth)!==null&&num(r.prior)!==null?` · ${((num(r.growth)-num(r.prior))>0?'+':'')+ (num(r.growth)-num(r.prior)).toFixed(1)} percentage points`: ''}</p>${p.quarters?.length>1?spark(p.quarters,'Quarterly revenue in USD','bars'):growth(c)}${source(r.url,c.certified?'Revenue re-derived from SEC filings':'Company-reported figures',r.period.match(/\d{4}-\d{2}-\d{2}/)?.[0])}`:f?`<div class="pf-big">${E(f.amount)}</div><p class="pf-period">Last reported · ${E(date(f.date))}</p>${fundingPeers(c)}${source(f.url,'Funding source',f.date)}`:'<p class="pf-unavailable">No revenue or funding figure on file.</p>'}</article>`
  }
  function stock(c,period='90') {
    const s=perf(c).stock
    if(!s)return ''
    const series=s.series||[],points=stockPoints(s,period)
    const last=series.at(-1)
    return `<article class="pf-card pf-stock"><div class="pf-card-heading"><h2>Stock performance</h2>${segments([['30','30D'],['90','90D'],['365','1Y']],period,'data-pf-period')}</div><div class="pf-big">${pct(s.returns?.[period])}<span>${last?E(new Intl.NumberFormat('en-US',{style:'currency',currency:s.currency||'USD'}).format(last.value)):''}<small>${E(s.ticker||c.ticker)} · ${E(s.currency||'')} · last close</small></span></div>${spark(points,`${c.name} daily closing share price, ${s.currency}, ${period} days`)}${source(s.url,'Yahoo Finance · price return',s.date)}</article>`
  }
  function hiring(c) {
    const h=perf(c).hiring
    if(!h)return ''
    return `<article class="pf-card pf-hiring"><div class="pf-card-heading"><h2>Hiring activity</h2><span class="pf-badge">Open listings</span></div><div class="pf-big"><div>${h.count}<small class="pf-open-label">open roles</small></div><span>${h.recent}<small>posted in the last 30 days</small></span></div><p class="pf-period">${h.previous} posted in preceding 30 days · ${h.count} currently open</p>${spark(h.weeks||[],`${c.name} open jobs by posting week`,'bars')}<p class="pf-chart-label">Open jobs by posting week</p><p class="pf-note">Open jobs by week posted. These counts exclude closed listings.</p>${source(careers(h),c.name+' careers',h.date)}</article>`
  }
  function download(host,items,view) {
    host.querySelector('[data-pf-export]')?.addEventListener('click',()=>{
      const payload={asOf:D.performance?.asOf||D.date,view,description:'Sourced snapshot. Hiring counts open jobs by week posted, excluding closed listings; stocks are price returns.',companies:items.map(c=>({id:c.id,name:c.name,revenue:c.revenue,funding:c.funding,...perf(c)}))}
      const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='market-performance.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    })
  }
  function company(root,c) {
    const xp=root.querySelector('.xp');if(!xp)return
    xp.classList.add('pf-company')
    const h1=xp.querySelector('h1'),sub=xp.querySelector('.xp-sub'),crumb=xp.querySelector('.xp-crumb')
    const head=document.createElement('div');head.className='pf-company-head';h1.before(head);head.append(h1)
    if(sub)head.append(sub)
    const title=document.createElement('div');title.className='pf-company-title';h1.before(title);title.append(h1)
    const action=crumb?.querySelector('.hp-watch');if(action)title.append(action)
    xp.querySelector('.xp-jump')?.remove()
    xp.querySelectorAll(':scope > .xp-stat,:scope > .xp-figures,:scope > .xp-note,:scope > .xp-empty').forEach(el=>el.remove())
    const dashboard=document.createElement('section');dashboard.className='pf-dashboard';dashboard.setAttribute('aria-label','Supplier performance')
    head.after(dashboard)
    function paint(period='90') {dashboard.innerHTML=financial(c)+stock(c,period)+hiring(c);dashboard.classList.toggle('pf-three',dashboard.children.length===3);dashboard.querySelectorAll('[data-pf-period]').forEach(b=>b.onclick=()=>paint(b.dataset.pfPeriod))}
    paint()
    const detail=xp.querySelector('.xp-details'),events=xp.querySelector('#xp-events'),peers=xp.querySelector('#xp-peers')
    if(events&&!events.querySelector('.xp-event')) {events.classList.add('pf-empty-events');events.querySelector('h2').textContent='Events on file';events.querySelector('.xp-empty')?.classList.remove('xp-empty')}
    if(peers)peers.classList.add('pf-peer-section')
    if(detail){detail.classList.add('pf-company-details');if(events?.classList.contains('pf-empty-events'))detail.append(events)}
    const stockNote=!perf(c).stock?`<span>${c.ticker?'Stock series unavailable in this snapshot.':'No listed stock in this snapshot.'}</span>`:''
    const foot=document.createElement('div');foot.className='pf-company-foot';foot.innerHTML=`${stockNote}<a href="#market/performance">Compare across the market ↗</a><button data-pf-export>Download performance JSON ↓</button>`;dashboard.after(foot);download(foot,[c],'supplier')
  }
  function mount(host,ids,options={}) {
    let mode=['financials','stocks','hiring'].includes(options.mode)?options.mode:'financials',period='90',query='',watchOnly=false
    const scoped=Array.isArray(ids),all=D.companies.filter(c=>!scoped||ids.includes(c.id)),watch=window.pulseWatch?.active()
    host.classList.add('pf-workspace')
    host.innerHTML=`<div class="pf-intro"><div><h2>Supplier performance</h2><p>Reported financials, stock returns and open jobs.</p></div><button class="pf-export" data-pf-export>Download JSON ↓</button></div><div class="pf-toolbar">${segments([['financials','Financials'],['stocks','Stocks'],['hiring','Hiring']],mode,'data-pf-mode')}<label class="pf-search"><span class="hp-sr">Find a supplier</span><input type="search" placeholder="Find a supplier" aria-label="Find a supplier"></label>${!scoped&&watch?'<label class="pf-watch"><input type="checkbox" data-pf-watch> My watchlist</label>':''}</div><div class="pf-results"></div>`
    const results=host.querySelector('.pf-results')
    function draw() {
      const candidates=all.filter(c=>(!watchOnly||watch.ids.includes(c.id))&&`${c.name} ${c.ticker}`.toLowerCase().includes(query.toLowerCase()))
      const rows=candidates.filter(c=>mode==='financials'?c.revenue||c.funding:mode==='stocks'?perf(c).stock:perf(c).hiring)
      const available=candidates.length-rows.length
      results.innerHTML=`<div class="pf-result-head"><span>${rows.length} suppliers with ${mode==='financials'?'reported figures':mode==='stocks'?'stock observations':'job-board observations'}${available?` · ${available} unavailable`:''}</span>${mode==='stocks'?segments([['30','30D'],['90','90D'],['365','1Y']],period,'data-pf-range'):`<span>Snapshot · ${E(date(mode==='hiring'?rows.map(c=>perf(c).hiring.date).sort().at(-1)||D.performance?.asOf||D.date:D.performance?.asOf||D.date))}</span>`}</div>${mode==='financials'?financialRows(rows):mode==='stocks'?stockRows(rows,period):hiringRows(rows)}${rows.length?'':'<p class="pf-unavailable">No sourced observations for this selection.</p>'}<p class="pf-method">${mode==='financials'?'Revenue growth is year over year. Prior and latest refer to adjacent reported quarters, except figures marked annual. Funding is shown separately; dates and funding types differ.':mode==='stocks'?'Price returns in each listing currency, excluding dividends. Windows use available trading closes; no currency conversion.':'Open jobs by week posted. These counts exclude closed listings. Recent and prior 30-day counts use posting dates. They do not measure hires or headcount.'} Sources and observation dates appear with each supplier.</p>`
      results.querySelectorAll('[data-pf-range]').forEach(b=>b.onclick=()=>{period=b.dataset.pfRange;draw()})
      const exportButton=host.querySelector('[data-pf-export]');const newButton=exportButton.cloneNode(true);exportButton.replaceWith(newButton);download(host,rows,mode)
    }
    host.querySelectorAll('[data-pf-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.pfMode;host.querySelectorAll('[data-pf-mode]').forEach(o=>o.setAttribute('aria-pressed',String(o===b)));draw()})
    host.querySelector('input[type=search]').oninput=e=>{query=e.target.value;draw()}
    host.querySelector('[data-pf-watch]')?.addEventListener('change',e=>{watchOnly=e.target.checked;draw()})
    draw()
  }
  const companyLink=c=>`<a class="pf-supplier" href="#company/${encodeURIComponent(c.id)}">${E(c.name)} <span>↗</span><small>${E(c.ticker||'No listed ticker on file')}</small></a>`
  function financialRows(rows) {
    const revenue=rows.filter(c=>c.revenue),funding=rows.filter(c=>!c.revenue&&c.funding),scale=Math.max(1,...revenue.flatMap(c=>[Math.abs(num(c.revenue.prior)||0),Math.abs(num(c.revenue.growth)||0)]))
    return `${revenue.length?`<h3 class="pf-group-title">Revenue growth <span>Year over year · Common scale · Zero at centre</span></h3><div class="pf-comparison">${revenue.map(c=>`<article class="pf-comparison-row">${companyLink(c)}${growth(c,scale)}<div class="pf-row-metric"><strong>${E(c.revenue.value)}</strong><small>${E(c.revenue.period)}</small>${source(c.revenue.url,c.certified?'SEC filing':'Reported figures')}</div></article>`).join('')}</div>`:''}${funding.length?`<h3 class="pf-group-title">Funding <span>Last reported amount · USD</span></h3><div class="pf-comparison">${funding.map(c=>{const max=Math.max(...funding.map(c=>fundingValue(c)||0),1),n=fundingValue(c);return `<article class="pf-comparison-row">${companyLink(c)}<div class="pf-single-bar">${n===null?'<small>Amount not comparable</small>':`<i style="width:${n/max*100}%"></i>`}</div><div class="pf-row-metric"><strong>${E(c.funding.amount)}</strong>${source(c.funding.url,'Funding source',c.funding.date)}</div></article>`}).join('')}</div>`:''}`
  }
  function stockRows(rows,period) {
    return `<div class="pf-comparison">${rows.map(c=>{const s=perf(c).stock,points=stockPoints(s,period),ret=s.returns?.[period];return `<article class="pf-comparison-row pf-stock-row">${companyLink(c)}<div>${spark(points,`${c.name} closing price, ${s.currency}`)}</div><div class="pf-row-metric"><strong class="${ret<0?'pf-negative':'pf-positive'}">${pct(ret)}</strong><small>${period}-day price return · ${E(s.currency)}</small>${source(s.url,'Yahoo Finance',s.date)}</div></article>`}).join('')}</div>`
  }
  function hiringRows(rows) {
    return `<div class="pf-comparison">${rows.map(c=>{const h=perf(c).hiring;return `<article class="pf-comparison-row pf-hiring-row">${companyLink(c)}<div>${spark(h.weeks||[],`${c.name} still-open listings by posting week`,'bars')}</div><div class="pf-row-metric"><strong>${h.count} <small>open roles</small></strong><small><b>${h.recent}</b> last 30d · <b>${h.previous}</b> preceding 30d</small>${source(careers(h),c.name+' careers',h.date)}</div></article>`}).join('')}</div>`
  }
  window.performanceView={mount,company}
})()
