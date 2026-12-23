// Only the example uses fixtures from shortlist-review.md. Real selections use the public snapshot.
;(() => {
  'use strict'
  const demo=[
    {id:'sample-a', name:'Supplier A', flow:42, cash:68, debt:12, pages:'39 and 51',
      update:'April 12 acquisition update', support:'The existing support lead will stay through September.'},
    {id:'sample-b', name:'Supplier B', flow:6, cash:9, debt:18, pages:'28 and 40',
      update:'April 14 leadership announcement', support:'The supplier named a new operations chief. The support contact remains unconfirmed.'}
  ]
  const colors=['#205dda','#008477','#8148c8','#b75017']
  const catalog=[...D.companies].sort((a,b)=>a.name.localeCompare(b.name))
  const companies=new Map(catalog.map(c=>[c.id,c]))
  const clean=ids=>[...new Set(ids.filter(id=>companies.has(id)))].slice(0,4)
  const initial=clean(['crwd','panw','zscaler'])
  const annual=D.year.map(e=>({...e,parties:window.marketFiles.companyIds(e)})).sort((a,b)=>b.date.localeCompare(a.date))
  const money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:'compact',maximumFractionDigits:2}).format(n)
  const jobBoard=h=>h.url.replace('https://boards-api.greenhouse.io/v1/boards/','https://boards.greenhouse.io/').replace(/\/jobs$/, '').replace('https://api.ashbyhq.com/posting-api/job-board/','https://jobs.ashbyhq.com/')
  let sample=true, selected=initial.slice()

  function evidenceFor(c) {
    if(sample) return {id:c.id,text:`2026 annual report, pp. ${c.pages}. Operating cash flow $${c.flow}M. At year end, cash $${c.cash}M and debt due within a year $${c.debt}M. ${c.update}. ${c.support}`}
    const r=c.revenue, f=c.funding
    const statement=r?`${r.period}. Revenue ${r.value} (${r.growth} year over year).`:
      f?`Reported funding ${f.amount} (${f.date}).`:'No revenue or funding figure on file.'
    const update=annual.find(e=>e.parties.includes(c.id)&&['ownership','leadership'].includes(e.group))
    const note=update?` ${update.group==='ownership'?'Ownership':'Leadership'} record dated ${update.date}. ${update.items[0].url}`:''
    return {id:c.id,text:statement+note,url:r?.url||f?.url}
  }

  function examples() {
    const fields=[['flow','Operating cash flow'],['cash','Cash at year end'],['debt','Debt due within a year']]
    const max=Math.max(...demo.flatMap(s=>fields.map(([key])=>s[key])))
    return `<div class="dd-section"><h2>Financial position</h2><span>2026 annual reports · USD</span></div>
      <div class="dd-figures">
        <table aria-label="Sample financial statements in US dollars">
          <thead><tr><th scope="col">Measure</th>${demo.map((s,i)=>`<th scope="col" data-dd-record="${s.id}"><i style="background:${colors[i]}"></i>${s.name}</th>`).join('')}</tr></thead>
          <tbody>${fields.map(([key,label])=>`<tr><th scope="row">${label}</th>
            ${demo.map((s,i)=>`<td><b>$${s[key]}M</b><div class="dd-track" aria-hidden="true"><div style="background:${colors[i]};width:${100*s[key]/max}%"></div></div></td>`).join('')}</tr>`).join('')}</tbody>
        </table>
        <details class="room-detail"><summary>Support changes and sources</summary>
          <div class="dd-pair">${demo.map(s=>`<div><b>${s.name} · ${s.update}</b><p>${s.support}</p>
            <small>Sample annual report, pp. ${s.pages}</small></div>`).join('')}</div>
        </details>
      </div>`
  }

  function historyBars(c,esc,date) {
    const data=D.performance.companies[c.id]?.quarters
    if(!data?.length)return ''
    const peak=Math.max(...data.map(q=>q.value))
    const label=q=>date(q.date)+' · '+money(q.value)
    return `<div class="dd-history" role="img" aria-label="${esc('Quarterly revenue. '+data.map(label).join('. '))}">
        ${data.map(q=>`<i style="height:${100*q.value/peak}%" title="${esc(label(q))}"></i>`).join('')}</div>
      <small>${money(data[0].value)} to ${money(data.at(-1).value)} over ${data.length} quarters</small>`
  }

  function profile(c,i,api) {
    const {esc,date,link}=api
    const p=D.performance.companies[c.id], r=c.revenue, f=c.funding
    const last=p?.quarters?.at(-1)
    const eventList=annual.filter(e=>e.parties.includes(c.id))
    const st=p?.stock, ret=st?.returns?.['90'], jobs=p?.hiring
    function records(label,items) {
      if(!items.length)return `<div class="dd-none">${label}<small>None found</small></div>`
      return `<details><summary>${label} (${items.length})</summary>
        ${items.map(e=>`<div class="dd-excerpt"><strong>${date(e.date)}</strong>${e.items.map(item=>`
          <p>${esc(item.text)} ${link(item.url,item.source)}</p>`).join('')}</div>`).join('')}</details>`
    }
    return `<article data-dd-record="${c.id}" style="--dd-series:${colors[i]}">
      <h3><i></i><a href="#company/${encodeURIComponent(c.id)}">${esc(c.name)}</a></h3>
      <div class="dd-fin">
      ${r?`<small>Revenue · ${esc(r.period)}</small>
        <strong>${last?money(last.value):esc(r.value)}</strong> ${esc(r.growth)} year over year
        ${historyBars(c,esc,date)}<div>${link(r.url,c.certified?'SEC filing':'Reported figures')}</div>`:
        f?`<small>Reported funding · ${esc(f.date)}</small><strong>${esc(f.amount)}</strong>
          ${link(f.url,'Funding source')}<p>No revenue history on file.</p>`:'No revenue or funding figure on file.'}
      </div>
      <div class="dd-observation"><b>90-day price return</b>${Number.isFinite(ret)?`<strong>${ret>0?'+':''}${ret}%</strong>
        <small>${link(st.url,'Price history')} · ${date(st.date)}</small>`:'<small>Unknown</small>'}</div>
      <div class="dd-observation"><b>Open jobs</b>${jobs?`<strong>${jobs.count}</strong>
        <small>${link(jobBoard(jobs),'Listings')} · ${date(jobs.date)}</small>`:'<small>Unknown</small>'}</div>
      ${records('Leadership',eventList.filter(e=>e.group==='leadership'))}
      ${records('Acquisitions & divestitures',eventList.filter(e=>e.group==='ownership'))}
      ${records('Other changes',eventList.filter(e=>!['ownership','leadership'].includes(e.group)))}
    </article>`
  }

  window.diligencePage=(root,api,route)=>{
    const {esc,icon,date,coverage,panel}=api, overlay=window.pulseOverlay
    const [,tier,...parts]=route.split('/')
    const pro=tier==='pro'
    const view=pro&&parts[0]==='brief'?'brief':pro&&parts[0]!=='evidence'?'contracts':'evidence'
    const ids=clean(parts)
    if(parts.includes('sample-a'))sample=true
    else if(ids.length){
      sample=false
      selected=ids.length===1?clean([...ids,...initial]).slice(0,2):ids
    }
    const watched=clean(window.pulseWatch.active()?.ids||[])
    function choices(current) {
      return catalog.filter(c=>c.id===current||!selected.includes(c.id))
        .map(c=>`<option value="${c.id}" ${current===c.id?'selected':''}>${esc(c.name)}${c.kind==='Company'?'':' · '+esc(c.kind)}</option>`).join('')
    }
    function picks() {
      return `<div class="dd-picks" role="group" aria-label="Choose two to four suppliers">
        ${selected.map((id,i)=>`<div style="--dd-series:${colors[i]}"><i></i>
          <select data-dd-pick="${i}" aria-label="Supplier ${i+1}">${choices(id)}</select>
          ${selected.length>2?`<button data-dd-remove="${i}" aria-label="Remove ${esc(companies.get(id).name)}">${icon('close')}</button>`:''}</div>`).join('')}
        ${selected.length<4?`<label>＋ Add supplier<select data-dd-add aria-label="Add supplier"><option value="">Add supplier</option>${choices()}</select></label>`:''}
        </div>`
    }
    function paint(focus){
      const suppliers=sample?demo:selected.map(id=>companies.get(id))
      const tabs=[['evidence','Evidence'],['contracts','Contracts'],['brief','Decision brief']]
      const cta=`<aside class="dd-cta"><div><b>Contract comparison and decision brief</b>
        <p>${sample?'Your team needs 45 days to move its logs and detection rules. Which offer covers the move?':'Compare contract terms and bring open questions to procurement.'}</p></div>
        <a data-dd-cta href="#diligence/pro">Preview Pro ${icon('arrow')}</a></aside>`
      root.innerHTML=`<div class="dd-page">
        <header class="dd-head">
          <div class="dd-top">
            <h1>Supplier due diligence</h1>
            <div class="dd-plan"><span>Plan preview</span>
              <nav aria-label="Plan preview">
                <a data-dd-free href="#diligence/free" ${pro?'':'aria-current="page"'}>Free</a>
                <a data-dd-pro href="#diligence/pro" ${pro?'aria-current="page"':''}>Pro · $20/mo</a>
              </nav>
            </div>
          </div>
          ${pro?`<nav class="dd-tabs" aria-label="Review steps">${tabs.map(([id,text])=>`<a data-dd-tab="${id}" href="#diligence/pro${id==='contracts'?'':'/'+id}" ${id===view?'aria-current="page"':''}>${text}</a>`).join('')}</nav>`:''}
          <div class="dd-tools">
            ${sample?'<b>Fictional example</b>':coverage}
            <div class="dd-toggle">
              ${sample?'<button data-dd-public>Use public suppliers</button>':'<button data-dd-sample>Use fictional example</button>'}
              ${watched.length>=2?`<button data-dd-watch>Use watchlist${window.pulseWatch.active().ids.length>4?' (first four)':''}</button>`:''}
            </div>
          </div>
          ${sample?'':`<details class="dd-edit room-detail" ${focus?'open':''}>
            <summary>Change suppliers · ${selected.length} selected</summary>${picks()}</details>`}
        </header>
        ${view==='evidence'?`<div class="dd-evidence">
          ${overlay.render(overlay.derive({kind:'evidence',sample,suppliers}))}
          ${sample?examples():`<div class="dd-section"><h2>Supplier evidence</h2><a href="#compare/${selected.join('/')}">Compare trends ${icon('next')}</a></div>
          <p class="dd-context">12 months through ${date(D.date)} · Each chart has its own scale.</p>
          <div class="dd-profiles" style="--dd-count:${selected.length}">${suppliers.map((c,i)=>profile(c,i,api)).join('')}</div>
          <p class="dd-context">Coverage varies by supplier. The snapshot does not include comparable cash balances, cash flows or debt maturities for public suppliers.</p>`}
          ${pro?'<div class="dd-next"><a href="#diligence/pro">Review contracts →</a></div>':cta}
        </div>`:'<div id="dd-terms"></div>'}
      </div>`
      if(view!=='evidence') window.termReview(root.querySelector('#dd-terms'),{
        ...api,suppliers:suppliers.map(({id,name})=>({id,name})),sample,view,evidence:suppliers.map(evidenceFor)
      })
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    // Keep private shortlist changes in memory. Remove stale ID paths on manual switches.
    function revise(focus){
      if(ids.length||parts.includes('sample-a')) {
        const path=pro?'pro'+(view==='contracts'?'':'/'+view):'free'
        history.replaceState(null,'','#diligence/'+path)
      }
      paint(focus)
    }
    root.addEventListener('click',e=>{
      if(e.target.closest('[data-ho=figures]')) {
        panel('Sample financial evidence',demo.map(c=>`<section class="hp-source"><h2>${c.name}</h2>
          <p>${esc(evidenceFor(c).text)}</p></section>`).join('')+'<p>Fictional example. Available credit is unknown.</p>')
        return
      }
      const b=e.target.closest('.dd-head button')
      if(!b)return
      if(b.hasAttribute('data-dd-sample'))sample=true
      else if(b.hasAttribute('data-dd-public'))sample=false
      else if(b.hasAttribute('data-dd-watch')){sample=false;selected=watched.slice()}
      else if(b.hasAttribute('data-dd-remove'))selected.splice(+b.dataset.ddRemove,1)
      else return
      revise(sample?'[data-dd-public]':'[data-dd-pick="0"]')
    })
    root.addEventListener('change',e=>{
      const el=e.target
      if(!el.value||!companies.has(el.value)||selected.includes(el.value))return
      if(el.hasAttribute('data-dd-add'))selected.push(el.value)
      else if(el.hasAttribute('data-dd-pick'))selected[+el.dataset.ddPick]=el.value
      else return
      revise(el.hasAttribute('data-dd-add')?`[data-dd-pick="${selected.length-1}"]`:`[data-dd-pick="${el.dataset.ddPick}"]`)
    })
    paint()
  }
})()
