/* One private register, read through the same projection in Watchlists, Monitor and Renew.
   The public snapshot, search results and agent handoff never receive these records. */
;(() => {
  'use strict'
  const model=window.residual
  const labels={
    add:'Record risk',handoff:'Track remaining risk',update:'Update mitigation',
    review:'Reassess risk',close:'Close risk',reopen:'Reopen risk'
  }
  const actions={add:'Save risk',handoff:'Save risk',update:'Save update',review:'Record acceptance',close:'Close risk',reopen:'Reopen risk'}
  const active=r=>r.status!=='closed'
  const due=r=>r.needsReview
  const demo=()=>window.pulseSample?.mode==='risks'
  const button=(kind,primary=false)=>`<button type="button" data-risk-${kind} class="rk-button${primary?' rk-primary':''}">${labels[kind]}</button>`
  const count=n=>n+' day'+(n===1?'':'s')
  const signed=r=>Number.isInteger(r.days)&&Number.isInteger(r.need)
  const gap=r=>`${count(r.days)} signed · ${count(r.need)} needed${r.gap&&!r.title.includes(count(r.gap))?' · '+count(r.gap)+' short':''}`
  const flag=r=>window.pulseOverlay.label({state:r.state,label:r.label})
  const note=()=>window.pulseSample?.enabled?'Changes reset on replay or reload.':'Private to this browser. Use sample information only.'
  const getDate=(d,date)=>d?date(d):'Unknown'
  const link=(url,kind,text,esc)=>url?`<a data-risk-${kind} href="${esc(url)}">${text}</a>`:''
  function calendar(r,date,next){
    const stamp=d=>getDate(d,date)
    const review=r.nextReview
    const days=(Date.parse(r.noticeBy)-Date.parse(review))/86400000
    return `<aside class="rk-calendar" aria-label="Contract milestones">
      <ol>${[[active(r)?'Review risk':'Risk closed',active(r)?review:r.history.at(-1)?.on],
              ['Notice by',r.noticeBy],['Renewal',r.renewal]].map(([label,d])=>
        `<li><span>${label}</span><b>${stamp(d)}</b></li>`).join('')}</ol>
      <div class="rk-interval">${active(r)&&days>0?`<span>${count(days)} before notice</span>`:''}${next}</div>
    </aside>`
  }
  function record(r,api,mode){
    const {esc,date}=api
    const stamp=d=>getDate(d,date)
    const summary=signed(r)?`<p class="rk-gap">${gap(r)}</p>`:''
    const watch=mode==='watch'
    const recordLink=link(r.sourceHref,'source','View redline',esc)
    const next=mode==='renew'?'<a href="#watchlists" data-risk-watch>Open watchlist</a>':
      link(r.renewHref,'renew','Review renewal →',esc)
    const action=active(r)?(r.mitigationOverdue?button('update',true)+button('review'):button('review',due(r))+button('update')):button('reopen')
    const mitigation=r.mitigationDone?'Completed '+stamp(r.completedOn):r.mitigationDue?'Due '+stamp(r.mitigationDue):'Due date unknown'
    const actionNames={rate:'Residual risk rated',accept:'Risk accepted',progress:'Mitigation updated',review:'Risk accepted again',close:'Risk closed',reopen:'Risk reopened'}
    const history=`<details data-risk-history><summary>Evidence and history · ${stamp(r.history.at(-1)?.on)}</summary>
      <p><b>Signed ${stamp(r.signedOn)}</b> · ${esc(r.source)}</p>
      ${r.evidence?`<p><b>Latest evidence</b> · ${esc(r.evidence)}</p>`:''}
      ${r.final?`<details><summary>Signed wording</summary><p>${esc(r.final)}</p></details>`:''}
      <ol>${r.history.slice().reverse().map(h=>`<li>
        <strong>${stamp(h.on)} · ${esc(actionNames[h.action]||h.action)}</strong>
        ${h.note?`<p>${esc(h.note)}</p>`:''}
        <details><summary>Record at this step</summary>
          ${[['Accepted by',h.acceptedBy],['Reason',h.reason],['Residual risk',h.rating],['Rating reason',h.ratingReason],['Owner',h.owner],['Mitigation',h.plan],['Due',h.mitigationDue&&stamp(h.mitigationDue)],['Completed',h.completedOn&&stamp(h.completedOn)],['Progress',h.progress],['Evidence',h.evidence],['Review',h.reviewOn?stamp(h.reviewOn):'']].filter(([,v])=>v).map(([k,v])=>`<p><b>${k}</b> · ${esc(v)}</p>`).join('')}
        </details>
      </li>`).join('')}</ol>
    </details>`
    return `<article class="rk-item${r.mitigationOverdue?' rk-overdue':''}" data-risk-item="${esc(r.id)}" data-status="${r.status}" tabindex="-1">
      <div class="rk-top">
        <div class="rk-prompt">
          <div class="rk-state">${flag(r)} <span>${esc(r.name)}</span></div>
          <h3>${esc(r.title)}</h3>${summary}
          ${window.priorityView.inline(r,api)}
          ${active(r)?`<p class="rk-progress">${esc(r.progress||'No mitigation update recorded.')}</p>`:`<p>${esc(r.history.at(-1)?.note)}</p>`}
          ${r.status==='changed'?'<p>Check the agreement, owner and mitigation plan before accepting this risk again.</p>':''}
          <div class="rk-actions">${action}</div>
        </div>
        ${watch?calendar(r,date,next):`<div class="rk-review"><b>${active(r)?'Review by '+stamp(r.nextReview):'Closed'}</b>${active(r)&&r.noticeBy?`<span>Notice by ${stamp(r.noticeBy)}</span>`:''}</div>`}
      </div>
      <div class="rk-people">
        <div><span>Mitigation owner</span><b>${esc(r.owner)}</b><p>${esc(r.plan)}</p><span class="rk-due">${r.mitigationOverdue?window.pulseOverlay.label({state:'yellow',label:'Overdue since '+stamp(r.mitigationDue)}):mitigation}</span></div>
        <div><span>Accepted ${stamp(r.acceptedOn)}</span><b>${esc(r.acceptedBy)}</b><p>${esc(r.reason)}</p></div>
      </div>
      <div class="rk-footer">${history}<nav aria-label="Risk actions">
        ${active(r)?button('close'):''}${recordLink}
        ${watch?link(r.monitorHref,'monitor','Monitor supplier',esc):mode==='monitor'?'<a href="#watchlists" data-risk-watch>Open watchlist</a>':''}
        ${watch?'':next}</nav>
      </div>
    </article>`
  }

  function area(api,{mode='watch',items=model.list(),choices=model.choices(),message='',profile=null}={}){
    if(!items.length&&!choices.length)return ''
    const open=items.filter(active)
    const others=items.slice(1)
    const render=r=>record(r,api,mode)
    return `<section class="rk" data-risk-list aria-label="Residual risks">
      <header class="rk-head">
        <h2>${mode==='renew'?'Risks before renewal':'Residual risks'}<span>${open.length} open</span></h2>
        ${choices.length?button('add'):''}
      </header>
      <div class="rk-message" role="status">${api.esc(message)}</div>
      ${!items.length&&profile?`<p data-risk-profile><b>${api.esc(window.priorityView.supplierLevel(profile.criticality))}</b>${profile.criticalityReason?' · '+api.esc(profile.criticalityReason):''}</p>`:''}
      ${items.length?render(items[0]):'<p>Track an exception after signing and set a date to review it.</p>'}
      ${others.map(r=>`<details class="rk-extra"><summary>${flag(r)} <span>${api.esc(r.name)} · ${api.esc(r.title)}</span></summary>${render(r)}</details>`).join('')}
    </section>`
  }
  function editor(api,kind,{item:r,line,state,choices,done}){
    const {panel,drawer,esc,date}=api
    const create=['add','handoff'].includes(kind)
    const review=kind==='review'
    const update=kind==='update'
    const selected=choices?.[0]
    const today=model.today(line?.supplier||r?.supplier||selected?.id)
    const field=(key,title,value='',type='text',optional=false)=>`<label>${title}${optional?' (optional)':''}
      ${type==='area'?`<textarea name="${key}" maxlength="1000" rows="2" ${optional?'':'required'}>${esc(value)}</textarea>`:
        `<input name="${key}" type="${type}" value="${esc(value)}" maxlength="200" ${optional?'':'required'}>`}
    </label>`
    const confirm=`<label class="rk-confirm"><input type="checkbox" name="confirmed" required>
      <span>I checked the signed agreement${line?' and it matches this wording':''}.</span></label>`
    panel(labels[kind],`<form id="risk-form">
      ${kind==='add'?`<label>Supplier<select name="supplier">${choices.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>`:''}
      ${r?`<h2>${esc(r.title)}</h2><p>${esc(r.name)} · ${date(today)}</p>`:''}
      ${line?`<p><b>${esc(line.title)}</b></p><p>${esc(line.final)}</p>`:''}
      ${create?field('title','What risk remains?',line?.title)+field('source','Signed document and section')+
        field('signedOn','Signed on','','date')+confirm:''}
      ${review?`<p><b>${esc(r.owner)}</b> · ${esc(r.plan)}</p>
        <p>${esc(r.progress||'Progress unknown.')}</p><p>Evidence · ${esc(r.evidence||'Unknown')}</p>
        <p>Record a new acceptance only if the risk still applies. If it’s resolved, use Close risk on the watchlist.</p>`:''}
      ${!create&&!update?field('note',review?'What did you verify?':kind==='close'?'Why is this resolved?':'Why reopen this risk?','','area'):''}
      ${create||review?field('acceptedBy','Who accepted this risk?')+(create?field('acceptedOn','Accepted on',today,'date'):'')+
        field('reason','Why was it accepted?','','area'):''}
      ${create||review?window.priorityView.fields('rating',r,esc):''}
      ${create||update?field('owner','Mitigation owner',r?.owner)+field('plan','How will you limit the risk?',r?.plan,'area')+
        field('mitigationDue','Mitigation due date',r?.mitigationDue,'date',true)+
        field('progress','Latest progress',r?.progress,'area',true):''}
      ${create||update||kind==='close'?field('evidence',kind==='close'?'Evidence of resolution':'Evidence reference',update?r?.evidence:'','text',kind!=='close'):''}
      ${create||update?`<label class="rk-confirm"><input type="checkbox" name="mitigationDone" ${r?.mitigationDone?'checked':''}>
        <span>Mark mitigation complete with new evidence. The risk stays open.</span></label>`:''}
      ${create||review?field('reviewOn','Next risk review'+(review&&r.noticeBy?' · Before notice on '+date(r.noticeBy):''),'','date'):''}
      <small>${note()} No notice or approval is sent.</small>
      <p role="alert"></p><div class="rk-actions"><button type="submit" class="rk-button rk-primary">${actions[kind]}</button>
        <button type="button" class="rk-button" data-close>Cancel</button></div>
    </form>`)
    const form=drawer.querySelector('#risk-form')
    if(update&&!r.mitigationDone)form.elements.mitigationDone.onchange=e=>{
      const field=form.elements.evidence
      if(e.target.checked&&field.value===r.evidence){
        field.value=''
        field.placeholder='Enter completion evidence'
        field.focus()
      }else if(!e.target.checked&&!field.value){
        field.value=r.evidence||''
        field.placeholder=''
      }
    }
    form.onsubmit=e=>{
      e.preventDefault()
      const patch=Object.fromEntries(new FormData(form))
      if(create||update)patch.mitigationDone=form.elements.mitigationDone.checked
      if(create)patch.confirmed=form.elements.confirmed.checked
      if(update&&patch.mitigationDone&&!r.mitigationDone&&patch.progress===r.progress)
        patch.progress='Mitigation completed on '+date(today)+'.'
      const result=kind==='handoff'?model.fromRedline(state,line,patch):
        kind==='add'?model.add(choices.find(c=>c.id===patch.supplier),patch):
          model.update(r.id,update?'progress':kind,patch)
      if(result.error){
        const error=form.querySelector('[role=alert]')
        error.textContent=result.error
        error.scrollIntoView({block:'nearest'})
        return
      }
      drawer.close()
      done(result.item)
    }
    form.querySelector('input,select,textarea').focus({preventScroll:true})
    drawer.scrollTop=0
  }
  function wire(host,api,{items=model.list(),choices=model.choices(),refresh}={}){
    const area=host.querySelector('[data-risk-list]')
    if(!area)return
    area.onclick=e=>{
      const button=e.target.closest('button')
      if(!button)return
      const kind=Object.keys(labels).find(k=>button.hasAttribute('data-risk-'+k))
      const id=button.closest('[data-risk-item]')?.dataset.riskItem
      const item=items.find(r=>r.id===id)
      if(!kind&&!button.hasAttribute('data-rating-edit'))return
      function done(saved){
        refresh(saved)
        const row=[...host.querySelectorAll('[data-risk-item]')].find(n=>n.dataset.riskItem===saved.id)
        if(!row)return
        if(row.closest('.rk-extra'))row.closest('.rk-extra').open=true
        host.querySelector('.rk-message').textContent='Risk record updated. '+note()
        row.focus({preventScroll:true})
        row.scrollIntoView({block:'nearest'})
      }
      if(!kind)return window.priorityView.edit('rating',item,api,done)
      editor(api,kind,{item,choices,done})
    }
  }
  function watch(host,api){
    const render=()=>{
      host.innerHTML=`<div class="rk-watch">
        <div class="rk-kicker">Pro · Watchlists</div><h1>Signed agreements</h1>
        ${area(api)}
        <p class="rk-caption">Fictional agreement · ${note()} No notices are sent.</p>
      </div>`
      wire(host,api,{refresh:render})
    }
    render()
  }
  function brief(items){
    return items.flatMap(r=>['',r.name+' · '+r.title+' · '+r.label,
      'Signed '+r.signedOn+' · '+r.source,...(signed(r)?[gap(r)]:[]),
      ...window.priorityView.brief(r),
      'Risk accepted by '+r.acceptedBy+' on '+r.acceptedOn+' · '+r.reason,
      'Mitigation · '+r.owner+' · '+r.plan,
      'Mitigation due · '+(r.mitigationDue||'Unknown')+' · '+(r.mitigationDone?'Completed '+(r.completedOn||'Unknown'):r.mitigationOverdue?'Overdue':'Incomplete'),
      'Progress · '+(r.progress||'Unknown'),
      'Evidence · '+(r.evidence||'Unknown'),
      active(r)?'Next review · '+(r.nextReview||'Unknown'):'Closed',
      ...r.history.map(h=>[h.on,h.action,h.note].filter(Boolean).join(' · '))])
  }
  window.riskView={area,record,wire,watch,editor,brief,active,due,demo}
})()
