// Private, active watchlist only. Review and mitigation counts describe risks.
// A renewal belongs to one supplier regardless of the number of open risks.
;(() => {
  'use strict'
  const watch=window.pulseWatch
  const order=(key)=>(a,b)=>(a[key]||'9999').localeCompare(b[key]||'9999')||a.name.localeCompare(b.name)
  const compare=(a,b)=>a.rank-b.rank||order('next')(a,b)
  const project=risks=>{
    const open=risks.filter(r=>r.status!=='closed')
    const closed=risks.filter(r=>r.status==='closed')
    const overdue=open.filter(r=>r.mitigationOverdue).sort(order('mitigationDue'))
    const reviews=open.filter(r=>r.upcoming).sort(order('nextReview'))
    const due=open.filter(r=>r.needsReview).sort(order('nextReview'))
    return {risks,open,closed,overdue,reviews,due}
  }
  window.riskRegister=()=>{
    const list=watch.active()
    if(!list)return null
    const choices=window.residual.choices()
    if(!choices.length)return null
    const today=watch.localDay()
    const risks=window.residual.list(null,today).map(r=>{
      const reviewDays=r.nextReview?(Date.parse(r.nextReview)-Date.parse(today))/86400000:null
      const upcoming=!r.needsReview&&reviewDays>0&&reviewDays<=30
      const next=r.mitigationOverdue?r.mitigationDue:r.nextReview
      const rank=r.mitigationOverdue?0:r.needsReview?1:upcoming?2:r.status==='closed'?5:3
      return {...r,reviewDays,upcoming,next,rank}
    }).sort(compare)
    const items=watch.renewals(list,today).map(({id,date,days,plan,bucket})=>{
      const choice=choices.find(c=>c.id===id)
      const rows=project(risks.filter(r=>r.supplier===id))
      const lead=rows.risks[0]
      const linked=!!window.diligenceState.forSupplier(id)
      const href=stage=>linked?'#diligence/pro/'+stage+'/review/'+encodeURIComponent(id):'#watchlists/renewals'
      return {id,name:choice.name,...rows,rank:lead?.rank??4,next:lead?.next||plan?.by||date,
        renewal:date||null,daysLeft:days,noticeBy:plan?.by||null,auto:plan?.auto||'unknown',
        scheduled:bucket==='upcoming',renewHref:href('renew'),monitorHref:href('monitor')}
    }).sort(compare)
    const renewals=items.filter(i=>i.scheduled).sort(order('renewal'))
    const owners=[...new Set(risks.map(r=>r.owner))].sort()
    return {today,items,...project(risks),owners,renewals}
  }
})()
