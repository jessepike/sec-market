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
  const resume=()=>records.get(recent)
  function open({suppliers,stage,sample,pro,onFailure}){
    const ids=suppliers.map(c=>c.id)
    const group=scope(ids)
    const today=sample?(['monitor','renew'].includes(stage)?'2027-06-15':'2027-05-03'):store.localDay()
    const href=(target,paid=pro)=>'#diligence/'+(paid?'pro/':'free/')+target
    const journey={suppliers,stage,sample,pro,today,href,choice:null,choose,save}
    const linked=r=>!r.sessionOnly&&r.watchId&&store.all().find(l=>l.id===r.watchId&&l.ids.includes(r.id))
    function current(){
      if(!records.has(group))return null
      const r=copy(records.get(group))
      const list=linked(r)
      if(list) {
        // Watchlist edits take precedence over the saved decision's original dates.
        Object.assign(r,{renewal:list.renewals[r.id]||'',auto:'unknown',notice:null,leads:[],basis:'notice'},list.contracts[r.id])
      }else if(!sample&&r.watchId){
        r.watchId=null
        r.watchRemoved=true
      }
      return r
    }
    function visible(record){
      if(!record)return null
      const r=copy(record)
      if(!pro)for(const key of privateFields)delete r[key]
      return r
    }
    journey.choice=visible(current())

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
      const r=current()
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
      const previous=current()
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
  window.diligenceState={open,resume}
})()
