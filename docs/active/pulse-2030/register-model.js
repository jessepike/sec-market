// Private, active watchlist only. Review and mitigation counts describe risks.
// A renewal belongs to one supplier regardless of the number of open risks.
;(() => {
  'use strict'
  const watch=window.pulseWatch
  const {deadline,priority,classification}=window.residual
  const order=key=>(a,b)=>(a[key]||'9999').localeCompare(b[key]||'9999')||a.name.localeCompare(b.name)
  const project=risks=>{
    const open=risks.filter(r=>r.status!=='closed')
    const closed=risks.filter(r=>r.status==='closed')
    const overdue=open.filter(r=>r.mitigationOverdue).sort(order('mitigationDue'))
    const reviews=open.filter(r=>r.upcoming).sort(order('nextReview'))
    const due=open.filter(r=>r.needsReview).sort(order('nextReview'))
    const assessed=open.filter(r=>!r.missing)
    const unknown=open.filter(r=>r.missing)
    const unassessed=open.filter(r=>r.rating==='Unknown')
    const high=open.filter(r=>r.rating==='High')
    return {risks,open,closed,overdue,reviews,due,unknown,unassessed,high,priority:assessed,lead:assessed[0]||null}
  }
  const compare=(a,b)=>a.lead&&b.lead?priority(a.lead,b.lead):
    Number(!!b.lead)-Number(!!a.lead)||deadline(a,b)
  window.riskRegister=()=>{
    const list=watch.active()
    if(!list)return null
    const choices=window.residual.choices()
    if(!choices.length)return null
    const today=watch.localDay()
    // Do not place potentially sensitive supplier or risk IDs in the URL.
    const risks=window.residual.list(null,today)
    const summary=project(risks)
    if(summary.lead)summary.lead.registerHref='#watchlists/register/priority'
    const items=watch.renewals(list,today).map(({id,date,days,plan,bucket})=>{
      const choice=choices.find(c=>c.id===id)
      const rows=project(risks.filter(r=>r.supplier===id))
      const first=rows.risks.slice().sort(deadline)[0]
      const linked=!!window.diligenceState.forSupplier(id)
      const href=stage=>linked?'#diligence/pro/'+stage+'/review/'+encodeURIComponent(id):'#watchlists/renewals'
      return {id,name:choice.name,...classification(choice),...rows,rank:first?.rank??4,next:first?.next||plan?.by||date,
        renewal:date||null,daysLeft:days,noticeBy:plan?.by||null,auto:plan?.auto||'unknown',
        scheduled:bucket==='upcoming',renewHref:href('renew'),monitorHref:href('monitor')}
    }).sort(compare)
    const deadlines=risks.slice().sort(deadline)
    const deadlineItems=items.map(i=>({...i,risks:i.risks.slice().sort(deadline)})).sort(deadline)
    const unclassified=items.filter(i=>i.criticality==='Unknown')
    const renewals=items.filter(i=>i.scheduled).sort(order('renewal'))
    const owners=[...new Set(risks.map(r=>r.owner))].sort()
    return {today,items,...summary,owners,renewals,unclassified,deadlines,deadlineItems}
  }
})()
