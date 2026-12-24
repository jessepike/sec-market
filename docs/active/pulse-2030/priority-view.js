// A team's own dependency and residual exposure are distinct from the state of a task.
;(() => {
  'use strict'
  const options={
    criticality:['Unknown','Critical','Important','Standard'],
    rating:['Unknown','High','Moderate','Low']
  }
  const help={
    criticality:'What stops if you lose this supplier? Choose Critical if essential work would stop with no timely substitute, Important if a workaround would be costly, or Standard if you can switch readily.',
    rating:'Consider the likelihood and impact after safeguards in place today. Choose High for a credible major loss, Moderate for disruption you can contain, or Low for limited exposure.'
  }
  const labels={criticality:'Supplier criticality',rating:'Residual risk'}
  const levels=(field,item)=>options[field].map(value=>
    `<option ${value===item?.[field]?'selected':''}>${value}</option>`).join('')
  const supplierLevel=level=>!level||level==='Unknown'?'Criticality unknown':level+' supplier'
  const late=days=>Math.abs(days)+(days===-1?' day late':' days late')
  const dateOf=(date,d)=>d?date(d):'Unknown'
  function guidance(){
    return `<p>Higher residual risk comes first. When ratings match, the more critical supplier comes first. Deadlines break remaining ties. Unknowns need an assessment and stay outside the ranking.</p>`
  }
  function focus(data,{esc,date},quiet=false){
    if(!data?.open.length)return ''
    const r=data.lead
    if(!r)return `<section class="pr-missing"><strong>Priority unknown</strong> · Rate the open risks and set supplier criticality to compare them.
      <a href="#watchlists/register">Open register →</a></section>`
    const immediate=r.mitigationOverdue||r.needsReview
    const state=r.mitigationOverdue?'Mitigation '+late(r.mitigationDays):r.label
    const oldest=data.overdue[0]
    const alternative=oldest&&oldest.supplier!==r.supplier?
      `<p>${esc(oldest.name)} has the oldest overdue action (${late(oldest.mitigationDays)}). Its residual risk is ${esc(oldest.rating)} and its supplier criticality is ${esc(oldest.criticality)}.</p>`:''
    const why=`<details data-priority-why>
      <summary>Why first?</summary>
      <p><b>${esc(r.rating)} residual risk.</b> ${esc(r.ratingReason)}</p>
      <p><b>${esc(r.criticality)} supplier.</b> ${esc(r.criticalityReason)}</p>
      ${alternative}${guidance()}
      <p>${data.priority.length} of ${data.open.length} open risks have both ratings. These are your team’s judgments.</p>
    </details>`
    const next=r.mitigationDone?'Mitigation complete · Review '+dateOf(date,r.nextReview):
      r.needsReview?'Reassess the remaining risk with '+esc(r.owner)+'.':
        `<b>${esc(r.owner)}</b> · ${esc(r.plan)}`
    return `<section class="pr-lead" data-priority-home data-quiet="${quiet}" data-attention="${!!immediate}">
      <div class="pr-state">
        ${immediate?window.pulseOverlay.label({state:'yellow',label:state}):'<b>Highest rated open risk</b>'}
        <span>${esc(r.rating)} residual risk</span><span>${esc(r.criticality)} supplier</span>
      </div>
      <h2>${esc(r.name)} · ${esc(r.title)}</h2>
      <p>${next}</p>
      <a data-priority-open href="${esc(r.registerHref)}">${immediate?'Review risk':'View risk'} →</a>
      ${why}
    </section>`
  }
  function inline(r,{esc,date}){
    return `<div class="pr-values">
      <span>${esc(supplierLevel(r.criticality))}</span>
      <b>${esc(r.rating||'Unknown')} residual risk</b>
      ${r.status==='closed'?'':'<button type="button" data-rating-edit>Edit rating</button>'}
    </div>
    <details class="pr-reasons"><summary>Rating reasons</summary>
      <p><b>Residual risk · ${dateOf(date,r.ratingOn)}</b> · ${esc(r.ratingReason||'Unknown')}</p>
      <p><b>Supplier criticality · ${dateOf(date,r.criticalityOn)}</b> · ${esc(r.criticalityReason||'Unknown')}</p>
    </details>`
  }
  function supplier(i,{esc,date}){
    const history=i.criticalityHistory||[]
    return `<div class="pr-supplier">
      <span><b>${esc(i.name)}</b> · ${esc(supplierLevel(i.criticality))}</span>
      <button type="button" data-criticality-edit>Edit criticality</button>
      <details><summary>Why this level?${history.length?' · '+dateOf(date,i.criticalityOn):''}</summary>
        <p>${esc(i.criticalityReason||'No reason recorded.')}</p>
        ${history.length>1?`<ol>${history.slice(0,-1).reverse().map(h=>`<li>${dateOf(date,h.on)} · ${esc(h.criticality)} · ${esc(h.criticalityReason)}</li>`).join('')}</ol>`:''}
      </details>
    </div>`
  }
  function fields(field,item,esc){
    return `<label>${labels[field]}
      <select name="${field}">${levels(field,item)}</select>
    </label>
    <p class="pr-help">${help[field]}</p>
    <label>Reason for this assessment
      <textarea name="${field}Reason" rows="3" maxlength="1000">${esc(item?.[field+'Reason'])}</textarea>
    </label>`
  }
  function edit(field,item,{esc,panel,drawer},done){
    const critical=field==='criticality'
    panel(labels[field],`<form class="pr-form" id="${field}-form">
      <h2>${esc(item.name)}${critical?'':' · '+esc(item.title)}</h2>
      ${fields(field,item,esc)}
      <small>${critical?'Applies to every risk for this supplier on this watchlist.':'Applies to this risk only.'} Your change keeps the original acceptance and may reopen a renewal decision.</small>
      <p role="alert"></p>
      <div class="rk-actions"><button class="rk-button rk-primary" type="submit">Save ${field}</button>
      <button class="rk-button" type="button" data-close>Cancel</button></div>
    </form>`)
    const form=drawer.querySelector('.pr-form')
    form.onsubmit=e=>{
      e.preventDefault()
      const patch=Object.fromEntries(new FormData(form))
      const result=critical?window.residual.setCriticality(item.id,patch):window.residual.update(item.id,'rate',patch)
      if(result.error){
        form.querySelector('[role=alert]').textContent=result.error
        return
      }
      drawer.close()
      done(result.item)
    }
    form.querySelector('select').focus({preventScroll:true})
    drawer.scrollTop=0
  }
  function brief(item){
    return ['Supplier criticality · '+(item.criticality||'Unknown')+' · '+(item.criticalityOn||'Unknown'),
      item.criticalityReason||'Reason unknown',
      'Residual risk · '+(item.rating||'Unknown')+' · '+(item.ratingOn||'Unknown'),
      item.ratingReason||'Reason unknown']
  }
  window.priorityView={focus,supplierLevel,fields,inline,edit,supplier,brief}
})()
