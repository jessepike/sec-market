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
  const privateFields=['terms','tasks','need','rationale','reviewedAt','followups','renewalReview']
  const records=new Map()
  let recent
  try {
    const data=JSON.parse(storage().getItem(key))
    for(const r of data?.records||[]) {
      if(!Array.isArray(r.ids)||r.ids.length<2||r.ids.length>4||!r.ids.includes(r.id))continue
      if(!r.ids.every(id=>valid.has(id))&&scope(r.ids)!=='sample-a/sample-b')continue
      records.set(scope(r.ids),r)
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
  const count=n=>n+' day'+(n===1?'':'s')
  const known=n=>Number.isInteger(n)&&n>=0
  const delta=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
  // Use this same snapshot for the home decision, Monitor, Renew and the brief.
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
    const t=c.terms?.[id]||{}
    const gap=known(t.days)&&known(c.need)?t.days-c.need:null
    const fit=gap===null?'Exit window unknown':gap<0?count(-gap)+' short':gap?count(gap)+' to spare':'Exact match'
    const tasks=(c.tasks||[]).filter(q=>q.ask&&(!q.supplier||q.supplier===id))
    if(sample||!tasks.length)tasks.unshift({ask:sample?change.ask:'Who will confirm ongoing support and the notice process?',owner:'',due:'',suggested:true})
    const questions=tasks.map(q=>{
      const key=JSON.stringify([q.ask,q.owner,q.due])
      const saved=c.followups?.[key]
      return {...q,key,owner:saved?.owner||q.owner,answer:saved?.note||'',done:saved?.status==='answered'&&!!saved.note,updated:saved?.updated}
    })
    const reviewKey=JSON.stringify([id,plan?.date,plan?.auto,plan?.notice,t,c.need,c.rationale,questions,events])
    const review=c.renewalReview
    return {...m,t,gap,fit,questions,reviewKey,review,stale:!!review&&review.reviewKey!==reviewKey}
  }

  function summary(record){
    if(!record?.pro||!record.watchId||record.watchId!==store.active()?.id)return null
    const choice=current(scope(record.ids))
    if(!choice?.pro||choice.watchId!==record.watchId||choice.id!==record.id)return null
    const {t,gap,questions,review,stale}=model({choice,pro:true,sample:false,today:store.localDay()})
    return {
      id:choice.id,watchId:choice.watchId,need:choice.need??null,days:t.days??null,gap,
      followups:questions.filter(q=>!q.done).map(({owner,due,ask})=>({owner,due,ask})),
      decision:review?.decision||'pending',reason:review?.reason||'',recorded:!!review,stale,
      href:'#diligence/pro/renew/resume',followupHref:'#diligence/pro/renew/resume/followup',
      fictional:!!window.pulseSample?.enabled
    }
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
  function open({suppliers,stage,sample,pro,onFailure}){
    const ids=suppliers.map(c=>c.id)
    const group=scope(ids)
    const today=sample?(['monitor','renew'].includes(stage)?'2027-06-15':'2027-05-03'):store.localDay()
    const href=(target,paid=pro)=>'#diligence/'+(paid?'pro/':'free/')+target
    const journey={suppliers,stage,sample,pro,today,href,choice:null,choose,save}
    function visible(record){
      if(!record)return null
      const r=copy(record)
      if(!pro)for(const key of privateFields)delete r[key]
      return r
    }
    journey.choice=visible(current(group))

    function persist(r){
      // Commit just this shortlist. Another session-only or failed edit must
      // never be promoted to storage by saving an unrelated review.
      if(r.sessionOnly)return false
      try {
        const data=JSON.parse(storage().getItem(key))
        const others=(data?.records||[]).filter(x=>Array.isArray(x.ids)&&scope(x.ids)!==group&&!x.sessionOnly)
        const content=JSON.stringify({records:[...others,r],recent:group})
        storage().setItem(key,content)
        return storage().getItem(key)===content
      }catch{return false}
    }
    function remember(r){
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
      const previous=current(group)
      const same=previous?.id===id
      const record={...(same?previous:{}),id,ids,pro,sessionOnly,
        renewal:details.renewal||'',auto:details.auto||'unknown',notice:details.auto==='yes'?details.notice??null:null,
        basis:same?previous.basis:'notice',leads:same?previous.leads:sample?[30,60,90]:[]}
      if(pro)for(const field of ['terms','tasks','need','rationale','reviewedAt']){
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
      location.hash=href('monitor')
      return true
    }
    return journey
  }
  window.diligenceState={open,resume,model,summary}
})()
