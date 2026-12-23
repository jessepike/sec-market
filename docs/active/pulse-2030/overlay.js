// Attention belongs to a reader's next action. A status never grades a supplier.
;(() => {
  'use strict'
  const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const when = iso => new Date(iso+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})
  const days = n => n+' day'+(n===1?'':'s')
  const icons = {
    resume:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8.5l6 3.5-6 3.5v-7z',
    clock:'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20'
  }
  const icon = key => icons[key]?`<svg width="19" height="19" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`:''
  const label = ({state,label}) => `<span class="ho-label" data-state="${state}"><i class="ho-mark" aria-hidden="true"></i>${escape(label)}</span>`
  function deadline({date,left}) {
    const relative=left===0?'Due today':days(Math.abs(left))+(left<0?' past':' left')
    const day=new Date(date+'T00:00:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
    return `<time class="front-deadline" datetime="${escape(date)}">
      <span>${escape(day)}</span><b>${escape(date.slice(0,4))}</b><strong>${escape(relative)}</strong></time>`
  }
  function render(d) {
    const body = icon(d.icon)+escape(d.action)
    const notice=d.command==='dates'&&d.notice
    const action = d.href && !d.disabled ? `<a class="ho-action" href="${escape(d.href)}">${body}</a>` :
      `<button type="button" class="ho-action" data-ho="${escape(d.command)}" ${notice?`data-review-date="${escape(d.id)}"`:''} ${d.disabled?'disabled':''}>${body}</button>`
    return `<article class="ho-card" data-state="${d.state}" ${notice?`data-notice-due="${escape(d.id)}"`:''}>
      ${d.deadline?deadline(d.deadline):''}
      <div class="ho-copy">${label(d)}<h2>${escape(d.question)}</h2>
      <p>${escape(d.stake)}</p><p class="ho-next">${escape(d.next)}</p></div>
      <div class="ho-tools">${action}${d.followup?`<a data-featured-task href="${escape(d.followup.href)}" aria-label="${escape(d.followup.caption+' · '+d.followup.description)}">${escape(d.followup.caption)} →</a>`:''}</div>
      <details class="ho-why"><summary>Why?</summary>
        <p>${escape(d.why)} ${d.source?`<a href="${escape(d.source)}">${escape(d.sourceName)}</a>`:''}</p>
        <details class="ho-receipt"><summary>Receipt</summary><p>${escape(d.receipt)}</p></details>
      </details></article>`
  }
  // Use the same watch-store calculations for the card, shortcuts and list.
  function watch(list,today) {
    const store=window.pulseWatch
    today ||= store.localDay()
    const rows=store.renewals(list,today), due=store.noticesDue(list,today)
    const reminders=store.renewalAlerts(list,today), matches=store.matches(list), perf=store.performance(list)
    const alerts=[...new Map([...reminders,...matches.map(m=>m.event),...perf.matches].map(a=>[a.id,a])).values()]
    const unread=alerts.filter(a=>!list.read?.includes(a.id))
    const enabled=Object.values(list?.contracts||{}).filter(c=>c.leads.length).length
    const upcoming=rows.filter(r=>r.bucket==='upcoming').sort((a,b)=>a.days-b.days)
    const off=!list?.groups.length && list?.below==null && !list?.rules?.length && !enabled
    const status=list?.paused?'Paused':off?'Alerts off':unread.length+' unread'
    return {list,today,rows,due,reminders,matches,perf,enabled,upcoming,status,unread,pending:unread.length,total:alerts.length}
  }
  function calendar(w,screen,review) {
    const {list,due,rows,upcoming,today,pending,unread}=w
    const edit=screen==='renewals'?{command:'dates'}:{href:'#watchlists/renewals'}
    const target=due[0]||(screen==='home'?upcoming.find(r=>r.days===0):upcoming[0])
    const name=id=>D.companies.find(c=>c.id===id)?.name
    const receipt=(window.pulseSample?.enabled?'Sample calendar':'Local calendar')+' · '+today+' · '+list.ids.length+' suppliers · '+due.length+' notice dates in scope'
    if(target) {
      const {id,plan:p}=target, passed=p.by && p.noticeLeft<0
      const dueIn=p.noticeLeft===0?'today':passed?days(-p.noticeLeft)+' ago':'in '+days(p.noticeLeft)
      const stake=p.by?`Notice ${passed?'was due':'is due'} ${when(p.by)} (${dueIn}) for the ${when(p.date)} renewal.`:
        `Renewal is ${when(p.date)}. ${p.auto==='no'?'Auto-renewal is off.':'Notice deadline unknown.'}`
      const decision=screen==='home'&&review?.id===id&&p.by&&review
      const outcome=decision&&({renew:'Renew',renegotiate:'Renegotiate',exit:'Exit'})[decision.decision]
      const changed=decision?.stale
      const current=outcome&&!changed
      const prompt=passed?`What options remain for ${name(id)}?`:changed?
        `Does the ${name(id)} decision still hold?`:current?`${name(id)} · ${outcome}`:`Should you renew with ${name(id)}?`
      return {state:'yellow',label:passed?'Notice date passed':p.by?'Notice deadline':'Renewal review',
        question:decision?prompt:passed?`What options remain for ${name(id)}?`:p.by?`Do you need to give ${name(id)} notice?`:`When does the ${name(id)} contract renew?`,
        deadline:screen==='home'&&p.by?{date:p.by,left:p.noticeLeft}:null,
        stake:screen==='home'&&p.by?`${days(p.notice)} of notice for the ${when(p.date)} renewal.`:stake,
        next:changed?'Review the changes since the decision was recorded.':current?
          'Decision recorded. Confirm any required notice was sent.':decision&&!passed?
          'Review the exit terms before you decide.':p.auto==='no'?'Check the term end date.':'Check the notice clause and delivery method.',
        action:decision?'Review decision':p.by?(screen==='renewals'?'Check notice terms':'Review renewal'):'Check renewal date',
        ...(decision?{href:decision.href}:edit),id,notice:!!p.by,
        why:(p.by?`The saved notice period is ${days(p.notice)} before renewal on ${when(p.date)}. `:'')+
          'These dates use calendar days. Pausing alerts does not change a contract deadline.',
        source:'#company/'+encodeURIComponent(id),sourceName:'View '+name(id),
        receipt:receipt+' · '+id+' · '+p.date+(p.by?' less '+days(p.notice):'')}
    }
    if(screen==='watch' && list.paused) return {state:'grey',label:'Alerts paused',
      question:'Resume supplier alerts?',stake:'Paused rules skip new matches.',next:'Resume to check the saved snapshot.',
      action:screen==='watch'?'Resume alerts':'Open watchlist',icon:screen==='watch'?'resume':'',
      ...(screen==='watch'?{command:'pause'}:{href:'#watchlists'}),
      why:'Your rules and read history stay in this browser. There are no background notifications.',receipt}
    const missing=rows.find(r=>!r.date), past=rows.find(r=>r.bucket==='past')
    if(screen!=='renewals' && pending && !(screen==='home' && past)) {
      const a=unread[0], company=name(a.company)
      const observed=/^\d{4}-\d{2}-\d{2}$/.test(a.date)?when(a.date):a.date
      const reason=w.matches.find(m=>m.event.id===a.id)?.reason
      const amount=v=>a.unit==='USD million'?'$'+v+'M':v+(a.unit==='roles'?' roles':'%')
      const stake=a.title||(a.metric?
        `${a.label} · ${amount(a.value)}, ${a.op} your ${amount(a.threshold)} threshold.`:
        `The renewal date is ${when(a.date)}, ${a.daysLeft?'in '+days(a.daysLeft):'today'}.`)
      return {state:'yellow',label:pending+(pending===1?' unread alert':' unread alerts'),
        question:`Does ${company} need follow-up?`,stake,
        next:a.target?'Check the renewal terms.':`Check the source for this ${observed} record.`,
        action:'Review alerts',icon:'clock',
        ...(screen==='watch'?{command:'alerts'}:{href:'#watchlists/alerts'}),
        why:a.target?`You set a reminder ${days(a.lead)} before renewal.`:
          `${reason||'A saved threshold matched.'} Last known records through ${when(D.date)}.`,
        source:/^https?:\/\//.test(a.url)?a.url:null,sourceName:a.source||'Source',
        receipt:unread.map(m=>m.id).join(' · ')}
    }
    if(!past&&(!missing||screen==='home'))return null
    return {state:past?'yellow':'grey',label:past?'Last known renewal':'No date saved',
      question:past?`Did ${name(past.id)} renew?`:'When does your next contract renew?',
      stake:past?`The saved date was ${when(past.date)}.`:'A notice deadline can come months before renewal.',
      next:past?'Confirm the current term.':'Add the renewal date and notice period.',
      action:past?'Update renewal':'Add renewal dates',...edit,id:(past||missing).id,
      why:'The notice date is unknown without a renewal date and notice period. Set reminders 30, 60 or 90 days ahead.',receipt}
  }
  function contracts({suppliers,terms,need,sample}) {
    const known=Number.isInteger(need) && need>0
    const rows=suppliers.map(({name,id})=>{
      const {days:n,exitRef:ref}=terms[id]
      const diff=known && Number.isInteger(n) && n>=0?n-need:null
      const short=diff!==null && diff<0
      const delta=diff===null?'Unknown':diff===0?'Exact match':days(Math.abs(diff))+(short?' short':' extra')
      return {id,name,ref,n,diff,delta,kind:short?'short':diff===null?'':'enough',
        state:short||diff===null||!ref?'yellow':'green'}
    })
    const short=rows.filter(r=>r.diff<0).sort((a,b)=>a.diff-b.diff)
    const missing=rows.filter(r=>r.diff===null||!r.ref)
    const target=short[0]||missing[0]
    const receipt=rows.map(r=>r.id+' · '+(r.diff===null?'Unknown difference':r.delta)).join(' / ')
    const sources=rows.map(r=>r.name+' · '+(r.ref||'Source unknown')).join(' / ')
    const why=(sample?'Fictional draft. ':'Manually entered terms. ')+
      'Access time alone cannot establish export rights or migration support. '+sources
    const base={rows,why,receipt}
    if(!known)return {...base,state:'yellow',label:'Unknown migration target',
      question:'How long will migration take?',stake:'The exit windows need a common target.',
      next:'Include time to export and validate your data.',action:'Set days needed',command:'target'}
    if(target)return {...base,state:'yellow',label:short.length?'Exit window':'Unknown exit terms',
      question:`Can ${target.name} provide ${days(need)} of access?`,
      stake:short.length?`The draft allows ${days(target.n)}, ${target.delta}.`:
        target.diff===null?'The access period is unknown.':'The access period has no source.',
      next:short.length?'Ask for the full migration window in writing.':'Check the exit clause and record its source.',
      action:short.length?'Review exit clause':'Add exit terms',id:target.id,command:'exit'}
    return {...base,state:'green',label:'Time target met',question:'What can you export?',
      stake:`All ${rows.length} windows cover the ${need}-day move.`,next:'Confirm data formats and migration support.',
      action:'Review export terms',command:'matrix'}
  }
  function derive(input) {
    const {syncBroken,stopped,snoozed,stale,kind}=input
    if(syncBroken || stopped)return {state:'red',label:snoozed?'Stopped, snoozed':'Stopped',disabled:true,
      question:syncBroken?'Can you confirm the latest records?':'Can this browser save your changes?',
      stake:syncBroken?'Sync failed. Last known records only.':'Changes may be lost when you close this page.',
      next:syncBroken?'Restore sync before continuing.':'Keep a separate copy before leaving.',
      action:syncBroken?'Confirm records':'Save changes',
      why:syncBroken?'Last known records cannot confirm the current state.':'Local storage is unavailable. Current edits stay in this session.',
      receipt:syncBroken?'Last successful sync · Unknown':'Browser storage · Write unavailable',
      ...(input.download&&!syncBroken?{disabled:false,action:'Download brief',command:'download'}:{})}
    if(stale)return {state:'yellow',label:'Last known',question:'Are these records current?',
      stake:'The latest update is unknown.',next:'Check the source dates.',icon:'clock',action:'Review coverage',
      command:'coverage',why:'An older snapshot may miss recent changes.',receipt:'Snapshot · '+D.date}
    if(kind==='contracts')return contracts(input)
    if(kind==='watch'){
      const w=watch(input.list,input.today)
      const card=!window.pulseWatch.persistent()?{
        ...derive({stopped:true}),disabled:false,action:input.screen==='home'?'Open watchlist':'Review session data',
        ...(input.screen==='home'?{href:'#watchlists'}:{command:'edit'})
      }:
        input.list?.id||input.screen==='renewals'?calendar(w,input.screen,input.review):null
      return {...w,card}
    }
    if(kind==='coverage')return {state:'yellow',label:D.coverage.some(g=>g.read<g.registered)?'Partial coverage':'Last known coverage'}
    if(kind==='evidence') {
      if(input.sample){
        const b=input.suppliers[1]
        return {state:'yellow',label:'Financing question',
          question:`How will ${b.name} cover its debt?`,
          stake:`It reported $${b.cash}M in cash and $${b.debt}M due within a year.`,
          next:'Ask Finance to confirm available credit.',action:'Review sample figures',command:'figures',
          why:'Year-end cash alone cannot show whether the supplier can meet future payments. Check operating cash flow and credit commitments.',
          receipt:input.suppliers.map(s=>s.name+' · Sample 2026 report, pp. '+s.pages).join(' / ')}
      }
      return {state:'yellow',label:'Unknown cash position',question:'What financial evidence is missing?',
        stake:'Comparable cash and debt figures are unavailable.',next:'Request the latest statements from each supplier.',
        action:'Check source coverage',command:'coverage',
        why:'Revenue growth and funding rounds measure different things. Last known coverage through '+when(D.date)+'.',
        receipt:input.suppliers.map(s=>s.id).join(' · ')+' · Snapshot '+D.date}
    }
  }
  window.pulseOverlay={derive,render,label,icon}
})()
