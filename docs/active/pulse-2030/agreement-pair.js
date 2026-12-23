// The original drafts never change. A review gets a copy and can replace individual terms.
;(() => {
  'use strict'
  const A='sample-a', B='sample-b'
  const safeguards='The supplier may use customer data only to provide this service and must encrypt it at rest.'
  const renewal=notice=>'The agreement automatically renews on September 30, 2027 for one year unless either party gives the other at least '+notice+' calendar days of written notice of nonrenewal. Notice must arrive by the deadline.'
  const erase='Within 30 days after the export window closes, Supplier B must delete all copies, including backups, and confirm deletion in writing.'
  const updates={
    [A]:'The existing support lead will stay through September.',
    [B]:'A new operations chief has been appointed. The support contact remains unconfirmed.'
  }
  const terms={
    [A]:{
      days:15,exit:'Read-only access and log export. Rule export is not specified in the draft.',
      exitRef:'§12',exitQuote:'15 days of read-only access',
      data:'Service delivery only. Encryption at rest.',dataRef:'Data terms §4',dataQuote:safeguards,
      deletion:'Deletion schedule unavailable for review.',
      incident:'Within 24 hours of confirmed unauthorized access.',incidentRef:'§8',incidentQuote:'after confirming unauthorized access',
      renewal:'2027-09-30',auto:'yes',notice:90,renewalRef:'§6',renewalQuote:renewal(90),
      support:'Existing support lead through September.',supportRef:'April 12 acquisition update',supportQuote:updates[A]
    },
    [B]:{
      days:60,exit:'Log and rule export in JSON. Includes 20 hours of migration help.',
      exitRef:'§9',exitQuote:'60 days to export logs and rules in JSON',
      data:'Service delivery only. Encryption at rest.',dataRef:'Data terms §§3–5',dataQuote:safeguards,
      deletion:'All copies within 30 days after the export window, with written confirmation.',
      deletionRef:'Data terms §§3–5',deletionQuote:erase,
      incident:'Within 48 hours of suspected unauthorized access.',incidentRef:'§7',incidentQuote:'after first suspecting unauthorized access',
      renewal:'2027-09-30',auto:'yes',notice:30,renewalRef:'§5',renewalQuote:renewal(30),
      support:'New operations chief. Support contact unconfirmed.',supportRef:'April 14 leadership announcement',supportQuote:updates[B]
    }
  }
  const scope='§1 Service. The supplier will collect security logs, run customer detection rules and display alerts for the customer’s security team.'
  const fees='§2 Subscription. The customer will pay $8,000 monthly for up to 50 named users. Invoices are due within 30 days of receipt.'
  const privacy='Each party will limit access to confidential information to personnel who need it to perform this agreement. This duty continues after the agreement ends.'
  const start='The subscription starts June 1, 2027. The initial term runs through September 29, 2027.'
  const breach='Either party may end the agreement if the other party fails to correct a material default within 30 days of written notice.'
  const signatures='For the customer ____________________     For the supplier ____________________'
  const note=id=>'Separate buyer note · Outside the agreement\n'+terms[id].supportRef+' · 2027\n'+updates[id]
  const documents={
    [A]:[
      'Supplier A · Security monitoring agreement\nFictional draft for Example Customer · May 3, 2027',
      scope,fees,
      '§3 Customer duties. The customer will authorize users and configure log sources.',
      '§4 Confidentiality. '+privacy,
      '§5 Term. '+start,
      '§6 Renewal. '+terms[A].renewalQuote,
      '§7 Support. Supplier A will accept requests through its portal around the clock and respond to critical outages within one hour.',
      '§8 Incident notice. Supplier A will notify the customer within 24 hours '+terms[A].incidentQuote+' to the customer’s records.',
      '§9 Ownership. The customer retains its rights to submitted records and detection rules.',
      '§10 Termination. '+breach,
      '§11 Agreement. The data terms below form part of this agreement. Changes require a written amendment signed by both parties.',
      '§12 Exit. After termination or expiry, the customer has '+terms[A].exitQuote+' to the service and may export its logs during that time.',
      'Data terms §4. '+safeguards,
      signatures,note(A)
    ].join('\n\n'),
    [B]:[
      'Supplier B · Security monitoring agreement\nFictional draft for Example Customer · May 3, 2027',
      scope,fees,
      '§3 Access and ownership. The customer authorizes its users and retains its rights to submitted records and detection rules.',
      '§4 Term. '+start,
      '§5 Renewal. '+terms[B].renewalQuote,
      '§6 Support. Supplier B will accept requests through its portal around the clock and respond to critical outages within one hour.',
      '§7 Incident notice. Supplier B will notify the customer within 48 hours '+terms[B].incidentQuote+' to the customer’s records.',
      '§8 Termination. '+breach,
      '§9 Exit. After termination or expiry, the customer has '+terms[B].exitQuote+'. The subscription price includes 20 hours of migration help.',
      '§10 Confidentiality. '+privacy,
      '§11 Agreement. The data terms below form part of this agreement. Changes require a written amendment signed by both parties.',
      'Data terms §3. These terms apply to records held by Supplier B and its service providers.',
      'Data terms §4. '+safeguards,
      'Data terms §5. '+erase,
      signatures,note(B)
    ].join('\n\n')
  }
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=9999
  const days=n=>n+' day'+(n===1?'':'s')
  const fmt=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
  const ids=[A,B]
  const unchanged=(v,id,key)=>!v[key+'Edited']&&!v[key+'Imported']&&
    [key,key+'Ref',key+'Quote',...(key==='exit'?['days']:key==='renewal'?['auto','notice']:[])]
      .every(k=>(v[k]??'')===(terms[id][k]??''))
  function compare(state){
    const pair=ids.map(id=>state.terms[id]||{})
    const original=key=>pair.every((v,i)=>unchanged(v,ids[i],key))
    const need=state.need
    function exit(){
      const values=pair.map((v,i)=>{
        const window=valid(v.days)?days(v.days):'Unknown access period'
        const detail=unchanged(v,ids[i],'exit')?
          (i?'Logs and rules in JSON, up to 20 hours of help':'Log export included. Rule export unknown'):v.exit
        return [window,detail].filter(Boolean).join(' · ')
      })
      const base={key:'exit',title:'Exit and portability',owner:'Procurement',a:values[0],b:values[1],supplier:''}
      if(!valid(need)||!need)return {...base,kind:'unknown',label:'Target unknown',
        impact:'The team needs a migration estimate to check both access periods.',
        ask:'How many days will it take to move and test the logs and detection rules?'}
      const gaps=pair.map((v,i)=>({id:ids[i],name:i?'B':'A',gap:valid(v.days)?need-v.days:null})).filter(r=>r.gap>0)
      if(gaps.length)return {...base,kind:'gap',supplier:gaps.length===1?gaps[0].id:'',
        label:days(Math.max(...gaps.map(r=>r.gap)))+' short',
        impact:gaps.map(r=>'Supplier '+r.name+' falls '+days(r.gap)+' short').join('. ')+'. Access could end before the move is complete.',
        ask:'Will you provide at least '+days(need)+' of access after exit and let us export logs and detection rules in a usable format?'}
      const unknown=pair.some(v=>!valid(v.days)||!v.exitRef||!v.exit)
      const same=!unknown&&pair[0].days===pair[1].days&&pair[0].exit===pair[1].exit
      return {...base,kind:unknown?'unknown':same?'same':'different',label:unknown?'Check terms':same?'Same terms':'Different terms',
        impact:unknown?'An access period or its supporting clause is missing.':original('exit')?
          'Both windows cover the move. Only Supplier B explicitly includes detection rules.':'Both access periods meet the target. Check which records can be moved.',
        ask:'Will you confirm the export formats and let us test a migration before signing?'}
    }
    function renew(){
      const plans=pair.map(v=>window.pulseWatch.plan(v.renewal,v))
      const values=plans.map(p=>p?.by?days(p.notice)+' · Notice by '+fmt(p.by):
        !p?'Unknown date':p.auto==='no'?'Ends '+fmt(p.date)+' · No auto-renewal':fmt(p.date)+' · Notice unknown')
      const base={key:'renewal',title:'Auto-renewal',owner:'Procurement',supplier:'',a:values[0],b:values[1]}
      if(plans.some((p,i)=>!p||!pair[i].renewalRef||(!p.by&&p.auto!=='no')))
        return {...base,kind:'unknown',label:'Check dates',impact:'A deadline cannot be confirmed from the available dates and references.',
          ask:'Will you confirm the end date, any automatic renewal and the deadline for written notice?'}
      const [a,b]=plans
      const delta=a.by&&b.by?(Date.parse(a.by)-Date.parse(b.by))/86400000:0
      const same=a.date===b.date&&a.auto===b.auto&&a.notice===b.notice
      const earlier=delta<0?'A':'B'
      return {...base,kind:same?'same':'different',label:delta?days(Math.abs(delta))+' apart':same?'Same dates':'Different terms',
        impact:delta?'Supplier '+earlier+' requires notice '+days(Math.abs(delta))+' earlier. Waiting until the later deadline could lock in another term.':
          same?'The end date and renewal settings match. Check the delivery instructions in both drafts.':'The end dates or renewal conditions differ. Check each timeline separately.',
        ask:original('renewal')?'Will Supplier A accept 30 days of notice and specify the delivery address and proof of receipt?':
          'Will you confirm the notice method and recipient in writing?',supplier:original('renewal')?A:''}
    }
    function topic(key,title,owner,details){
      const base={key,title,owner,supplier:''}
      if(original(key))return {...base,...details}
      // Manual edits and imports are never assessed using the old draft’s wording.
      const values=pair.map(v=>v[key]?.trim()||'Unknown')
      const unknown=pair.some(v=>!v[key]?.trim()||!v[key+'Ref']?.trim())
      const same=!unknown&&values[0]===values[1]
      return {...base,a:values[0],b:values[1],kind:unknown?'unknown':same?'same':'different',
        label:unknown?'Check source':same?'Same wording':'Review changes',
        impact:'The draft has changed. Check the current wording and references before relying on this comparison.',
        ask:'Will you confirm the scope and timing of the revised '+title.toLowerCase()+' terms in writing?'}
    }
    return [
      exit(),
      topic('deletion','Data deletion','Privacy',{
        kind:'unknown',label:'Timing unknown',supplier:A,
        a:'Unknown · No deletion schedule supplied',b:'All copies, including backups, within 30 days after export access ends',
        impact:'Supplier A gives no date for removing records. Copies could remain after the service ends.',
        ask:'Will you delete all copies, including backups, within 30 days after export access ends and confirm in writing?'}),
      topic('incident','Incident notice','Security',{
        kind:'different',label:'Different triggers',
        a:'24 hours after confirmation',b:'48 hours after first suspicion',
        impact:'Confirmation can take time. A 24-hour clock that starts later could delay the first warning.',
        ask:'Will you notify us within 24 hours of first suspicion and send updates while you investigate?'}),
      renew(),
      topic('support','Support continuity','IT',{
        kind:'unknown',label:'Owner unknown',
        a:'Current lead through September, per acquisition update',b:'New operations chief · Support lead unknown',
        impact:'Supplier A (§7) and Supplier B (§6) promise a one-hour response to critical outages. Neither names an escalation owner.',
        ask:'Will you name a primary escalation contact and backup, and tell us before either changes?'}),
      topic('data','Data use and security','Privacy',{
        kind:'same',label:'Same use and encryption',a:terms[A].data,b:terms[B].data,
        impact:'Both drafts limit use to service delivery and require encryption at rest.',
        ask:'Will you confirm that the same limits apply to every service provider handling our records?'})
    ]
  }
  // Use the exact source paragraphs when a reader opens an original term.
  const clauses=Object.fromEntries(ids.map(id=>{
    const paragraphs=documents[id].split('\n\n')
    const rows=['exit','renewal','incident','data','deletion','support'].map(key=>{
      const quote=terms[id][key+'Quote']
      return [key,quote?paragraphs.find(p=>p.includes(quote)):'']
    })
    return [id,Object.fromEntries(rows)]
  }))
  window.agreementPair={terms,documents,compare,clauses,unchanged}
})()
