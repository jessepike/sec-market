// Negotiation history is private to the review. It never overwrites the contract,
// applies watchlist dates or asserts that a message was sent.
;(() => {
  'use strict'
  const topics={
    exit:['Exit and portability','Procurement'],deletion:['Data deletion','Privacy'],
    incident:['Incident notice','Security'],renewal:['Auto-renewal','Procurement'],
    support:['Support continuity','IT'],data:['Data use and security','Privacy']
  }
  const labels={
    draft:'Draft',waiting:'Awaiting reply',counter:'Counter received',
    agreed:'Agreed · Check final draft',resolved:'Resolved',withdrawn:'Withdrawn',stale:'Review changes'
  }
  const editable=['draft','waiting','counter']
  const transitions={
    save:editable,waiting:editable,counter:editable,agree:editable,resolve:['agreed'],
    withdraw:[...editable,'agreed','stale'],reopen:['resolved','agreed','withdrawn'],refresh:['stale']
  }
  const fields={owner:350,due:10,note:1000,proposal:4000,counter:4000,agreed:4000,final:4000,receipt:350}
  const clean=value=>typeof value==='string'?value.trim():''
  const normalize=value=>clean(value).replace(/\s+/g,' ')
  const A='sample-a',B='sample-b'
  const sample=()=>window.pulseSample?.mode==='contracts'
  const days=n=>Number.isInteger(n)&&n>0&&n<=9999?n:0
  const empty={counter:'',agreed:'',final:'',receipt:''}

  function source(state,supplier,topic){
    const t=state.terms[supplier],pair=window.agreementPair
    const fixture=Object.hasOwn(pair.terms,supplier)&&pair.unchanged(t,supplier,topic)
    let original=clean(t[topic+'Quote']),ref=clean(t[topic+'Ref'])
    if(fixture){
      original=pair.clauses[supplier][topic]
      if(topic==='support'){
        // The comparison also cites a buyer note. It is outside the agreement.
        original=pair.documents[supplier].split('\n\n').find(p=>/^§\d+ Support\./.test(p))
      }
      ref=original.match(/^(?:Data terms )?§\d+/)?.[0]||'New clause'
    }
    const basis=JSON.stringify([original,ref,t[topic],fixture,
      topic==='exit'?[state.need,t.days]:topic==='renewal'?[t.auto,t.notice]:null])
    return {original,ref:ref||(!original?'New clause':'Source unknown'),basis,fixture}
  }

  // Illustrative buyer requests for review. Derive only the terms we can
  // measure. Free text and manually edited excerpts still need a human check.
  function proposal(state,supplier,topic,{original,fixture}){
    const t=state.terms[supplier]
    const keep=addition=>[original,addition].filter(Boolean).join(' ')
    switch(topic){
      case 'exit':{
        const length=Math.max(days(state.need),days(t.days))
        const window=length?length+' calendar '+(length===1?'day':'days'):'the migration period agreed in writing before signing'
        if(fixture&&supplier===A){
          return original.replace('15 days',window).replace('export its logs','export its logs and detection rules in JSON')+' The subscription price includes the export.'
        }
        if(fixture&&supplier===B){
          return original.replace('60 days',window)+' The customer may test the export before the term ends.'
        }
        return 'After termination or expiry, the supplier shall provide read-only access for at least '+window+' and permit export of all customer logs and detection rules in JSON at no additional charge. Any longer agreed access period remains in effect.'
      }
      case 'deletion':
        if(fixture&&original)return keep('The confirmation must identify the affected systems and the date of deletion.')
        return 'Within 30 calendar days after export access ends, the supplier shall delete all copies of customer data, including backups and copies held by subcontractors, and confirm deletion in writing. For records it must retain by law, the supplier shall identify the basis and retention period, restrict access and confirm deletion when that period ends.'
      case 'incident':{
        const notice=fixture?original.replace('48 hours','24 hours').replace('after confirming','after first suspecting'):
          'The supplier shall notify the customer within 24 hours of first suspecting unauthorized access to customer records, or sooner if the parties agreed to a shorter period.'
        return notice+' The supplier shall report known impact and containment steps and provide updates at least every 24 hours until containment.'
      }
      case 'renewal':
        if(t.auto==='no')return 'The agreement ends on the stated end date. Any extension requires a written amendment signed by both parties.'
        return (fixture?original.replace('90 calendar days','30 calendar days'):
          'If the agreement renews automatically, the customer may prevent renewal by giving written notice at least '+Math.min(30,days(t.notice)||30)+' calendar days before renewal.')+
          ' Notice may be sent by email to the address specified in the order form. The receiving party shall confirm receipt within one business day.'
      case 'support':
        return keep('Before service begins, the supplier shall name a primary escalation contact and a backup, provide their direct contact details and notify the customer before either changes.')
      case 'data':
        return keep('The supplier shall limit use of customer data to providing the contracted service, encrypt customer data at rest and in transit and impose these requirements on every subcontractor that handles customer data.')
    }
  }

  function fresh(state,supplier,topic){
    const {original,ref,basis,fixture}=source(state,supplier,topic)
    return {supplier,topic,title:topics[topic][0],owner:topics[topic][1],due:'',original,ref,basis,
      proposal:proposal(state,supplier,topic,{original,fixture}),...empty,status:'draft',history:[]}
  }
  function describe(state,supplier,topic,record){
    const current=fresh(state,supplier,topic)
    const item=record||current
    const changed=record&&record.basis!==current.basis&&record.status!=='withdrawn'
    const status=changed?'stale':item.status
    const assess=topic==='exit'&&['counter','agreed','resolved'].includes(status)
    const n=assess&&days(state.need)?window.contractFields('exit',item.final||item.agreed||item.counter).days:null
    const gap=Number.isInteger(n)?Math.max(0,state.need-n):null
    const warning=!assess?'':gap===null?'Access period or migration target unknown. Check both values.':
      gap>0?gap+' day'+(gap===1?'':'s')+' short of your migration target.':''
    const demoFinal=sample()&&supplier===B&&topic==='incident'&&status==='agreed'&&
      window.agreementPair.unchanged(state.terms[B],B,topic)&&item.agreed===current.proposal?
      {final:item.agreed,receipt:'Fictional draft 3 · §7'}:null
    return {...item,tracked:!!record,status,label:labels[status],suggestion:current.proposal,
      currentOriginal:current.original,currentRef:current.ref,counterGap:gap,warning,
      state:status==='resolved'&&!warning?'green':status==='withdrawn'?'grey':'yellow',demoFinal}
  }
  function valid(state,supplier,topic){
    return state.ids.includes(supplier)&&Object.hasOwn(state.terms,supplier)&&Object.hasOwn(topics,topic)
  }
  function get(state,supplier,topic){
    if(!valid(state,supplier,topic))return null
    return describe(state,supplier,topic,init(state).find(r=>r.supplier===supplier&&r.topic===topic))
  }
  function list(state){
    return init(state).filter(r=>r&&valid(state,r.supplier,r.topic))
      .map(r=>describe(state,r.supplier,r.topic,r))
  }
  function record(item,action,note,at){
    const {history,basis,...entry}=item
    history.push({...entry,action,note,at,label:labels[item.status]})
  }
  function init(state){
    if(Array.isArray(state.redlines))return state.redlines
    state.redlines=[]
    if(!sample()||!state.ids.includes(A)||!state.ids.includes(B))return state.redlines
    // The example history belongs to the original terms, even if this draft
    // was first opened after someone changed a clause or the move estimate.
    const base={terms:window.agreementPair.terms,need:45}
    function seed(supplier,topic,due){
      const line=fresh(base,supplier,topic)
      line.due=due
      record(line,'save','Initial proposal for counsel review.','2027-05-03T08:00:00Z')
      state.redlines.push(line)
      return line
    }
    const exit=seed(A,'exit','2027-05-05')
    exit.status='waiting'
    record(exit,'waiting','Procurement requested 45 days.','2027-05-03T09:00:00Z')
    exit.status='counter'
    exit.counter=exit.proposal.replace('45 calendar days','30 calendar days')
    record(exit,'counter','Supplier A offered a shorter export window.','2027-05-03T11:00:00Z')
    seed(A,'deletion','2027-05-07')
    const incident=seed(B,'incident','2027-05-06')
    const support=seed(B,'support','2027-05-04')
    for(const line of [incident,support]){
      line.status='agreed'
      line.agreed=line.proposal
      record(line,'agree','Supplier B accepted the wording. Check the final draft.','2027-05-03T10:00:00Z')
    }
    support.status='resolved'
    support.final=support.agreed
    support.receipt='Fictional draft 3 · §6'
    record(support,'resolve','The escalation clause matches the agreed text.','2027-05-03T11:30:00Z')
    return state.redlines
  }

  function update(state,supplier,topic,action,patch={}){
    const current=get(state,supplier,topic)
    if(!current||!Object.hasOwn(transitions,action)||!transitions[action].includes(current.status))
      return {error:'Check the current status before making this change.'}
    const records=state.redlines
    const index=records.findIndex(r=>r.supplier===supplier&&r.topic===topic)
    const item=index<0?fresh(state,supplier,topic):{...records[index]}
    for(const [key,limit] of Object.entries(fields)){
      if(clean(patch[key]).length>limit)return {error:'Shorten the '+key+' field to '+limit+' characters.'}
    }
    for(const key of ['owner','due'])if(key in patch)item[key]=clean(patch[key])
    if(!item.owner)return {error:'Enter the person or team responsible.'}
    if(item.due&&(!/^\d{4}-\d{2}-\d{2}$/.test(item.due)||!Number.isFinite(Date.parse(item.due))||
       new Date(item.due).toISOString().slice(0,10)!==item.due))return {error:'Enter a valid follow-up date.'}
    const note=clean(patch.note)
    if(action==='refresh'){
      const next=fresh(state,supplier,topic)
      Object.assign(item,next,{history:item.history,owner:item.owner,due:item.due})
    }
    if(editable.includes(current.status)&&'proposal' in patch){
      const text=clean(patch.proposal)
      if(!text)return {error:'Enter the wording you want to propose.'}
      if(text!==item.proposal)Object.assign(item,empty,{proposal:text,status:'draft'})
    }
    switch(action){
      case 'waiting':
        item.status='waiting'
        break
      case 'counter':
        item.counter=clean(patch.counter)
        if(!item.counter)return {error:'Enter the supplier’s counterproposal.'}
        item.status='counter'
        break
      case 'agree':
        item.agreed=clean(patch.agreed)
        if(!item.agreed)return {error:'Enter the exact wording both parties agreed to.'}
        item.status='agreed'
        break
      case 'resolve':
        item.final=clean(patch.final)
        item.receipt=clean(patch.receipt)
        if(!item.receipt)return {error:'Identify the final document version and section.'}
        if(!item.final||normalize(item.final)!==normalize(item.agreed))
          return {error:'The final clause must match the agreed wording. Check the text or reopen the item.'}
        item.status='resolved'
        break
      case 'withdraw':
        if(!note)return {error:'Record why you are withdrawing this request.'}
        item.status='withdrawn'
        break
      case 'reopen':
        Object.assign(item,empty,{status:'draft'})
        break
    }
    const stamp=sample()?Date.parse('2027-05-03T12:00:00Z')+performance.now():Date.now()
    const at=new Date(Math.max(stamp,(Date.parse(item.history.at(-1)?.at)||0)+1)).toISOString()
    record(item,action,note,at)
    if(index<0)records.push(item)
    else records[index]=item
    return {item:describe(state,supplier,topic,item)}
  }

  // Keep exact source whitespace and punctuation. For unusually long clauses,
  // compare the two whole passages instead of allocating an unbounded matrix.
  function diff(before,after){
    const tokens=s=>s.match(/\s+|[\p{L}\p{N}_]+|[^\s]/gu)||[]
    const a=tokens(before),b=tokens(after)
    const parts=[]
    function add(type,text){
      if(!text)return
      const tail=parts.at(-1)
      if(tail?.type===type)tail.text+=text
      else parts.push({type,text})
    }
    if(before===after)add('same',before)
    else if(!before||!after||a.length*b.length>250000){
      add('del',before)
      add('ins',after)
    }else{
      const n=b.length+1
      const lengths=new Uint16Array((a.length+1)*n)
      for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
        const k=i*n+j
        lengths[k]=a[i]===b[j]?1+lengths[k+n+1]:Math.max(lengths[k+n],lengths[k+1])
      }
      let i=0,j=0
      while(i<a.length||j<b.length){
        const k=i*n+j
        if(a[i]===b[j]){add('same',a[i++]);j++}
        else if(j===b.length||(i<a.length&&lengths[k+n]>=lengths[k+1]))add('del',a[i++])
        else add('ins',b[j++])
      }
    }
    return parts
  }
  window.redlines={init,list,get,update,diff}
})()
