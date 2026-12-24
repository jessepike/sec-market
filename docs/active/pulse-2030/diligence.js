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

  const state=window.diligenceState
  const saved=state.resume()
  if(saved&&!saved.ids.includes('sample-a')){sample=false;selected=clean(saved.ids)}

  function decision(host,api,journey){
    const {esc,date,icon}=api
    const {choice,suppliers,href,today}=journey
    const watched=window.pulseWatch.active()
    const data=new Map()
    for(const s of suppliers){
      const known=watched?.contracts[s.id]
      const terms=choice?.id===s.id?choice:
        sample?{renewal:'2027-09-30',notice:s.id==='sample-a'?90:30,auto:'yes'}:
          {renewal:watched?.renewals[s.id]||'',auto:known?.auto||'unknown',notice:known?.notice}
      data.set(s.id,{renewal:terms.renewal,auto:terms.auto,notice:terms.notice??null})
    }
    host.innerHTML=`<form class="dd-choice">
      <fieldset><legend>Which supplier will you track?</legend>
        <div class="dd-candidates" style="--dd-count:${suppliers.length}">${suppliers.map(s=>`<label data-dd-record="${s.id}">
          <input type="radio" value="${s.id}" name="supplier" data-dd-free-choice="${s.id}" required ${s.id===choice?.id?'checked':''}>
          <span><strong>${esc(s.name)}</strong><small>${sample?
            `$${s.cash}M cash · $${s.debt}M debt due within a year`:s.revenue?esc(s.revenue.growth)+' revenue growth year over year':
            s.funding?'Reported funding '+esc(s.funding.amount):'Financial position unknown'}</small></span>
        </label>`).join('')}</div>
      </fieldset>
      <div class="dd-dates" hidden>
        <label>Renewal date<input type="date" min="1000-01-01" max="9999-12-31" name="renewal" data-dd-free-renewal></label>
        <label>Auto-renews?<select name="auto" data-dd-free-auto>
          <option value="unknown">Unknown</option><option value="yes">Yes</option><option value="no">No</option>
        </select></label>
        <label>Notice period in days<input type="number" min="0" max="9999" name="notice" placeholder="Unknown" data-dd-free-notice></label>
        <p role="status" class="dd-notice"></p>
      </div>
      <div class="dd-progress">
        <p>${sample?'Try the sample dates or change them to test a different deadline.':'This saves a separate watchlist for your selection. Leave unconfirmed dates blank.'}</p>
        <button data-dd-free-confirm class="dd-advance" type="submit" disabled>${sample?'Start monitoring':'Save and monitor'} ${icon('arrow')}</button>
      </div>
    </form>
    <div class="dd-preview-link"><a data-dd-cta href="${href('decide',true)}">Compare contract terms in Pro ${icon('next')}</a></div>`
    const form=host.querySelector('form')
    const {supplier,renewal,auto,notice}=form.elements
    function update(){
      const d=data.get(supplier.value)
      if(!d)return
      d.renewal=renewal.value
      d.auto=auto.value
      d.notice=auto.value==='yes'&&notice.value!==''?notice.valueAsNumber:null
      if(auto.value!=='yes')notice.value=''
      notice.disabled=auto.value!=='yes'
      const plan=window.pulseWatch.plan(d.renewal,d,today)
      const label=plan?.by?`Notice by ${date(plan.by)}. Check how the supplier accepts notice.`:
        plan?.auto==='no'?'Auto-renewal is off. Confirm the term end date.':'Notice deadline unknown. You can add or update the terms later.'
      form.querySelector('.dd-notice').textContent=label
    }
    function choose(){
      const d=data.get(supplier.value)
      if(!d)return
      renewal.value=d.renewal||''
      auto.value=d.auto||'unknown'
      notice.value=d.notice??''
      form.querySelector('.dd-dates').hidden=false
      form.querySelector('[data-dd-free-confirm]').disabled=false
      update()
    }
    form.addEventListener('input',e=>e.target.name==='supplier'?choose():update())
    form.onsubmit=e=>{e.preventDefault();update();journey.choose(supplier.value,data.get(supplier.value))}
    choose()
  }

  function requirements(j,api,draft,next){
    const {esc,date}=api
    const {need,tasks,terms}=draft
    const missing= !Number.isInteger(need)||need<=0
    const comparisons=j.suppliers.map(s=>{
      const n=terms[s.id]?.days
      const diff=!missing&&Number.isInteger(n)?n-need:null
      return `<span><b>${esc(s.name)}</b> ${diff==null?'Unknown exit window':diff<0?(-diff)+' days short':diff===0?'Exact fit':diff+' days extra'}</span>`
    })
    return `<section class="dd-requirements">
      <div class="dd-comparisons"><div><h2>${missing?'What exit window does your team need?':`Exit terms for a ${need}-day migration`}</h2>
      <div>${comparisons.join('')}</div></div>${next}</div>
      ${tasks.length?`<details class="room-detail"><summary>${tasks.length} review ${tasks.length===1?'question':'questions'}</summary>
        ${tasks.map(t=>`<p><b>${esc(t.owner||'Unassigned')}</b>${t.due?' · '+date(t.due):''}<br>${esc(t.ask)}</p>`).join('')}</details>`:''}
    </section>`
  }

  window.diligencePage=(root,api,route)=>{
    const {esc,icon,date,coverage,panel}=api, overlay=window.pulseOverlay
    const [,tier,...parts]=route.split('/')
    const pro=tier==='pro'
    const steps={shortlist:'Shortlist',decide:'Decide',monitor:'Monitor',renew:'Renew'}
    const stage=Object.hasOwn(steps,parts[0])?parts[0]:parts[0]==='evidence'?'shortlist':pro?'decide':'shortlist'
    const view=pro&&['brief','redlines'].includes(parts[0])?parts[0]:'contracts'
    const target=view==='redlines'&&parts.at(-3)==='item'?parts.splice(-3).slice(1):[]
    const ids=clean(parts)
    let reviewId=parts[1]==='review'?parts[2]:null
    if(parts[1]==='review'){
      const linked=state.forSupplier(reviewId)
      if(!linked){
        root.innerHTML='<div class="dd-page"><h1>Review unavailable</h1><p>This supplier has no linked review on the active watchlist.</p><a href="#home">Return to Pulse</a></div>'
        return
      }
      sample=false
      selected=clean(linked.ids)
    }else if(parts.includes('draft')){
      const savedIds=window.termReview.latestIds()
      if(savedIds){sample=savedIds.includes('sample-a');if(!sample)selected=clean(savedIds)}
    }else if(parts.includes('sample-a')||parts.includes('sample-b'))sample=true
    else if(ids.length){
      sample=false
      selected=ids.length===1?clean([...ids,...initial]).slice(0,2):ids
    }else if(parts.includes('resume')){
      const r=state.resume()
      if(r){sample=r.ids.includes('sample-a');if(!sample)selected=clean(r.ids)}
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
    function onFailure(continueHere){
      const spot=root.querySelector('#dd-failure')
      spot.innerHTML=overlay.render({...overlay.derive({stopped:true}),action:'Continue in this tab',command:'session',disabled:false})
      const button=spot.querySelector('button')
      if(api.drawer.open)api.drawer.close()
      button.onclick=continueHere
      button.focus()
    }
    function paint(focus){
      const suppliers=sample?demo:selected.map(id=>companies.get(id))
      const j=state.open({suppliers,stage,pro,sample,onFailure,reviewId,sampleId:sample&&parts.find(x=>x==='sample-a'||x==='sample-b')})
      const {href,choice}=j
      const top=stage==='shortlist'
      const context=sample?`Fictional review · ${date(j.today)}`:
        `Public records · ${date(D.date)}${window.pulseSample?.enabled?' · Fictional contract terms':''}`
      const caption=sample?'Use public suppliers':'Use fictional example'
      const next=`<a data-dd-next class="dd-advance" href="${href('decide')}">${pro?'Review contract terms':'Choose a supplier'} ${icon('arrow')}</a>`
      root.innerHTML=`<div class="dd-page dd-journey">
        <header class="dd-head">
          <div class="dd-top">
            <h1>${view==='redlines'?'Contract redlines':sample&&pro&&stage==='decide'&&view==='contracts'?'Compare contracts':'Supplier due diligence'}</h1>
            <div class="dd-plan"><span>Plan preview</span>
              <nav aria-label="Plan preview">
                <a data-dd-free href="${href(stage,false)}" ${pro?'':'aria-current="page"'}>Free</a>
                <a data-dd-pro href="${href(stage,true)}" ${pro?'aria-current="page"':''}>Pro<span> · $20/mo</span></a>
              </nav>
            </div>
          </div>
          <nav class="dd-tabs" aria-label="Supplier review stages">${Object.entries(steps).map(([key,title])=>
            `<a data-dd-stage="${key}" href="${href(key)}" ${stage===key?'aria-current="page"':''}>${title}</a>`).join('')}</nav>
          <div class="dd-tools">
            <b>${context}</b>
            ${sample?'':coverage}
            ${top?`<div class="dd-toggle"><button ${sample?'data-dd-public':'data-dd-sample'}>${caption}</button>
            ${watched.length>=2?`<button data-dd-watch>Use watchlist${window.pulseWatch.active().ids.length>4?' (first four)':''}</button>`:''}</div>`:''}
            ${stage==='decide'&&pro?`<nav aria-label="Decision documents" class="dd-docs">
              <a data-dd-tab="contracts" href="${href('decide')}" ${view==='contracts'?'aria-current="page"':''}>Contracts</a>
              <a data-dd-tab="redlines" href="${href('redlines')}" ${view==='redlines'?'aria-current="page"':''}>Redlines</a>
              <a data-dd-tab="brief" href="${href('brief')}" ${view==='brief'?'aria-current="page"':''}>Decision brief</a>
            </nav>`:''}
            ${pro&&view!=='redlines'&&(top||stage==='decide')&&window.pulseSample?.mode!=='contracts'?'<a data-pair-entry href="?sample=contracts#diligence/pro/decide/sample-a">Compare sample contracts</a>':''}
            ${pro&&view!=='redlines'&&(top||stage==='decide')?`<a data-import-contract href="${href('import')}">Import contract</a>`:''}
            ${pro&&(top||stage==='decide')&&!window.riskView.demo()?'<a data-risk-demo href="?sample=risks#watchlists">Try a signed agreement</a>':''}
          </div>
          ${sample||!top?'':`<details class="dd-edit room-detail" ${focus||ids.length?'open':''}>
            <summary>Change suppliers · ${selected.length} selected</summary>${picks()}</details>`}
        </header>
        <div id="dd-failure" role="alert"></div>
        <div id="dd-stage"></div>
      </div>`
      const host=root.querySelector('#dd-stage')
      if(top) {
        const draft=pro?window.termReview.read(suppliers.map(s=>s.id),j.choice):null
        const need=pro?draft.need:45
        host.innerHTML=`<div class="dd-evidence">
          ${sample?`<p class="dd-scenario">Both products passed technical review. ${need>0?`Your team needs ${need} days to move its data.`:''}</p>`:''}
          ${overlay.render(overlay.derive({kind:'evidence',sample,suppliers}))}
          ${pro?requirements(j,api,draft,next):''}
          ${sample?examples():`<div class="dd-section"><h2>Supplier evidence</h2><a href="#compare/${selected.join('/')}">Compare trends ${icon('next')}</a></div>
          <p class="dd-context">12 months through ${date(D.date)} · Each chart has its own scale.</p>
          <div class="dd-profiles" style="--dd-count:${selected.length}">${suppliers.map((c,i)=>profile(c,i,api)).join('')}</div>
          <p class="dd-context">Coverage varies by supplier. The snapshot does not include comparable cash balances, cash flows or debt maturities for public suppliers.</p>`}
          ${pro?'':`<div class="dd-progress"><a data-dd-cta href="${href('shortlist',true)}">Preview contract review in Pro ${icon('next')}</a>${next}</div>`}
        </div>`
      }else if(stage==='decide'){
        if(pro)window.termReview(host,{...api,suppliers:suppliers.map(({id,name})=>({id,name})),sample,view,target,evidence:suppliers.map(evidenceFor),journey:j,importing:parts[0]==='import'})
        else decision(host,api,j)
      }else if(choice){
        window.continuityPage(host,{...api,journey:j,showFollowup:parts.includes('followup'),questionIndex:parts.includes('followup')?parts[parts.indexOf('followup')+1]:undefined})
      }else {
        host.innerHTML=`<section class="dd-wait"><h2>Which supplier will you ${stage==='monitor'?'monitor':'review for renewal'}?</h2>
          <p>Choose from ${esc(suppliers.map(s=>s.name).join(' or '))} to ${stage==='monitor'?'track changes':'check the notice deadline'}.</p>${next}</section>`
      }
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    function revise(focus){
      reviewId=null
      if(ids.length||parts.includes('sample-a'))history.replaceState(null,'','#diligence/'+tier+'/shortlist')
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
