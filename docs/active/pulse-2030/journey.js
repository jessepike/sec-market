// Keep the decision with its shortlist. Only an explicit choice creates a public
// supplier watchlist. The fictional A/B case never enters the supplier catalog.
;(() => {
  'use strict'
  const key='pulse-2030-diligence-v1'
  const storage=()=>window.pulseSample?.storage||window.localStorage
  const copy=value=>JSON.parse(JSON.stringify(value))
  const store=window.pulseWatch
  const valid=new Set(D.companies.map(c=>c.id))
  const scope=ids=>[...ids].sort().join('/')
  const privateFields=['terms','tasks','redlines','need','rationale','reviewedAt','followups','renewalReview','risks']
  // A signed record survives choosing a different supplier on the same shortlist.
  const recordKey=r=>scope(r.ids)+(r.risks?.length?'#'+r.id+'#'+(r.watchId||''):'')
  const records=new Map()
  let recent
  try {
    const data=JSON.parse(storage().getItem(key))
    for(const r of data?.records||[]) {
      if(!Array.isArray(r.ids)||(r.ids.length<2&&!r.risks?.length)||r.ids.length>4||!r.ids.includes(r.id))continue
      if(!r.ids.every(id=>valid.has(id))&&scope(r.ids)!=='sample-a/sample-b')continue
      records.set(recordKey(r),r)
    }
    recent=data?.recent
  }catch{/* An unavailable browser store still allows a review in this tab. */}
  const linked=r=>!r.sessionOnly&&r.watchId&&store.all().find(l=>l.id===r.watchId&&l.ids.includes(r.id))
  function current(group){
    if(!records.has(group))return null
    const r=copy(records.get(group))
    const list=linked(r)
    if(list){
      // A watchlist edit supersedes the calendar copied into the original review.
      Object.assign(r,{renewal:list.renewals[r.id]||'',auto:'unknown',notice:null,leads:[],basis:'notice'},list.contracts[r.id])
    }else if(r.watchId){
      r.watchId=null
      r.watchRemoved=true
    }
    return r
  }
  const resume=()=>current(recent)
  const signedChoices=()=>[...records.keys()].map(current).filter(r=>r?.risks?.length)
  function persist(r,replace=recordKey(r)){
    if(r.sessionOnly)return false
    try {
      const data=JSON.parse(storage().getItem(key))
      const group=recordKey(r)
      const others=(data?.records||[]).filter(x=>Array.isArray(x.ids)&&![replace,group].includes(recordKey(x))&&!x.sessionOnly)
      const content=JSON.stringify({records:[...others,r],recent:group})
      storage().setItem(key,content)
      return storage().getItem(key)===content
    }catch{return false}
  }
  function saveRisks(choice,risks){
    if(!choice.pro||choice.sessionOnly||!choice.ids.includes(choice.id)||!risks.length)return false
    const group=recordKey(choice)
    const previous=current(group)
    const same=previous?.id===choice.id&&previous.watchId===choice.watchId
    const r={...(same?previous:choice),risks}
    const next=recordKey(r)
    if(!persist(r,same?group:next))return false
    if(same&&next!==group)records.delete(group)
    records.set(next,copy(r))
    recent=next
    return true
  }
  const count=n=>n+' day'+(n===1?'':'s')
  const known=n=>Number.isInteger(n)&&n>=0
  const delta=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
  // Use this same snapshot for the home decision, Monitor, Renew and the brief.
  const questionKey=q=>JSON.stringify([q.ask,q.owner,q.due])
  function model({choice:c,sample,pro,today}){
    const id=c.id
    const change=id==='sample-a'?{
      title:'The support lead changes July 1.',
      source:'Fictional customer letter',
      then:'The April 12 update kept the existing lead through September.',
      ask:'Who owns escalations during the support handover?',
    }:{
      title:'The lender committed $5M toward the $18M debt maturity.',
      source:'Fictional financing update',
      then:'The annual report showed $9M cash and $18M due within a year.',
      ask:'How will the supplier fund the rest of the debt coming due?',
    }
    const events=sample?[{...change,date:'2027-06-08'}]:store.events({ids:[id]}).map(e=>{
      const item=e.items.find(i=>i.company===id)||e.items[0]
      return {date:e.date,title:e.title,source:item?.source||'Source',url:item?.url||e.url}
    }).sort((a,b)=>b.date.localeCompare(a.date))
    const plan=store.plan(c.renewal,c,today)
    const list=c.watchId?store.all().find(l=>l.id===c.watchId&&l.ids.includes(id)):null
    const m={c,plan,list,events,change,days:plan?delta(plan.date,today):null}
    if(!pro)return m
    const risks=window.residual?.list(c,today)||[]
    const signed=risks.filter(r=>r.topic==='exit'&&r.final).sort((a,b)=>b.signedOn.localeCompare(a.signedOn))[0]
    const t={...c.terms?.[id]}
    if(signed)Object.assign(t,{days:signed.days,exit:signed.final,exitRef:signed.source,exitQuote:signed.final})
    const gap=known(t.days)&&known(c.need)?t.days-c.need:null
    const fit=gap===null?'Exit window unknown':gap<0?count(-gap)+' short':gap?count(gap)+' to spare':'Exact match'
    const tasks=(c.tasks||[]).filter(q=>q.ask&&(!q.supplier||q.supplier===id))
    if(sample||(!tasks.length&&!c.portfolio))tasks.unshift({ask:sample?change.ask:'Who will confirm ongoing support and the notice process?',owner:'',due:'',suggested:true})
    const questions=tasks.map(q=>{
      const key=questionKey(q)
      const saved=c.followups?.[key]
      return {...q,key,owner:saved?.owner||q.owner,answer:saved?.note||'',done:saved?.status==='answered'&&!!saved.note,updated:saved?.updated}
    })
    const facts=[id,plan?.date,plan?.auto,plan?.notice,t,c.need,c.rationale,questions,events]
    const profile=window.residual?.classification(c)
    if(profile?.criticalityHistory.length)facts.push([profile.criticality,profile.criticalityReason,profile.criticalityHistory.length])
    if(risks.length)facts.push(risks.map(r=>[r.id,r.history.length,r.status,r.nextReview,
      ...(r.mitigationDue?[r.mitigationDue,r.mitigationOverdue]:[]),...(r.ratingOn?[r.rating,r.ratingReason]:[])]))
    const reviewKey=JSON.stringify(facts)
    const review=c.renewalReview
    return {...m,...profile,t,signedExit:!!signed,risks,gap,fit,questions,reviewKey,review,stale:!!review&&review.reviewKey!==reviewKey}
  }

  // Match the chosen supplier AND the active list. A different review for the
  // same supplier must never open just because it happened to be edited last.
  function reviewIndex(list){
    const index=new Map()
    for(const [group,r] of records){
      if(!r.pro||r.watchId!==list.id||r.sessionOnly||!list.ids.includes(r.id))continue
      if(!index.has(r.id)||group===recent)index.set(r.id,group)
    }
    return index
  }
  function forSupplier(id){
    const list=store.active()
    const group=list&&reviewIndex(list).get(id)
    return group?current(group):null
  }

  function details(choice,today,href){
    const {t,gap,questions,review,stale,risks,criticality}=model({choice,pro:true,sample:false,today})
    const followups=questions.flatMap(({owner,due,ask,done},index)=>done?[]:[{
      id:choice.id,owner,due,ask,overdue:!!due&&due<today,href:href+'/followup/'+index
    }])
    return {
      id:choice.id,watchId:choice.watchId,need:choice.need??null,days:t.days??null,gap,followups,risks,criticality,
      decision:review?.decision||'pending',reason:review?.reason||'',recorded:!!review,stale,
      href,followupHref:followups[0]?.href||href,fictional:!!window.pulseSample?.enabled
    }
  }
  function summary(record){
    if(!record?.pro||!record.watchId||record.watchId!==store.active()?.id)return null
    const choice=current(recordKey(record))
    if(!choice?.pro||choice.watchId!==record.watchId||choice.id!==record.id)return null
    const href='#diligence/pro/renew/resume'
    return {...details(choice,store.localDay(),href),followupHref:href+'/followup'}
  }

  // A deadline can precede the renewal by months. Use the former to order
  // decisions, the latter for the 90-day calendar. Recording is never delivery.
  function portfolio(list){
    const active=store.active()
    if(!active||list?.id!==active.id)return null
    const index=reviewIndex(active)
    if(index.size<2&&!(window.pulseSample?.drafts&&active.id==='sample-portfolio'))return null
    const today=store.localDay()
    const items=store.renewals(active,today).map(({id,date,days,plan})=>{
      const choice=index.has(id)?current(index.get(id)):null
      const review=choice?details(choice,today,'#diligence/pro/renew/review/'+encodeURIComponent(id)):
        {id,watchId:active.id,gap:null,need:null,days:null,recorded:false,stale:false,
          followups:[],decision:'pending',reason:'',href:'#watchlists/renewals',fictional:!!window.pulseSample?.enabled}
      const daysToTarget=plan?.noticeLeft??days
      const pending=!!choice&&days!==null&&days>=0&&daysToTarget<=90&&
        (review.stale||!review.recorded||review.decision==='pending')
      const scheduled=days!==null&&days>=0&&days<=90
      return {...review,name:D.companies.find(c=>c.id===id).name,linked:!!choice,paused:active.paused,pending,scheduled,
        renewal:date||null,daysLeft:days,auto:plan?.auto||'unknown',leads:plan?.leads||[],
        notice:plan?.notice??null,noticeBy:plan?.by||null,noticeLeft:plan?.noticeLeft??null,
        target:plan?.by||date||null,daysToTarget}
    })
    items.sort((a,b)=>Number(b.pending)-Number(a.pending)||(a.daysToTarget??Infinity)-(b.daysToTarget??Infinity)||a.name.localeCompare(b.name))
    const decisions=items.filter(item=>item.pending)
    const renewals=items.filter(item=>item.scheduled).sort((a,b)=>a.daysLeft-b.daysLeft)
    const followups=items.flatMap(item=>item.followups.map(task=>({...task,name:item.name})))
      .sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.name.localeCompare(b.name))
    // A recorded decision covers the review, never proof of notice or delivery.
    // A missing date, a stale answer or an unanswered notice blocks a quiet visit.
    const caughtUp=!!items.length&&!active.paused&&!decisions.length&&!followups.length&&
      items.every(i=>i.linked&&!i.stale&&i.criticality!=='Unknown'&&
        !i.risks?.some(r=>r.needsReview||r.mitigationOverdue||(!r.closed&&r.missing))&&i.renewal&&i.daysLeft>=0&&
        (i.auto==='no'||(i.noticeBy&&i.noticeLeft>=0&&(i.noticeLeft>90||i.decision==='renew'))))
    const nextDecision=items.find(i=>i.linked&&i.daysToTarget>90&&
      (!i.recorded||i.stale||i.decision==='pending'))||null
    return {items,today,decisions,renewals,followups,caughtUp,nextDecision}
  }

  // This exercise shares the existing sample calendar, never a real supplier's terms.
  if(window.pulseSample?.mode==='pro'){
    const list=store.active()
    if(list?.id==='sample-core'){
      const id='okta',ids=[id,'sailpoint']
      const notice=list.contracts[id]
      const dates={renewal:list.renewals[id],auto:notice.auto,notice:notice.notice}
      const draft={
        id,ids,watchId:list.id,pro:true,need:45,...dates,leads:notice.leads,basis:notice.basis,
        rationale:'Maintain access to records throughout the migration.',
        terms:{
          [id]:{...dates,days:30,exit:'Read-only export access after the agreement ends.',
            exitRef:'Fictional draft §12',exitQuote:'30 calendar days to export records',
            renewalRef:'Fictional draft §6'},
          sailpoint:{}
        },
        tasks:[{supplier:id,owner:'Procurement',due:'2026-12-28',ask:'Request 15 more days of migration access.'}]
      }
      recent=scope(ids)
      records.set(recent,draft)
    }
  }
  const fixtures=window.pulseSample?.drafts
  // Build these choices after the risk projection exists. An already recorded
  // renewal then covers the same facts that Monitor and Renew will display.
  if(fixtures)window.pulseSample.seedPortfolio=makeRisks=>{
    const list=store.active(),today=store.localDay()
    const quiet=window.pulseSample.mode==='quiet'
    if(quiet){
      // Seed read history once, using exactly the same IDs as the inbox.
      const {unread}=window.pulseOverlay.derive({kind:'watch',list,screen:'home'})
      store.save({...list,read:unread.map(alert=>alert.id)})
    }
    for(const {id,peer,days,need,tasks,outcome,answers,risks} of fixtures){
      const ids=[id,peer]
      const dates={renewal:list.renewals[id],...list.contracts[id]}
      const draft={id,ids,portfolio:true,watchId:list.id,pro:true,need,tasks,...dates,
        rationale:'Keep export access available throughout the migration.',
        terms:{[id]:{...dates,days,exit:'Read-only access to export records after the term ends.',
          exitRef:'Fictional draft §12',renewalRef:'Fictional draft §6'},[peer]:{}}}
      if(answers)draft.followups=Object.fromEntries(tasks.map((q,n)=>[questionKey(q),
        {owner:q.owner,status:'answered',note:answers[n],updated:today}]))
      if(risks.length)draft.risks=makeRisks(draft,risks)
      records.set(recordKey(draft),draft)
      if(outcome){
        const [decision,reason,status]=outcome
        const choice=status==='stale'?{...draft,need:30}:draft
        const {reviewKey}=model({choice,today,pro:true,sample:false})
        draft.renewalReview={decision,reason,reviewKey,updated:quiet?today:'2026-12-14'}
        if(risks.length)draft.renewalReview.riskAcknowledged=true
      }
    }
    recent=records.keys().next().value
    window.pulseSample.storage.setItem(key,JSON.stringify({records:[...records.values()],recent}))
  }

  function open({suppliers,stage,sample,pro,onFailure,reviewId,sampleId}){
    const ids=suppliers.map(c=>c.id)
    const shortlist=scope(ids)
    const active=store.active()
    const linkedGroup=reviewId&&active&&reviewIndex(active).get(reviewId)
    const signed=sampleId&&signedChoices().find(r=>r.id===sampleId)
    const last=resume()
    let group=linkedGroup||(signed&&recordKey(signed))||(last&&scope(last.ids)===shortlist?recent:shortlist)
    if(!records.has(group))group=[...records.keys()].find(k=>k.startsWith(shortlist+'#'))||shortlist
    const today=sample?(['monitor','renew'].includes(stage)?'2027-06-15':'2027-05-03'):store.localDay()
    const href=(target,paid=pro)=>{
      const suffix=reviewId?'/review/'+encodeURIComponent(reviewId):
        sample&&journey.choice?.risks?.length?'/'+journey.choice.id:
        paid&&!sample&&['decide','brief','import','redlines'].includes(target)?'/'+ids.map(encodeURIComponent).join('/'):''
      return '#diligence/'+(paid?'pro/':'free/')+target+suffix
    }
    const journey={suppliers,stage,sample,pro,today,href,choice:null,choose,save}
    function visible(record){
      if(!record)return null
      const r=copy(record)
      if(!pro)for(const key of privateFields)delete r[key]
      return r
    }
    journey.choice=visible(current(group))

    function remember(r){
      group=recordKey(r)
      records.set(group,copy(r))
      recent=group
      journey.choice=visible(r)
    }
    function setDates(r,list){
      const id=r.id
      const updated=store.save({...list,renewals:{...list.renewals,[id]:r.renewal},
        contracts:{...list.contracts,[id]:{auto:r.auto,notice:r.notice,leads:r.leads,basis:r.basis}}})
      r.watchId=updated.id
      r.watchRemoved=false
      return store.persistent()
    }
    function save(changes){
      // The first risk moves the choice to a supplier-specific key while the
      // calendar and renewal forms can stay open on the same screen.
      if(!records.has(group)&&journey.choice){
        const c=journey.choice
        const signed=signedChoices().find(r=>scope(r.ids)===shortlist&&r.id===c.id&&r.watchId===c.watchId)
        if(signed)group=recordKey(signed)
      }
      const r=current(group)
      if(!r)return false
      const list=!r.sessionOnly&&linked(r)
      for(const field of ['auto','notice','renewal','leads','basis',...(pro?['followups','renewalReview']:[])]){
        if(Object.hasOwn(changes,field))r[field]=changes[field]
      }
      const datesChanged=['renewal','auto','notice','leads','basis'].some(k=>Object.hasOwn(changes,k))
      const listSaved=!datesChanged||!list||setDates(r,list)
      remember(r)
      return listSaved&&persist(r)
    }
    function choose(id,details,sessionOnly=false){
      if(!ids.includes(id))return false
      const previous=signedChoices().find(r=>scope(r.ids)===shortlist&&r.id===id&&
        (sample||r.watchId===store.active()?.id))||current(group)
      const same=previous?.id===id
      // Reconfirming the same supplier in Free edits the calendar, not the
      // review tier. The Free view still receives only the public fields.
      const record={...(same?previous:{}),id,ids,pro:pro||!!(same&&previous.pro),sessionOnly,
        renewal:details.renewal||'',auto:details.auto||'unknown',notice:details.auto==='yes'?details.notice??null:null,
        basis:same?previous.basis:'notice',leads:same?previous.leads:sample?[30,60,90]:[]}
      if(pro)for(const field of ['terms','tasks','redlines','need','rationale','reviewedAt']){
        if(Object.hasOwn(details,field))record[field]=details[field]
      }
      if(sessionOnly){
        record.watchId=null
      }else{
        const list=linked(record)
        const active=store.active()
        const name=suppliers.find(c=>c.id===id).name
        const listSaved=sample||setDates(record,list||{name:name+' review',ids:[id],groups:[]})
        if(!listSaved||!persist(record)){
          // Undo only the list update created by this choice.
          if(!sample){
            if(list)store.save(list)
            else store.remove(record.watchId)
            store.select(active?.id)
          }
          onFailure(()=>choose(id,details,true))
          return false
        }
      }
      remember(record)
      location.hash=reviewId&&id!==reviewId?'#diligence/'+(pro?'pro':'free')+'/monitor/resume':href('monitor')
      return true
    }
    return journey
  }
  window.diligenceState={open,resume,model,summary,forSupplier,portfolio,signedChoices,saveRisks}
})()
