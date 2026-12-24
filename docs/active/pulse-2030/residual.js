// Pro only. Keep the signed wording and the acceptance separate from the
// editable comparison. Neither a redline nor a renewal decision signs anything.
;(() => {
  'use strict'
  const watch=window.pulseWatch,journey=window.diligenceState
  const names=new Map(D.companies.map(c=>[c.id,c.name]))
  names.set('sample-a','Supplier A')
  names.set('sample-b','Supplier B')
  const demo=id=>id==='sample-a'||id==='sample-b'
  const today=id=>demo(id)?'2027-06-15':watch.localDay()
  const clean=x=>typeof x==='string'?x.trim():''
  const valid=d=>/^[1-9]\d{3}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
  const scope=ids=>[...ids].sort().join('/')
  const error='Could not save this risk. Check browser storage and try again.'
  const fields=['title','source','signedOn','acceptedBy','acceptedOn','reason','owner','plan','progress','evidence','reviewOn']
  const labels={accepted:'Accepted',closed:'Closed',due:'Review due',changed:'Review changes'}
  const ratings=['High','Moderate','Low','Unknown']
  const levels=['Critical','Important','Standard','Unknown']
  // Keep buyer assessments out of the public supplier records and Free calendar.
  // A supplier may have a different role in each private watchlist.
  const storage=()=>window.pulseSample?.storage||window.localStorage
  const storageKey=c=>'pulse-2030-criticality-v1:'+JSON.stringify([c.watchId||'',c.id])
  function classification(c){
    let history=[]
    try{
      const saved=JSON.parse(storage().getItem(storageKey(c)))
      if(Array.isArray(saved))history=saved
    }catch{/* No readable assessment. */}
    if(!history.length&&c.watchId==='sample-portfolio'){
      const draft=window.pulseSample?.drafts?.find(f=>f.id===c.id)
      if(draft)history=[{criticality:draft.criticality,criticalityReason:draft.criticalityReason,on:'2025-12-15'}]
    }
    const entry=history.at(-1)
    return {criticality:levels.includes(entry?.criticality)?entry.criticality:'Unknown',
      criticalityOn:entry?.on||'',criticalityReason:entry?.criticalityReason||'',criticalityHistory:history}
  }
  function setCriticality(id,patch={}){
    const choice=choices().find(c=>c.id===id)
    if(!choice)return {error:'Open the supplier in a linked Pro watchlist.'}
    const criticality=clean(patch.criticality),criticalityReason=clean(patch.criticalityReason)
    if(!levels.includes(criticality))return {error:'Choose a supplier criticality.'}
    if(criticality!=='Unknown'&&!criticalityReason)return {error:'Explain how you depend on this supplier.'}
    const before=classification(choice)
    if(criticality===before.criticality&&criticalityReason===before.criticalityReason)return {item:{...choice,...before}}
    try{
      const key=storageKey(choice)
      const content=JSON.stringify([...before.criticalityHistory,{criticality,criticalityReason,on:today(id)}])
      storage().setItem(key,content)
      if(storage().getItem(key)!==content)return {error}
    }catch{return {error}}
    return {item:{...choice,...classification(choice)}}
  }
  function assess(r,patch,on){
    const rating=clean(patch.rating??r.rating??'Unknown')
    const ratingReason=clean(patch.ratingReason??(rating===r.rating?r.ratingReason:''))
    if(!ratings.includes(rating))return 'Choose a residual risk rating.'
    if(rating!=='Unknown'&&!ratingReason)return 'Explain the risk that remains after mitigation.'
    if(rating!==r.rating||ratingReason!==r.ratingReason)r.ratingOn=rating==='Unknown'&&!ratingReason&&!r.rating?'':on
    Object.assign(r,{rating,ratingReason})
  }
  const deadline=(a,b)=>a.rank-b.rank||(a.next||'9999').localeCompare(b.next||'9999')||a.name.localeCompare(b.name)
  const priority=(a,b)=>Number(!!a.closed)-Number(!!b.closed)||Number(a.missing)-Number(b.missing)||
    ratings.indexOf(a.rating)-ratings.indexOf(b.rating)||levels.indexOf(a.criticality)-levels.indexOf(b.criticality)||deadline(a,b)

  function choices(){
    const active=watch.active()
    if(!active)return journey.signedChoices().filter(c=>demo(c.id)).map(c=>({...c,name:names.get(c.id)}))
    if(!active.ids.some(id=>journey.forSupplier(id)))return []
    return active.ids.map(id=>{
      const linked=journey.forSupplier(id)
      return {...(linked||{id,ids:[id],pro:true,watchId:active.id,renewal:active.renewals[id]||'',
        auto:'unknown',notice:null,...active.contracts[id]}),name:names.get(id)}
    })
  }
  function same(c,d){
    return c.id===d.id&&scope(c.ids)===scope(d.ids)&&(!Object.hasOwn(d,'watchId')||c.watchId===d.watchId)
  }
  function basis(c,r){
    const t=c.terms?.[c.id],k=r.topic
    const redline=c.redlines?.find(l=>l.supplier===c.id&&l.topic===k)
    return JSON.stringify([c.renewal,c.auto,c.notice,c.need,r.owner,r.plan,
      k?[t?.[k],t?.[k+'Quote'],t?.[k+'Ref'],t?.days,redline?.status,redline?.final]:t])
  }
  function describe(c,r,day=today(c.id)){
    const {id,renewal}=c
    const p=watch.plan(renewal,c,day)
    const noticeBy=p?.by||null
    const deadline=noticeBy||p?.date
    const before=deadline?new Date(Date.parse(deadline)-86400000).toISOString().slice(0,10):''
    const changed=r.reopened||basis(c,r)!==r.basis
    const nextReview=r.closed?null:before&&before<r.reviewOn?before:r.reviewOn
    const status=r.closed?'closed':changed?'changed':nextReview<=day?'due':'accepted'
    const needsReview=status==='due'||status==='changed'
    // The work and its acceptance are independent. An export can be overdue
    // even if the CISO is not due to reconsider the exception for months.
    const mitigationDays=valid(r.mitigationDue)?(Date.parse(r.mitigationDue)-Date.parse(day))/86400000:null
    const mitigationOverdue=!r.closed&&!r.mitigationDone&&mitigationDays!==null&&mitigationDays<0
    const target=demo(id)?id:'review/'+encodeURIComponent(id)
    const link=stage=>'#diligence/pro/'+stage+'/'+target
    const {basis:_,...entry}=r
    const importance=classification(c)
    const rating=ratings.includes(r.rating)?r.rating:'Unknown'
    const missing=rating==='Unknown'||importance.criticality==='Unknown'
    const reviewDays=nextReview?(Date.parse(nextReview)-Date.parse(day))/86400000:null
    const upcoming=!needsReview&&reviewDays>0&&reviewDays<=30
    const next=mitigationOverdue?r.mitigationDue:nextReview
    const rank=mitigationOverdue?0:needsReview?1:upcoming?2:r.closed?5:3
    return {mitigationDue:'',mitigationDone:false,completedOn:'',ratingReason:'',ratingOn:'',...entry,
      ...importance,rating,missing,reviewDays,upcoming,next,rank,mitigationDays,mitigationOverdue,
      name:names.get(id),renewal,noticeBy,nextReview,needsReview,status,
      label:status==='due'&&nextReview<day?'Review overdue':labels[status],state:needsReview?'yellow':'grey',
      monitorHref:link('monitor'),renewHref:link('renew'),
      sourceHref:r.topic&&r.receipt?link('redlines')+'/item/'+encodeURIComponent(id)+'/'+r.topic:''}
  }
  function list(choice,day){
    if(choice&&!choice.pro)return []
    const active=watch.active()
    const rows=journey.signedChoices().filter(c=>choice?same(c,choice):
      active?c.watchId===active.id&&active.ids.includes(c.id):demo(c.id))
    return rows.flatMap(c=>c.risks.map(r=>describe(c,r,day))).sort(priority)
  }
  function log(r,action,on,note){
    const {acceptedBy,acceptedOn,reason,owner,plan,progress,evidence,reviewOn,mitigationDue,mitigationDone,completedOn}=r
    r.history.push({action,on,note,acceptedBy,acceptedOn,reason,owner,plan,progress,evidence,reviewOn,
      mitigationDue,mitigationDone,completedOn,rating:r.rating||'Unknown',ratingReason:r.ratingReason||'',ratingOn:r.ratingOn||''})
  }
  function mitigation(r,patch,day){
    const due=clean(patch.mitigationDue??r.mitigationDue)
    if(due&&!valid(due))return 'Use a valid date for the mitigation.'
    const done=(patch.mitigationDone??r.mitigationDone)===true
    if(done&&!r.evidence)return 'Add evidence before marking the mitigation complete.'
    r.mitigationDue=due
    r.mitigationDone=done
    r.completedOn=done?r.completedOn||day:''
  }
  function tooLate(c,date){
    const p=watch.plan(c.renewal,c)
    const deadline=p?.by||p?.date
    if(deadline&&date>=deadline)return 'Schedule a review before the '+(p.by?'notice deadline':'renewal')+' on '+deadline+' or check the contract dates.'
  }
  function save(c,r){
    const risks=[...(c.risks||[])]
    const index=risks.findIndex(item=>item.id===r.id)
    if(index<0)risks.push(r)
    else risks[index]=r
    if(!journey.saveRisks(c,risks))return {error}
    return {item:describe(c,r)}
  }
  function create(choice,patch,line){
    if(!choice?.pro||!names.has(choice.id)||!choice.ids?.includes(choice.id))return {error:'Open the supplier in Pro first.'}
    if(patch.confirmed!==true)return {error:'Check the clause in the signed contract first.'}
    const c=journey.signedChoices().find(d=>same(d,choice))||{...choice}
    const day=today(c.id)
    const r=Object.fromEntries(fields.map(k=>[k,clean(patch[k])]))
    if(!r.title||!r.source||!r.acceptedBy||!r.reason||!r.owner||!r.plan)return {error:'Identify the signed terms, decision maker, reason, owner and mitigation plan.'}
    if(!valid(r.signedOn)||!valid(r.acceptedOn)||r.signedOn>day||r.acceptedOn>day)
      return {error:'Use actual signing and acceptance dates through today.'}
    if(!valid(r.reviewOn)||r.reviewOn<=r.acceptedOn)return {error:'Set a review date after acceptance.'}
    const late=tooLate(c,r.reviewOn)
    if(late)return {error:late}
    const problem=mitigation(r,patch,day)||assess(r,patch,r.acceptedOn)
    if(problem)return {error:problem}
    if(line&&c.risks?.some(item=>item.topic===line.topic&&item.final===line.final&&item.source===r.source))
      return {error:'This clause is already tracked for that signed version.'}
    const days=line?.topic==='exit'?window.contractFields('exit',line.final).days??null:null
    const need=line?.topic==='exit'?choice.need??null:null
    const gap=Number.isInteger(days)&&Number.isInteger(need)?Math.max(0,need-days):null
    const id=window.pulseSample?.enabled?[c.watchId||'example',...c.ids,c.id,c.risks?.length||0].join('-'):
      'risk-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
    Object.assign(r,{id,supplier:c.id,history:[],topic:line?.topic||'',final:line?.final||'',
      original:line?.original||'',receipt:line?.receipt||'',need,days,gap})
    r.basis=basis(c,r)
    log(r,'accept',r.acceptedOn,r.reason)
    if(c.watchId||demo(c.id))return save(c,r)
    if(c.watchRemoved||c.sessionOnly)return {error:'Reconnect the watchlist before saving this risk.'}
    // A signed handoff from a new public comparison can create its first list.
    const previous=watch.active()
    const created=watch.save({name:names.get(c.id)+' review',ids:[c.id],renewals:{[c.id]:c.renewal},contracts:{[c.id]:c}})
    const result=watch.persistent()?save({...c,watchId:created.id},r):{error}
    if(result.error){watch.remove(created.id);watch.select(previous?.id)}
    return result
  }
  function fromRedline(state,line,patch={}){
    const id=line?.supplier
    const current=id&&window.redlines.get(state,id,line.topic)
    if(!current||current.status!=='resolved'||!current.final||current.final!==line.final||current.receipt!==line.receipt)
      return {error:'Verify the wording against the final draft first.'}
    const tracked=journey.forSupplier(id)
    const match=tracked&&scope(tracked.ids)===scope(state.ids)?tracked:null
    const active=watch.active()
    const list=active?.ids.includes(id)?active:null
    const t=state.terms[id]
    const c={id,ids:state.ids,pro:true,terms:state.terms,need:state.need,tasks:state.tasks||[],redlines:state.redlines,
      rationale:'Track the signed agreement and its remaining risks.',reviewedAt:Date.now(),
      renewal:t.renewal||'',auto:t.auto||'unknown',notice:t.notice??null,leads:demo(id)?[30,60,90]:[],basis:'notice'}
    if(list)Object.assign(c,{watchId:list.id,renewal:list.renewals[id]||'',auto:'unknown',notice:null},list.contracts[id])
    return create({...match,...c},patch,current)
  }
  function update(id,action,patch={}){
    const c=journey.signedChoices().find(c=>c.risks.some(r=>r.id===id))
    if(!c)return {error:'Reopen the risk from the supplier watchlist.'}
    const r=c.risks.find(r=>r.id===id)
    const day=today(c.id),note=clean(action==='rate'?patch.ratingReason:patch.note)
    if(r.closed? action!=='reopen':!['progress','review','close','rate'].includes(action))
      return {error:'Check the current status before making this change.'}
    if(!['progress','rate'].includes(action)&&!note)return {error:'Record why you made this decision.'}
    if(action==='rate'){
      const problem=assess(r,patch,day)
      if(problem)return {error:problem}
    }else if(action==='progress'){
      if(patch.mitigationDone===true&&!r.mitigationDone&&r.evidence&&clean(patch.evidence??r.evidence)===r.evidence)
        return {error:'Add new evidence that the mitigation is complete. The previous reference stays in the history.'}
      for(const k of ['owner','plan','progress','evidence'])if(k in patch)r[k]=clean(patch[k])
      if(!r.owner||!r.plan)return {error:'Keep an owner and a mitigation plan on this risk.'}
      const problem=mitigation(r,patch,day)
      if(problem)return {error:problem}
    }else if(action==='review'){
      if(!clean(patch.acceptedBy)||!clean(patch.reason))return {error:'Record who accepted the remaining risk and why.'}
      if(!valid(patch.reviewOn)||patch.reviewOn<=day)return {error:'Choose a future review date.'}
      const late=tooLate(c,patch.reviewOn)||assess(r,patch,day)
      if(late)return {error:late}
      Object.assign(r,{acceptedBy:clean(patch.acceptedBy),acceptedOn:day,reason:clean(patch.reason),
        reviewOn:patch.reviewOn,reopened:false,basis:basis(c,r)})
    }else if(action==='close'){
      if(!clean(patch.evidence))return {error:'Record evidence that the risk is resolved.'}
      r.evidence=clean(patch.evidence)
      r.closed=true
    }else{
      r.closed=false
      r.reopened=true
    }
    log(r,action,day,note)
    return save(c,r)
  }
  window.residual={choices,list,today,update,fromRedline,add:(c,patch={})=>create(c,patch),
    classification,setCriticality,deadline,priority}

  window.pulseSample?.seedPortfolio?.((choice,records)=>records.map((fixture,n)=>{
    const {verified,exit,progress,evidence,rating,ratingReason,ratingOn,...data}=fixture
    const r={...data,id:'portfolio-'+choice.id+'-'+n,supplier:choice.id,history:[],topic:'',receipt:'',original:''}
    if(exit){
      r.topic='exit'
      r.days=choice.terms[choice.id].days
      r.need=choice.need
      r.gap=r.need-r.days
      r.final='The customer has '+r.days+' days after expiry to export its records.'
    }
    r.basis=basis(choice,r)
    mitigation(r,{},r.acceptedOn)
    log(r,'accept',r.acceptedOn,r.reason)
    // Progress came after signing. Keep each dated entry true to that point.
    r.progress=progress
    r.evidence=evidence
    const reported={okta:'2026-12-14',panw:'2026-12-16',rubrik:'2026-12-18'}
    log(r,'progress',reported[choice.id]||'2026-12-21',progress)
    if(verified){
      r.progress=verified.progress
      r.evidence=verified.evidence
      mitigation(r,{mitigationDone:true},verified.on)
      log(r,'progress',verified.on,r.progress)
    }
    // The rationale describes the evidence available on the day of this
    // assessment. A later completion does not alter the buyer's rating.
    Object.assign(r,{rating,ratingReason,ratingOn})
    log(r,'rate',ratingOn,ratingReason)
    return r
  }))

  if(window.pulseSample?.mode==='risks'){
    const id='sample-a',topic='exit'
    const draft={ids:[id,'sample-b'],terms:JSON.parse(JSON.stringify(window.agreementPair.terms)),need:45}
    const act=(action,patch)=>window.redlines.update(draft,id,topic,action,patch).item
    const request=act('waiting',{note:'Procurement requested 45 days.'})
    const final=request.proposal.replace('45 calendar days','30 calendar days')
    act('counter',{counter:final,note:'Supplier A offered 30 days.'})
    act('agree',{agreed:final,note:'Procurement agreed to the shorter window.'})
    const line=act('resolve',{final,receipt:'Fictional draft 4 · §12',note:'The final draft matches the agreed clause.'})
    line.history.forEach((event,i)=>{event.at='2027-05-'+['03','05','10','12'][i]+'T12:00:00Z'})
    const {item}=fromRedline(draft,line,{title:'15 days short for migration',source:'Signed agreement v4 · §12',
      signedOn:'2027-05-14',confirmed:true,acceptedBy:'Maya Chen, CISO',acceptedOn:'2027-05-14',
      reason:'We can start the export while the service is still active.',
      owner:'Alex Rivera, Security Operations',plan:'Start exports 15 days before expiry and test a full restore every month.',
      reviewOn:'2027-06-15'})
    update(item.id,'progress',{progress:'First export complete. Full restore test pending.',evidence:'June 10 export log · 18,420 records'})
  }
})()
