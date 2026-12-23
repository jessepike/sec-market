// Every work view uses the same linked watchlist and applied contract decisions.
;(() => {
  'use strict'
  const views=new Map()
  const defaults=()=>({view:'all',owner:'',supplier:'',window:'',expanded:false,filters:false})
  const plural=(n,label)=>n+' '+label+(n===1?'':'s')
  const windows=[
    ['-1','Past due',n=>n<0],
    ['7','Next 7 days',n=>n>=0&&n<=7],
    ['30','8 to 30 days',n=>n>7&&n<=30],
    ['90','31 to 90 days',n=>n>30&&n<=90]
  ]
  function mount(root,{list,portfolio,watch,esc,date,icon,overlay}){
    const {items,decisions,renewals,followups,today}=portfolio
    const entries=new Map(items.map(i=>[i.id,i]))
    const owners=[...new Set(followups.map(q=>q.owner||'Unassigned'))].sort()
    const stamp=iso=>iso?date(iso,iso.slice(0,4)!==today.slice(0,4)):'Unknown'
    const outcome=i=>({renew:'Renew',renegotiate:'Renegotiate',exit:'Exit'})[i.decision]
    const state=views.get(list.id)||defaults()
    views.set(list.id,state)
    if(!entries.has(state.supplier))state.supplier=''
    if(!owners.includes(state.owner))state.owner=''
    const lead=decisions[0]
    const gap=i=>Number.isInteger(i.gap)&&i.gap<0?plural(-i.gap,'day')+' short for migration':''
    const byDate=(a,b)=>(a.date||'9999').localeCompare(b.date||'9999')||a.item.name.localeCompare(b.item.name)
    const opportunities={
      decisions:decisions.map(item=>({item,date:item.target,kind:'decisions'})),
      renewals:renewals.map(item=>({item,date:item.renewal,kind:'renewals'})),
      followups:followups.map(task=>({item:entries.get(task.id),date:task.due,task,kind:'followups'}))
    }
    // Use only the next obligation per supplier in the combined view.
    const next=new Map()
    for(const row of Object.values(opportunities).flat().sort(byDate)){
      if(!next.has(row.item.id))next.set(row.item.id,row)
    }
    opportunities.all=[...next.values()]
    const tabs=[['all','All'],['decisions','Decisions'],['renewals','Renewals'],['followups','Follow-ups']]
    const ranges=windows.map(([id,title,test])=>({
      id,title,ids:new Set(decisions.filter(i=>Number.isInteger(i.noticeLeft)&&test(i.noticeLeft)).map(i=>i.id))
    })).filter(w=>w.id!=='-1'||w.ids.size)
    const maximum=Math.max(1,...ranges.map(w=>w.ids.size))
    const notices=ranges.reduce((n,w)=>n+w.ids.size,0)
    const coverage=decisions.length?`${notices} of ${plural(decisions.length,'open decision')} ${notices===1?'has':'have'} a notice date.`:'No open decisions in this window.'
    function focusCard(i){
      if(watch.card?.state==='red')return overlay.render(watch.card)
      if(!i)return ''
      const notice=!!i.noticeBy
      const overdue=i.daysToTarget<0
      const label=notice?(overdue?'Notice date passed':'Notice deadline'):'Renewal decision'
      const question=overdue?`What options remain for ${i.name}?`:
        i.stale?`Does the ${i.name} decision still hold?`:`Should you renew with ${i.name}?`
      const task=followups.find(t=>t.id===i.id)
      const terms=gap(i)
      const stake=notice?`${plural(i.notice,'day')} of notice for the ${date(i.renewal)} renewal.`:
        i.auto==='no'?'Auto-renewal is off.':'The notice period is unknown.'
      const next=i.stale?'Review changes since the last decision.':terms?
        `Export access is ${terms}.`:'Check the terms before you decide.'
      return overlay.render({
        state:'yellow',label,question,stake,next,action:'Review decision',href:i.href,
        deadline:{date:i.target,left:i.daysToTarget},
        followup:task?{href:task.href,caption:`${task.owner?'Follow up with '+task.owner:'Review unassigned task'} · ${stamp(task.due)}`,
          description:`${i.name} follow-up · ${task.ask}`}:null,
        why:`This is the earliest open decision. ${notice?'The notice deadline uses calendar days. ':''}${i.followups.length?plural(i.followups.length,'open follow-up')+'. ':''}${i.fictional?'These terms and dates are fictional.':''}`,
        source:i.href,sourceName:'Review the terms',receipt:`${i.id} · ${today} · ${i.target}`
      })
    }
    function row({item:i,kind,date:when,task}){
      const href=task?task.href:i.href
      const kindLabel=task?(task.owner||'Unassigned'):kind==='decisions'?
        (i.stale?'Recheck decision':i.noticeBy?'Notice due':'Decision due'):
        kind==='renewals'?'Renewal':'Supplier review'
      const note=task?task.ask:kind==='decisions'?(gap(i)||(
        i.followups.length?plural(i.followups.length,'open follow-up'):'Check terms')):(
        outcome(i)?(i.stale?'Previous decision · ':'Decision · ')+outcome(i):i.auto==='no'?'Auto-renewal off':i.noticeBy?'Notice by '+stamp(i.noticeBy):'Notice unknown')
      const action=task?'Follow up':kind==='decisions'?'Decide':kind==='renewals'?'Review':'Open'
      const late=when&&when<today
      return `<a class="port-row" data-portfolio-id="${esc(i.id)}" ${task?'data-portfolio-task':'data-portfolio-review'} href="${esc(href)}">
        <time datetime="${esc(when||'')}">${stamp(when)}${late?overlay.label({state:'yellow',label:'Overdue'}):''}</time>
        <div><strong>${esc(i.name)}</strong>
          <span>${esc(kindLabel)} · ${esc(note)}</span></div>
        <span class="port-action"><span>${action}</span>${icon('next',16)}</span>
      </a>`
    }
    const option=(id,text)=>`<option value="${esc(id)}">${esc(text)}</option>`
    root.innerHTML=`<div class="port-focus"></div>
      <div class="port-work"><section class="port-main" aria-label="Supplier work">
        <div class="port-top">
          <div role="group" class="port-tabs" aria-label="View supplier work">
            ${tabs.map(([key,label])=>`<button data-portfolio-view="${key}">${label} <b>${opportunities[key].length}</b></button>`).join('')}
          </div>
        </div>
        <div class="port-filter-line">
          <h2 id="port-result" role="status"></h2>
          <button data-portfolio-clear>Clear filters</button>
          <details data-portfolio-filters ${state.filters?'open':''}>
            <summary>${icon('filter',16)} Filters</summary>
            <div><label>Supplier<select id="portfolio-supplier">
              ${option('','All suppliers')}${[...items].sort((a,b)=>a.name.localeCompare(b.name)).map(i=>option(i.id,i.name)).join('')}
            </select></label><label>Follow-up owner<select id="portfolio-owner">
              ${option('','All owners')}${owners.map(o=>option(o,o)).join('')}
            </select></label></div>
          </details>
        </div>
        <div class="port-rows" id="port-rows"></div>
        <button data-portfolio-more aria-controls="port-rows"></button>
      </section>
      <section class="port-calendar" aria-label="Open notice deadlines">
        <h2>Notice deadlines</h2><p>${coverage}</p>
        <div role="group" aria-label="Filter by notice date">
          ${ranges.map(w=>`<button data-portfolio-window="${w.id}" ${!w.ids.size?'disabled':''}>
            <span>${w.title}</span><span class="port-track"><i style="width:${100*w.ids.size/maximum}%"></i></span>
            <strong>${w.ids.size}</strong>${icon('next',14)}</button>`).join('')}
        </div>
        <a href="#watchlists/renewals">Open renewal calendar ${icon('next',16)}</a>
      </section></div>`
    const el=selector=>root.querySelector(selector)
    const filter=el('[data-portfolio-filters]')
    const owner=el('#portfolio-owner'),supplier=el('#portfolio-supplier')
    const more=el('[data-portfolio-more]'),clear=el('[data-portfolio-clear]')
    const focus=el('.port-focus')
    focus.innerHTML=focusCard(lead)
    function draw(){
      const range=ranges.find(w=>w.id===state.window)
      const standard=state.view==='all'&&!state.owner&&!state.supplier&&!range
      const featured=standard&&lead&&watch.card?.state!=='red'
      focus.hidden=!standard&&watch.card?.state!=='red'
      clear.hidden=standard
      filter.open=state.filters
      owner.value=state.owner
      supplier.value=state.supplier
      let matches=opportunities[state.view].filter(({item:i,task})=>
        !(featured&&i.id===lead.id)&&(!range||range.ids.has(i.id))&&(!state.supplier||state.supplier===i.id)
        &&(!state.owner||(task?.owner||'Unassigned')===state.owner))
      if(state.supplier&&state.view==='all'&&!matches.length){
        const item=entries.get(state.supplier)
        matches=[{item,kind:'quiet',date:item.renewal}]
      }
      const subject=range?range.title:state.view==='all'?featured?plural(matches.length,'other supplier'):'Supplier work':
        state.view==='renewals'?'Renewals within 90 days':state.view==='decisions'?'Pending decisions':'Open follow-ups'
      const result=state.view==='followups'?'open follow-up':state.view==='decisions'?'pending decision':
        state.view==='renewals'?'renewal':'supplier'
      el('#port-result').textContent=state.owner||state.supplier?
        plural(matches.length,result)+(state.view==='renewals'?' in 90 days':''):subject
      for(const btn of root.querySelectorAll('[data-portfolio-view]'))btn.setAttribute('aria-pressed',String(state.view===btn.dataset.portfolioView))
      for(const btn of root.querySelectorAll('[data-portfolio-window]'))btn.setAttribute('aria-pressed',String(state.window===btn.dataset.portfolioWindow))
      el('.port-rows').innerHTML=(state.expanded?matches:matches.slice(0,4)).map(row).join('')||
        '<p>No matching work in this view.</p>'
      more.hidden=matches.length<=4
      more.textContent=state.expanded?'Show fewer':featured?'Show '+plural(Math.max(0,matches.length-4),'more supplier'):'Show all '+matches.length
      more.setAttribute('aria-expanded',String(state.expanded))
    }
    function apply(changes){
      Object.assign(state,{expanded:false},changes)
      draw()
    }
    filter.ontoggle=()=>{state.filters=filter.open}
    owner.onchange=()=>apply({owner:owner.value,view:'followups',window:'',filters:true})
    supplier.onchange=()=>apply({supplier:supplier.value,filters:true})
    for(const b of root.querySelectorAll('[data-portfolio-view]'))b.onclick=()=>{
      apply({...defaults(),view:b.dataset.portfolioView})
    }
    for(const b of root.querySelectorAll('[data-portfolio-window]'))b.onclick=()=>{
      const again=state.window===b.dataset.portfolioWindow
      apply(again?defaults():{...defaults(),view:'decisions',window:b.dataset.portfolioWindow})
      if(matchMedia('(max-width:820px)').matches){
        el('.port-tabs').scrollIntoView({block:'start'})
        el('[data-portfolio-view="'+state.view+'"]').focus({preventScroll:true})
      }
    }
    clear.onclick=()=>{
      apply(defaults())
      el('[data-portfolio-view=all]').focus({preventScroll:true})
      root.scrollIntoView({block:'start'})
    }
    more.onclick=()=>{
      apply({expanded:!state.expanded})
      if(state.expanded)el('.port-row:nth-child(5)')?.focus({preventScroll:true})
      else el('.port-filter-line').scrollIntoView({block:'start'})
    }
    draw()
  }
  window.portfolioHome={mount}
})()
