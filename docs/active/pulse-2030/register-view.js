/* One register for the active watchlist. Links carry a category only.
   Names, evidence and filter terms stay out of URLs and public exports. */
;(() => {
  'use strict'
  const path='#watchlists/register'
  const plural=(n,label)=>n+' '+label+(n===1?'':'s')
  const alert=label=>window.pulseOverlay.label({state:'yellow',label})
  const bucket=(key,i)=>key==='reviews'?[...i.due,...i.reviews]:key==='overdue'?i.overdue:i.risks
  const summary=d=>plural(d.open.length,'open risk')+' across '+plural(d.items.filter(i=>i.open.length).length,'supplier')
  const url=key=>path+(key==='all'?'':'/'+key)
  const stamp=(date,d)=>d?date(d,false):'Unknown'
  function groups(d,date){
    const first=d.overdue[0]
    const next=d.due[0]||d.reviews[0]
    const renewal=d.renewals[0]
    return [
      {id:'overdue',label:'Overdue mitigations',count:d.overdue.length,urgent:!!first,
        note:first?first.name+' · '+plural(Math.abs(first.mitigationDays),'day')+' late':'No late actions'},
      {id:'reviews',label:'Risk reviews',count:d.reviews.length+d.due.length,urgent:!!d.due.length,
        note:d.due.length?d.due.length+' need review now':next?'30 days · First '+stamp(date,next.nextReview):'Next 30 days'},
      {id:'renewals',label:'Renewals',count:d.renewals.length,
        note:renewal?'90 days · First '+stamp(date,renewal.renewal):'Next 90 days'}
    ]
  }
  function home(d,{esc,date,icon}){
    const number=d.open.length
    return `<nav data-register-home aria-label="Supplier risk register">
      <a href="${path}" data-register-link="all">
        <span><strong>Risk register</strong><small>${number} open · ${d.high.length} High${d.unknown.length?' · '+d.unknown.length+' unknown':''}</small></span>${icon('next',16)}
      </a>
      ${groups(d,date).map(({id,count,label,note,urgent})=>`<a data-register-link="${id}" href="${url(id)}">
        <b>${count}</b><span><strong>${urgent?alert(label):label}</strong><small>${esc(note)}</small></span>${icon('next',16)}
      </a>`).join('')}
    </nav>`
  }
  function mount(root,api,key){
    const {esc,date,icon}=api
    const risks=window.riskView
    const list=window.pulseWatch.active()
    let data=window.riskRegister()
    if(!data){
      root.innerHTML=`<section class="rg"><a href="#watchlists">Back to Watchlists</a><h1>Risk register</h1>
        <p>Open a Pro supplier review linked to this watchlist to track signed agreements.</p></section>`
      return
    }
    const openLead=key==='priority'&&data.lead
    if(!['all','overdue','reviews','renewals'].includes(key))key='all'
    const fictional=window.pulseSample?.enabled
    const el=s=>root.querySelector(s)
    const notice=i=>i.auto==='no'?'No auto-renewal':i.noticeBy?'Notice by '+date(i.noticeBy):'Notice unknown'
    const when=d=>d?`<time datetime="${esc(d)}">${date(d)}</time>`:'Unknown'
    const choices=()=>window.residual.choices()
    const selected=i=>i.risks.filter(r=>{
      if(key==='reviews'&&!r.needsReview&&!r.upcoming)return false
      if(key==='overdue'&&!r.mitigationOverdue)return false
      if(owner.value&&r.owner!==owner.value)return false
      if(!rating.value)return true
      return r.status!=='closed'&&(rating.value==='unknown'?r.missing:r.rating.toLowerCase()===rating.value)
    })
    const row=(i,records)=>{
      const mitigation=r=>r.mitigationDone?'Complete':r.status==='closed'?'Closed':r.mitigationOverdue?
        alert(plural(Math.abs(r.mitigationDays),'day')+' late'):when(r.mitigationDue)
      const review=r=>r.status==='closed'?'Closed':r.needsReview?alert(r.label):when(r.nextReview)
      const lines=records.map(r=>`<span class="rg-risk">
        <span class="rg-subject"><b>${esc(r.title)}</b><small>${esc(r.owner||'Owner unknown')}</small></span>
        <span class="pr-rating" data-rating="${esc(r.rating)}"><small>Residual risk</small><b>${esc(r.rating)}</b></span>
        <span class="rg-action"><small>Mitigation</small>${mitigation(r)}</span>
        <span class="rg-date"><small>Risk review</small>${review(r)}</span>
      </span>`).join('')
      return `<details name="rg-suppliers" data-register-row="${esc(i.id)}">
        <summary><span class="rg-name">${esc(i.name)}<small>${esc(window.priorityView.supplierLevel(i.criticality))}</small></span>
          <span class="rg-lines">${lines||window.pulseOverlay.label({state:'grey',label:'No risk recorded'})}</span>
          <span class="rg-renew"><span><small>Renewal</small>${when(i.renewal)}</span><small>${esc(notice(i))}</small></span>
          ${icon('next',18)}
        </summary><div class="rg-detail"></div>
      </details>`
    }
    root.innerHTML=`<div class="rg" data-register>
      <div class="rg-trail"><a href="#home">Pulse</a> / <a href="#watchlists">${esc(list.name)}</a></div>
      <div class="rg-title">
        <div><h1>Risk register</h1><p data-register-total></p></div>
        <button class="rk-button" data-risk-add>Record risk</button>
      </div>
      <nav aria-label="Filter supplier risks" class="rg-nav"></nav>
      <div class="rg-tools">
        <label class="rg-find">${icon('find',18)}<input aria-label="Search suppliers" type="search" placeholder="Supplier" data-register-search></label>
        <select aria-label="Mitigation owner" data-register-owner></select>
        <select aria-label="Filter open risk ratings" data-register-rating></select>
        <select aria-label="Sort suppliers" data-register-sort>
          <option value="priority">Top risk per supplier</option>
          <option value="deadline">By deadline</option>
        </select>
        <button data-register-reset>Reset</button>
        <span role="status" data-register-count></span>
      </div>
      <p class="pr-order" data-priority-order></p>
      <p role="status" class="rg-message" tabindex="-1"></p>
      <div class="rg-list">
        <div class="rg-columns" aria-hidden="true"><span>Supplier</span><span>Risk and owner</span><span>Residual risk</span><span>Mitigation due</span><span>Risk review</span><span>Renewal and notice</span></div>
        <div class="rg-body"></div>
      </div>
      <p class="rk-caption">${fictional?'Fictional risks and agreements. Replay or reload resets this sample.':'Private to this browser. Use sample information only.'} No notices are sent.</p>
    </div>`
    const search=el('[data-register-search]'),owner=el('[data-register-owner]')
    const rating=el('[data-register-rating]'),sort=el('[data-register-sort]')
    const message=el('.rg-message'),body=el('.rg-body')
    function totals(){
      const previous=owner.value,priorRating=rating.value
      rating.innerHTML=`<option value="">All ratings</option>
        <option value="high">High (${data.high.length})</option>
        <option value="moderate">Moderate</option>
        <option value="low">Low</option>
        <option value="unknown">Unknown (${data.unknown.length})</option>`
      rating.value=priorRating
      owner.innerHTML='<option value="">All mitigation owners</option>'+data.owners.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('')
      if(data.owners.includes(previous))owner.value=previous
      el('[data-register-total]').textContent=summary(data)+' · '+data.high.length+' high · '+data.unknown.length+'\u00a0unknown · '+(fictional?'Fictional sample · ':'')+date(data.today)
      const facets=[{id:'all',label:'All suppliers',count:data.items.length},...groups(data,date)]
      el('.rg-nav').innerHTML=facets.map(({id,label,count,urgent})=>`<a href="${url(id)}" data-register-filter="${id}" ${key===id?'aria-current="page"':''}>
        <span>${urgent?alert(label):label}${id==='reviews'?' · 30d':id==='renewals'?' · 90d':''}</span><b>${count}</b></a>`).join('')
    }
    function saved(r,changedSupplier=''){
      data=window.riskRegister()
      totals()
      draw(r,changedSupplier)
      message.textContent=(changedSupplier?'Criticality updated. ':'Risk record updated. ')+(fictional?'Replay or reload resets this sample.':'Saved in this browser.')
      const visible=changedSupplier?body.querySelector('[data-register-row][open]>summary'):
        [...body.querySelectorAll('[data-risk-item]')].find(n=>n.dataset.riskItem===r.id)
      if(!visible)message.textContent+=' This risk is outside the current filter.'
      const focus=visible||message
      focus.focus({preventScroll:true})
      focus.scrollIntoView({block:'nearest'})
    }
    function expand(node,i,records){
      const box=node.querySelector('.rg-detail')
      const scope=choices().filter(c=>c.id===i.id)
      box.innerHTML=`<section class="rk" data-risk-list>
        <div class="rk-message" role="status"></div>
        ${window.priorityView.supplier(i,api)}
        ${records.length?records.map(r=>risks.record(r,api,'watch')).join(''):
          `<div class="rg-empty-row">
            ${scope.length?'<button class="rk-button" data-risk-add>Record risk for '+esc(i.name)+'</button>':''}
            ${i.renewHref?`<a href="${esc(i.renewHref)}">Review renewal →</a>`:''}
          </div>`}
      </section>`
      box.querySelector('[data-criticality-edit]').onclick=()=>window.priorityView.edit('criticality',i,api,()=>saved(null,i.id))
      risks.wire(box,api,{items:records,choices:scope,refresh:saved})
    }
    function draw(savedRisk,changedSupplier){
      message.textContent=''
      const query=search.value.trim().toLowerCase()
      const byDate=sort.value==='deadline'
      el('[data-priority-order]').textContent=byDate?
        (key==='renewals'?'Suppliers are ordered by renewal date.':key==='reviews'?'Suppliers are ordered by review date.':
          'Overdue actions come first, followed by risk reviews.'):
        'Suppliers are ordered by their highest residual risk, then criticality and deadline.'
      const items=byDate?data.deadlineItems:data.items
      const rows=items.filter(i=>(key!=='renewals'||i.scheduled)&&i.name.toLowerCase().includes(query))
        .map(i=>({i,records:selected(i)}))
        .filter(({records})=>records.length||(!rating.value&&!owner.value&&['all','renewals'].includes(key)))
      if(byDate&&key==='renewals')rows.sort((a,b)=>a.i.renewal.localeCompare(b.i.renewal))
      else if(key==='reviews'||key==='overdue'||rating.value||owner.value){
        const order=byDate?(key==='reviews'||key==='overdue'?bucket(key,data):data.deadlines):data.risks
        const rank=new Map(order.map((r,n)=>[r.id,n]))
        const byRecord=(a,b)=>rank.get(a.id)-rank.get(b.id)
        rows.forEach(({records})=>records.sort(byRecord))
        rows.sort((a,b)=>byRecord(a.records[0],b.records[0]))
      }
      const scope=key==='reviews'?' · Due now or within 30 days':key==='renewals'?' · Next 90 days':''
      el('[data-register-count]').textContent=plural(rows.length,'supplier')+scope
      body.innerHTML=rows.map(({i,records})=>row(i,records)).join('')||'<p>No suppliers match this view. Reset to see all suppliers.</p>'
      body.querySelectorAll('[data-register-row]').forEach((node,n)=>{
        const {i,records}=rows[n]
        node.ontoggle=()=>{
          if(node.open&&!node.querySelector('.rk'))expand(node,i,records)
          else if(!node.open)node.querySelector('.rg-detail').replaceChildren()
        }
        if(i.id===changedSupplier||records.some(r=>r.id===savedRisk?.id)){
          node.open=true
          expand(node,i,records)
        }
      })
    }
    search.oninput=()=>draw()
    owner.onchange=rating.onchange=sort.onchange=()=>draw()
    el('[data-register-reset]').onclick=()=>{
      key='all'
      history.replaceState(null,'',path)
      search.value=owner.value=rating.value=''
      sort.value='priority'
      totals()
      draw()
      search.focus()
    }
    el('[data-risk-add]').onclick=()=>risks.editor(api,'add',{choices:choices(),done:saved})
    totals()
    draw(openLead)
    if(openLead)requestAnimationFrame(()=>{
      const selected=body.querySelector('[data-register-row][open] .rk-item')
      selected?.focus({preventScroll:true})
      selected?.closest('.rg-detail')?.scrollIntoView({block:'start',behavior:'instant'})
    })
  }
  window.registerView={home,mount}
})()
