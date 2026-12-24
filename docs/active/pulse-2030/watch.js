/* Personal watchlists: local snapshot review, no delivery or background service. */
;(() => {
  'use strict'
  window.watchPage = (root, api, addId, screen, intent, settingsId) => {
    const {row,panel,drawer,esc,date,coverage}=api
    const risks=window.riskView
    const store=window.pulseWatch, overlay=window.pulseOverlay
    function watchRisks(){
      const register=window.riskRegister()
      if(!register)return risks.area(api)
      if(register.risks.length>1)return window.registerView.home(register,api)
      return '<a class="rg-watch" href="#watchlists/register">Open risk register →</a>'+risks.area(api)
    }
    if(!store.active()&&window.residual.list().length&&!addId&&screen!=='settings')return risks.watch(root,api)
    const replay=Boolean(window.pulseSample?.enabled)
    const dayLabel=replay?'Sample date':'Today'
    const saved=()=>replay?'Saved until replay or reload.':store.persistent()?'Saved in this browser.':'Saved for this session only.'
    const companies=new Map(D.companies.map(c=>[c.id,c]))
    let current=store.active() || store.all()[0] || store.example()
    let sample=!current.id, mode=screen==='alerts'?'alerts':'all', day='', note=''
    const copy=v=>JSON.parse(JSON.stringify(v))
    const editorClass=screen==='settings'?'wl-editor wl-direct':'wl-editor'
    const button=(action,label,cls='')=>`<button type="button" data-watch="${action}" class="${cls}">${label}</button>`
    const names=list=>list.ids.map(id=>companies.get(id)?.name||id)
    let bucket=''
    const remaining = days => days===0?dayLabel:days===1?(replay?'Next day':'Tomorrow'):days<0?(-days)+' '+(days===-1?'day':'days')+' ago':'In '+days+' days'
    const alertTitle = p => {
      const subject=p.basis==='notice'?'Notice':'Renewal'
      if(p.daysLeft<0)return subject+' date passed'
      if(p.daysLeft===0)return subject+' due today'
      return subject+' due '+remaining(p.daysLeft).toLowerCase()
    }
    const deadline = p => p.by
      ? `Notice by <strong>${date(p.by)}</strong> · ${remaining(p.noticeLeft)}`
      : p.auto==='yes'?'Notice period unknown. Check the contract.':p.auto==='no'?'No auto-renewal':'Auto-renewal unknown'
    const alertBasis = p => p.basis==='notice'?'notice deadline':'renewal date'
    const warning = p => {
      if(p.date<store.localDay())return 'This renewal date has passed.'
      if(p.by && p.noticeLeft<0)return 'The calculated notice deadline has passed. Check your options.'
      if(p.by && p.noticeLeft===0)return 'The calculated notice deadline is today.'
      if(p.by && p.basis==='renewal' && p.leads.some(n=>n<=p.notice))return 'One or more alerts fall on or after the notice deadline.'
      return ''
    }
    const contractHelp='Use calendar days and check the notice deadline against your contract. Alerts appear only in this browser when you open the prototype.'
    const renewalInputs = list => list.ids.map(id=>{
      const name=esc(companies.get(id).name), value=list.renewals?.[id]||''
      const t=list.contracts[id]||{}
      return `<div class="wl-settings" data-contract="${id}">
        <div class="wl-date-row"><label for="wl-date-${id}">${name}</label>
          <input id="wl-date-${id}" data-renewal="${id}" type="date" min="1000-01-01" max="9999-12-31" aria-label="Renewal date for ${name}" value="${value}">
          <button type="button" data-clear-date="${id}" aria-label="Clear renewal date for ${name}" ${value?'':'disabled'}>Clear</button>
        </div>
        <details ${value?'':'hidden'}>
          <summary data-settings="${id}">Notice period and alerts</summary>
          <div class="wl-settings-body">
            <div class="wl-term-fields">
              <label>Auto-renews?
                <select data-auto="${id}"><option value="unknown">Unknown</option><option value="yes" ${t.auto==='yes'?'selected':''}>Yes</option><option value="no" ${t.auto==='no'?'selected':''}>No</option></select>
              </label>
              <label>Notice in calendar days
                <input type="number" min="0" max="9999" step="1" placeholder="Unknown" data-notice="${id}" value="${t.notice??''}">
              </label>
            </div>
            <div class="wl-lead-options" role="group" aria-label="Alert lead times for ${name}">
              <span>Alert me</span>
              ${store.leadDays.map(n=>`<label><input type="checkbox" data-lead="${n}" ${t.leads?.includes(n)?'checked':''}> ${n} days</label>`).join('')}
            </div>
            <label class="wl-alert-basis">Before
              <select data-basis="${id}"><option value="notice">Notice deadline</option><option value="renewal" ${t.basis==='renewal'?'selected':''}>Renewal date</option></select>
            </label>
            <div class="wl-plan" data-preview="${id}" aria-live="polite"></div>
          </div>
        </details>
      </div>`
    }).join('') || '<p class="wl-help">Select a supplier to enter a date.</p>'
    function bindDates(form,draft) {
      draft.renewals ||= {}
      draft.contracts ||= {}
      const holder=form.querySelector('.wl-date-fields')
      let rendered
      function preview(block,expand=false) {
        const id=block.dataset.contract
        const dateInput=block.querySelector('[data-renewal]'), value=dateInput.value
        const auto=block.querySelector('[data-auto]').value
        const notice=block.querySelector('[data-notice]'), basis=block.querySelector('[data-basis]')
        const options=block.querySelector('details')
        dateInput.nextElementSibling.disabled=!value&&!dateInput.validity.badInput
        draft.renewals[id]=value
        const canEnter=auto==='yes'&&!!value
        notice.disabled=!canEnter
        notice.parentElement.hidden=!canEnter
        const count=canEnter && notice.validity.valid && notice.value!==''?notice.valueAsNumber:null
        const leads=[...block.querySelectorAll('[data-lead]:checked')].map(i=>Number(i.dataset.lead))
        const t=draft.contracts[id]={auto,notice:count,basis:basis.value,leads}
        const p=store.plan(value,t)
        options.hidden=!p
        if(!p)return
        if(expand)options.open=true
        basis.parentElement.hidden=!p.by
        const hint=warning(p)
        const today=store.localDay()
        const schedule=p.schedule.map(s=>{
          const elapsed=s.on<today
          const current=!draft.paused && p.lead===s.lead && value>=today
          const state=draft.paused?'Paused':s.on===today?dayLabel:elapsed?'Passed':'Upcoming'
          return `<div${current?' class="wl-active-window"':''}><span>${s.lead} days</span><time datetime="${s.on}">${date(s.on)}</time><span>${state}</span></div>`
        }).join('')
        options.querySelector('summary').textContent='Notice and alerts'+(p.by?' · '+date(p.by):p.leads.length?' · '+p.leads.join(', ')+' days before renewal':' · Alerts off')
        block.querySelector('[data-preview]').innerHTML=`${deadline(p)}
          <div>Renewal <strong>${date(value)}</strong> · ${remaining((Date.parse(value)-Date.parse(store.localDay()))/86400000)}</div>
          ${hint?`<div class="wl-caution">${hint}</div>`:''}
          ${schedule?`<div class="wl-schedule">Alert dates before the ${alertBasis(p)}${schedule}</div>`:'<div>Alerts off</div>'}`
      }
      holder.oninput=e=>{
        const input=e.target
        preview(input.closest('[data-contract]'),input.hasAttribute('data-renewal'))
        e.stopPropagation()
      }
      holder.onclick=e=>{
        const id=e.target.dataset.clearDate
        if(!id)return
        const input=e.target.previousElementSibling
        input.value=''
        input.dispatchEvent(new Event('input',{bubbles:true}))
        input.focus()
      }
      return ()=>{
        const key=JSON.stringify(draft.ids)
        if(rendered!==key){
          holder.innerHTML=renewalInputs(draft)
          holder.querySelectorAll('[data-contract]').forEach(block=>preview(block))
          rendered=key
        }
      }
    }
    function editDates(id, list=current) {
      const draft=copy(list)
      panel('Contract renewal dates',`<form class="${editorClass}">
        <h2>${esc(draft.name)}</h2>
        <p>${!draft.id?'This creates a watchlist with the sample suppliers. ':''}${contractHelp}</p>
        <div class="wl-date-fields"></div>
        <div class="wl-editor-footer"><button type="submit" class="wl-primary">${replay?'Save in sample':!store.persistent()?'Use for this session':!draft.id?'Save watchlist':'Save dates'}</button>${button('cancel-dates','Cancel')}</div></form>`)
      const form=drawer.querySelector('form')
      bindDates(form,draft)()
      if(id)form.querySelector(`[data-contract="${id}"] details`).open=true
      form.querySelector('[data-watch="cancel-dates"]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        saveDraft(draft)
        note=saved()
        drawer.close()
        draw(screen==='renewals'?'[data-watch="dates"]':'.wl-manage summary')
      }
      form.querySelector(id?`[data-renewal="${id}"]`:'[data-renewal]')?.focus()
    }
    const listSwitch=lists=>lists.length?`<label class="wl-switch"><span class="wl-sr">Switch watchlist</span><select data-switch>${lists.map(l=>`<option value="${esc(l.id)}" ${l.id===current.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`:''
    function bindSwitch() {
      root.querySelector('[data-switch]')?.addEventListener('change',e=>{
        store.select(e.target.value)
        current=store.active()
        sample=false
        bucket=day=note=''
        mode='all'
        draw('[data-switch]')
      })
    }
    function saveDraft(draft) {
      const before=current.id===draft.id?current.renewals||{}:{}
      current=store.save(draft)
      sample=false
      const changed=store.renewals(current).filter(r=>r.date!==(before[r.id]||''))
      bucket=changed.length===1?changed[0].bucket:''
    }
    function noticeSummary(p){
      const hint=warning(p)
      return `<div class="wl-saved-terms">
        <div>${deadline(p)}${p.by?` · ${p.notice} days’ notice`:''}</div>
        ${hint?`<div class="wl-caution">${hint}</div>`:''}
        <span>${p.leads.length?`Alerts ${current.paused?'paused · ':''}${p.leads.join(', ')} days before the ${alertBasis(p)}`:'Renewal alerts off'}</span>
      </div>`
    }
    function drawRenewals(focus) {
      const {today,rows,due,card}=overlay.derive({kind:'watch',list:current,screen}), lists=store.all()
      const windows=[['upcoming','Next 90 days'],['later','Later'],['past','Past dates'],['undated','No date']]
      const other=due.filter(r=>r.id!==card?.id)
      const dated=rows.some(r=>r.date)
      const addOnCard=!dated&&card?.command==='dates'
      if(!bucket)bucket=windows.find(([key])=>rows.some(r=>r.bucket===key))?.[0]||'undated'
      const shown=rows.filter(r=>r.bucket===bucket)
      function supplier({id,date:iso,days,plan}) {
        const events=store.events({ids:[id]})
        const name=esc(companies.get(id).name)
        const left=days===null?'No date':days===0?dayLabel:days===1?(replay?'Next day':'Tomorrow'):days===-1?(replay?'Previous day':'Yesterday'):days<0?`${-days} days ago`:`In ${days} days`
        return `<article class="wl-contract" data-renewal-id="${id}">
          <div class="wl-contract-line">
            <div class="wl-due"><strong>${left}</strong>${iso?`<time datetime="${iso}">${date(iso)}</time>`:''}</div>
            <h3><a href="#company/${id}">${name}</a></h3>
            <button type="button" data-edit-date="${id}" aria-label="${iso?'Edit':'Add'} date for ${name}">${iso?'Edit date':'Add date'}</button>
          </div>
          ${plan?noticeSummary(plan):''}
          ${events.length?`<details><summary>${events.length} recorded ${events.length===1?'change':'changes'}</summary>${events.map(e=>`<div class="wl-entry">${row(e)}</div>`).join('')}</details>`:'<p class="wl-help">No changes found in the sources checked.</p>'}
        </article>`
      }
      root.innerHTML=`<section class="wl-intro wl-renew-head"><div><a href="#watchlists">← Watchlists</a>
        <h1>Upcoming renewals</h1></div>
        ${addOnCard?'':button('dates',dated?'Edit renewal dates':'Add renewal dates','wl-primary')}</section>
        ${card?overlay.render(card):''}
        ${other.length?`<section class="wl-deadlines" aria-label="Notice deadlines">
          <h2>${other.length<due.length?'Other notice deadlines':'Notice deadlines'}</h2>
          ${other.map(({id,plan})=>`<div data-notice-due="${id}">
            <strong>${esc(companies.get(id).name)}</strong>
            <span class="${plan.noticeLeft<=0?'wl-caution':''}">${plan.noticeLeft<0?'Notice date passed':'Notice by'} ${date(plan.by)} · ${remaining(plan.noticeLeft)}</span>
            <span>Renews ${date(plan.date)}</span>
            <button type="button" data-review-date="${id}">Review</button>
          </div>`).join('')}
          <p>Includes deadlines in the next 90 days and past notice dates for contracts still due to renew. Check the dates against your contract.</p>
        </section>`:''}
        <section class="wl-workspace wl-renew" aria-label="Contracts in this watchlist">
          ${sample?`<div class="wl-sample"><span><strong>Example watchlist</strong></span>${button('new','New watchlist')}</div>`:''}
          <div class="wl-heading"><div><p class="wl-eyebrow">${dayLabel} · ${date(today)}</p><h2>${esc(current.name)}</h2></div>
            <div class="wl-actions">${lists.length>1?listSwitch(lists):''}${button('edit','Edit watchlist')}</div></div>
          <div class="wl-tabs wl-windows" ${!dated?"hidden":""} role="group" aria-label="Renewal window">${windows.filter(([key])=>key===bucket||rows.some(r=>r.bucket===key)).map(([key,label])=>`<button type="button" data-bucket="${key}" aria-pressed="${bucket===key}">${label} <b>${rows.filter(r=>r.bucket===key).length}</b></button>`).join('')}</div>
          <div class="wl-contract-summary" ${!dated?"hidden":""}><span>${dated?'Changes in the 30 days through '+date(D.date):'No renewal dates saved.'}</span><span>${coverage||''}</span></div>
          ${shown.length?shown.map(supplier).join(''):`<div class="wl-empty"><h3>${bucket==='upcoming'?'No renewal dates in the next 90 days':'No suppliers in this group'}</h3><p>Choose another window or update your dates.</p></div>`}
        </section>
        <p class="wl-feedback" role="status">${esc(note)}</p>
        <div class="wl-limits"><p>Dates stay ${replay?'in this sample only':store.persistent()?'in this browser':'in this session only'} and are excluded from exports. Open Watchlists to review alerts. No email or background notifications.</p><p>Supplier changes cover the 30 days through ${date(D.date)}. Renewal timing uses ${replay?'the sample date':'your local calendar'}.</p></div>`
      if(replay)window.securitySample.mount(root,current,root.querySelector('.wl-deadlines,.wl-renew'))
      root.querySelector('.wl-deadlines,.wl-renew')?.insertAdjacentHTML('beforebegin',watchRisks())
      risks.wire(root,api,{refresh:()=>draw()})
      bindSwitch()
      root.querySelectorAll('[data-watch]').forEach(b=>b.onclick=()=>act(b.dataset.watch))
      const primary=root.querySelector('[data-ho]')
      if(addOnCard)primary.dataset.watch='dates'
      if(primary&&!primary.hasAttribute('data-review-date'))primary.onclick=()=>card.command==='dates'?editDates(card.id):act(card.command)
      root.querySelectorAll('[data-review-date]').forEach(b=>b.onclick=()=>editDates(b.dataset.reviewDate))
      root.querySelectorAll('[data-edit-date]').forEach(b=>b.onclick=()=>editDates(b.dataset.editDate))
      root.querySelectorAll('[data-bucket]').forEach(b=>b.onclick=()=>{bucket=b.dataset.bucket;note='';draw(`[data-bucket="${bucket}"]`)})
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    root.addEventListener('click',e=>{
      const manage=root.querySelector('.wl-manage[open]')
      if(manage&&!manage.contains(e.target))manage.open=false
    })
    function draw(focus) {
      root.classList.add('wl-page')
      if(screen==='renewals')return drawRenewals(focus)
      const {card,matches,reminders,enabled,perf,total,pending,upcoming}=overlay.derive({kind:'watch',list:current,screen:'watch'})
      const repeatedReminder=replay&&card?.notice&&reminders.some(r=>r.company===card.id&&r.basis==='notice')
      const events=store.events(current)
      const chartRows=mode==='alerts'?matches.map(m=>m.event):events
      const shown=chartRows.filter(e=>!day||e.date===day)
      const reasons=new Map(matches.map(m=>[m.event.id,m.reason]))
      const lists=store.all()
      root.innerHTML=`<h1 class="wl-sr">Watchlists</h1>
      <div class="wl-heading wl-title">
        <div><h2>${sample?'Example watchlist':esc(current.name)}</h2>
        <span>${current.ids.length} ${current.ids.length===1?'supplier':'suppliers'}${sample?' · Not saved':current.paused?' · Alerts paused':''}</span>
          ${sample&&!replay?' · <a class="wl-try-sample" href="?sample=1#home">Try a returning visit</a>':''}</div>
        <div class="wl-actions">
          ${lists.length>1?listSwitch(lists):''}
          ${sample?button('save',replay?'Save in sample':store.persistent()?'Save list':'Use for session'):''}
          <details class="wl-more wl-manage"><summary>Manage</summary><div>
            ${button('edit','Edit watchlist')}${button('new','New watchlist')}
            ${sample?'':button('pause',current.paused?overlay.icon('resume')+'Resume alerts':'Pause alerts')+button('remove','Remove watchlist')}
          </div></details>
        </div>
      </div>
      ${card&&!(mode==='alerts'&&(card.command==='alerts'||repeatedReminder))?overlay.render(card):''}
      <nav class="wl-review-links" aria-label="Watchlist tools"><a href="#since">Since last visit</a><a href="#watchlists/renewals">Renewals${upcoming.length?` <b>${upcoming.length}</b>`:''}</a><a href="#compare">Compare</a></nav>
      ${watchRisks()}
      <section class="wl-workspace wl-board" aria-label="Personal watchlist">
      <div class="wl-results-head"><div class="wl-tabs" role="group" aria-label="Activity view"><button type="button" data-watch="all" aria-label="All changes, ${events.length}" aria-pressed="${mode==='all'}"><span class="wl-all-label">All<span> changes</span></span> <b>${events.length}</b></button><button type="button" data-watch="alerts" aria-label="Alerts, ${total} ${total===1?'match':'matches'}, ${pending} unread" aria-pressed="${mode==='alerts'}">Alerts <b>${total}</b>${pending?`<span class="wl-unread">${pending} unread</span>`:''}</button><button type="button" data-watch="performance" aria-pressed="${mode==='performance'}">Performance</button></div>${mode==='alerts'&&!sample&&pending?button('read','Mark all read'):''}</div>
      ${mode==='alerts'&&reminders.length?`<section class="wl-metric-results wl-reminders">
        <h3>Renewal alerts · ${reminders.length}</h3>
        ${reminders.map(m=>`<article data-renewal-alert="${m.company}">
          <div><strong>${esc(companies.get(m.company).name)} · ${alertTitle(m)}</strong>
          <p>${m.basis==='notice'?'Notice deadline':'Renewal date'} ${date(m.target)} · ${m.lead}-day alert</p>
          ${m.by?`<div>${m.notice} days’ notice · ${m.basis==='notice'?'Renews '+date(m.date):'Notice by '+date(m.by)}</div>`:''}
          ${warning(m)?`<div class="wl-caution">${warning(m)}</div>`:''}
          <a href="#watchlists/renewals">Review renewals →</a></div>
          ${current.read.includes(m.id)?'<small>Read</small>':`<button type="button" data-read="${m.id}">Mark read</button>`}
        </article>`).join('')}
      </section>`:''}
      <div class="wl-disclosures">
      <details class="room-detail wl-setup"><summary>Suppliers and rules</summary>
      <div class="wl-chips" aria-label="Suppliers in this watchlist">${names(current).map(n=>`<span>${esc(n)}</span>`).join('')}</div>
      <p class="wl-rule">${enabled?`Renewal alerts for ${enabled} ${enabled===1?'supplier':'suppliers'}${current.rules?.length||current.groups.length||current.below!==null?' · ':''}`:''}${current.rules?.length?`${current.rules.length} performance rule${current.rules.length===1?'':'s'} · `:''}${current.groups.length?current.groups.map(id=>esc(D.groups.find(g=>g.id===id)?.label||id)).join(' · '):current.below===null&&!current.rules?.length&&!enabled?'Alerts off':''}${current.below!==null?`${current.groups.length?'<span class="wl-rule-sep">or</span>':''}Quarterly revenue growth below <strong>${esc(current.below)}%</strong> year over year`:''}</p>
        <p class="wl-help">${sample?'This example is unsaved.':replay?'In this sample only.':store.persistent()?'Dates and rules stay in this browser.':'Changes last only for this session.'} Alerts only appear here. No background checks or notifications. ${coverage||''}</p>
      </details>
      <details class="room-detail wl-wave" ${mode==='performance'||!chartRows.length?'hidden':''} ${day?'open':''}>
        <summary>Activity by day</summary>
        <div class="wl-chart-head"><span>${chartRows.length} ${mode==='alerts'?'event alert':'change'}${chartRows.length===1?'':'s'}</span><span>Through ${date(D.date)}</span></div>
        <div class="wl-chart" id="wl-chart"></div>
      </details>
      </div>
      </section>
      <section id="wl-performance" ${mode==='performance'?'':'hidden'}>${mode==='performance'?`<div class="wl-performance-actions">${button('edit','Configure performance alerts')}</div><div id="wl-performance-view"></div>`:''}</section><section class="wl-results" aria-label="Watchlist activity" ${mode==='performance'?'hidden':''}>
      ${current.paused?'<p class="wl-notice">Alerts are paused. Resume alerts to see matches. Your rules and read history are saved.</p>':''}
      ${mode==='alerts'?metricCards(perf,current):''}<div class="wl-filter">${day?`<span>Showing ${date(day)} ${button('clear','Clear day filter')}</span>`:`<span>30 days through ${date(D.date)}</span>`}<span>${shown.length} ${shown.length===1?'change':'changes'}</span></div>
      <div class="wl-feed">${shown.length?shown.map(e=>`<div class="wl-entry">${mode==='alerts'?`<div class="wl-match"><span>${!current.read?.includes(e.id)?overlay.label({state:'yellow',label:'Unread'})+' ':''}${esc(reasons.get(e.id)||'Matches your rules')}</span>${sample?'<small>Preview</small>':!current.read?.includes(e.id)?`<button type="button" data-read="${esc(e.id)}">Mark read</button>`:'<small>Read</small>'}</div>`:''}${row(e)}</div>`).join(''):`<div class="wl-empty"><h3>${day?'No changes on this day':mode==='alerts'?'No event alerts match these rules':'No recorded changes for these suppliers'}</h3><p>${day?'Choose another day or clear the filter.':'You can edit your watchlist to preview other suppliers and rules. Missing records do not mean nothing happened.'}</p>${button(day?'clear':'edit',day?'Show all days':'Edit watchlist')}</div>`}</div></section>
      <div class="wl-export" ${mode==='performance'?'hidden':''}><span>Only the records and sources are shared with the agent view.</span>${button('agents','Open in agent view')}</div>
      <p class="wl-feedback" role="status">${esc(note)}</p><div class="wl-limits"><p>${replay?'In this sample only':sample?'Sample only':store.persistent()?'Saved in this browser':'Browser storage unavailable. Saved for this session only'}. No email, push notifications or background monitoring.</p><p>Event records end ${date(D.date)}. Performance figures keep their own observation dates. Growth rules use reported quarterly year-over-year revenue growth only. Missing values never trigger a match. Coverage is partial. ${coverage||''}</p></div>`
      if(replay)window.securitySample.mount(root.querySelector('.wl-disclosures'),current)
      risks.wire(root,api,{refresh:()=>draw()})
      bindSwitch()
      root.querySelectorAll('[data-watch]').forEach(b=>b.addEventListener('click',()=>b.dataset.watch==='agents'?api.watchHandoff(shown,mode==='alerts'?matches:null):act(b.dataset.watch)))
      const manage=root.querySelector('.wl-manage')
      manage.addEventListener('keydown',e=>{
        if(e.key==='Escape'){manage.open=false;manage.querySelector('summary').focus()}
      })
      manage.addEventListener('click',e=>{
        if(e.target.closest('button')){
          manage.open=false
          manage.querySelector('summary').focus({preventScroll:true})
        }
      },true)
      const primary=root.querySelector('[data-ho]')
      if(primary&&!primary.disabled)primary.onclick=()=>act(primary.dataset.ho)
      root.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',()=>{current=store.save({...current,read:[...new Set([...(current.read||[]),b.dataset.read])]});note='Marked as read.';draw()}))
      root.querySelectorAll('[data-metric-read]').forEach(b=>b.onclick=()=>{current=store.save({...current,read:[...new Set([...(current.read||[]),b.dataset.metricRead])]});draw()})
      if(mode==='performance')window.performanceView?.mount(root.querySelector('#wl-performance-view'),current.ids)
      if(window.drawPulse)window.drawPulse(root.querySelector('#wl-chart'),chartRows,day,d=>{day=day===d?'':d;draw('[data-watch="clear"]')})
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    function act(action) {
      note=''
      if(action==='dates')return editDates()
      if(action==='new')return edit({name:'',ids:[],groups:[],below:null,paused:false,read:[]})
      if(action==='edit')return edit(copy(current))
      if(action==='remove') {
        panel('Remove watchlist',`<div class="wl-editor"><h2>Remove ${esc(current.name)}?</h2><p>This removes the watchlist and its renewal dates and read history from ${replay?'this sample':'this browser'}. You can create a new list later.</p><div class="wl-actions">${button('confirm-remove','Remove watchlist','wl-danger')}${button('cancel-remove','Keep watchlist')}</div></div>`)
        drawer.querySelector('[data-watch="confirm-remove"]').onclick=()=>{store.remove(current.id);current=store.active()||store.all()[0]||store.example();if(current.id)store.select(current.id);sample=!current.id;mode='all';day='';drawer.close();note='Watchlist removed.';draw('.wl-manage summary')}
        drawer.querySelector('[data-watch="cancel-remove"]').onclick=()=>drawer.close()
        return
      }
      if(action==='save'){current=store.save(current);store.select(current.id);sample=false;note=saved()}
      if(action==='pause'){current=store.save({...current,paused:!current.paused});note=current.paused?'Alerts paused.':'Alerts resumed.'}
      if(action==='read'){current=store.save({...current,read:[...new Set([...(current.read||[]),...store.matches(current).map(m=>m.event.id),...store.performance(current).matches.map(m=>m.id),...store.renewalAlerts(current).map(m=>m.id)])]});note='All matching alerts marked as read.'}
      if(action==='all'||action==='alerts'||action==='performance'){mode=action;day=''}
      if(action==='clear')day=''
      draw(action==='pause'||action==='save'?'.wl-manage summary':`[data-watch="${action}"]`)
    }
    function metricCards(result,list,preview=false) {
      if(list.paused)return '<section class="wl-metric-results"><h3>Performance alerts paused</h3><p>Resume alerts to see matches. Your rules and read history are saved.</p></section>'
      return `<section class="wl-metric-results"><h3>Performance thresholds · ${result.matches.length} ${result.matches.length===1?'match':'matches'}</h3><p class="wl-help">Latest available observations across reporting dates. These are separate from the 30-day event feed. ${result.skipped.length} unavailable ${result.skipped.length===1?'observation':'observations'} skipped.</p>${result.matches.map(m=>`<article><div><strong>${esc(m.name)} · ${esc(m.label)}</strong><p>${esc(m.value)} ${esc(m.unit)} is ${m.op} your ${esc(m.threshold)} ${esc(m.unit)} threshold.</p><small>${(/\d{4}-\d{2}-\d{2}/.test(m.date)?date(m.date):esc(m.date))} · <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.source)}</a></small></div>${preview?'<small>Preview</small>':sample?'<small>Not saved</small>':!list.read?.includes(m.id)?`<button type="button" data-metric-read="${esc(m.id)}">Mark read</button>`:'<small>Read</small>'}</article>`).join('')}${!result.matches.length?'<p>No performance thresholds match. Missing values never trigger alerts.</p>':''}</section>`
    }
    function edit(draft, section) {
      const rulesOnly=section==='rules'
      draft.rules=draft.rules||[]
      panel(rulesOnly?'Alert settings':draft.id?'Edit watchlist':'New watchlist',`<form class="${editorClass}">
        ${rulesOnly?`<h2>${esc(draft.name)}</h2><p>${draft.paused?'Alerts are paused. Resume them in Manage to see matches.':'Matches appear in Alerts when you open this page. No email or push notifications.'}</p>`:
        `<p>Choose at least one supplier. Renewal dates and alerts are optional.</p><label class="wl-label" for="wl-name">Watchlist name</label><input id="wl-name" name="name" maxlength="70" required placeholder="For example, Renewal shortlist" value="${esc(draft.name)}"><fieldset><legend>1. Choose suppliers <span id="wl-selected-count"></span></legend><label class="wl-sr" for="wl-search">Search suppliers</label><input id="wl-search" type="search" placeholder="Search suppliers or ticker"><div class="wl-selection" id="wl-selection"></div><div class="wl-suppliers">${D.companies.map(c=>`<label data-supplier="${esc((c.name+' '+(c.ticker||'')).toLowerCase())}"><input type="checkbox" name="supplier" value="${esc(c.id)}" ${draft.ids.includes(c.id)?'checked':''}><span>${esc(c.name)}<small>${esc(c.ticker||c.kind||'Supplier')}</small></span></label>`).join('')}</div><p id="wl-search-empty" hidden>No suppliers found. Try another name.</p></fieldset><fieldset class="wl-dates"><legend>2. Contract renewal dates <span>Optional</span></legend><p class="wl-help">Enter a date to set up notice periods and alerts. ${contractHelp}</p><div class="wl-date-fields"></div></fieldset>`}
        <fieldset><legend>${rulesOnly?'Event alerts':'3. Set your alert rules'}</legend><p class="wl-help">Each event type triggers its own alert. To track growth alone, leave event types unchecked.</p><div class="wl-event-types">${D.groups.map(g=>`<label><input type="checkbox" name="group" value="${esc(g.id)}" ${draft.groups.includes(g.id)?'checked':''}>${esc(g.label)}</label>`).join('')}</div><label class="wl-threshold"><span><input type="checkbox" id="wl-growth" ${draft.below!==null?'checked':''}> Quarterly revenue growth below</span><span><input aria-label="Quarterly year-over-year growth threshold in percent" id="wl-number" type="number" step="any" placeholder="10" value="${draft.below===null?'10':esc(draft.below)}"> % year over year</span></label><p class="wl-help">Only reported quarterly revenue growth is evaluated. Missing values and guidance are excluded.</p></fieldset><fieldset><legend>${rulesOnly?'':'4. '}Performance thresholds</legend><p class="wl-help">Evaluate the latest available figure, including reports older than 30 days. Add several rules for the whole list or a single supplier. Each rule can match separately. Missing values are skipped.</p><div id="wl-rules"></div><button type="button" id="wl-add-rule">＋ Add performance rule</button></fieldset><section class="wl-preview" aria-labelledby="wl-preview-title"><p class="wl-eyebrow">Preview before saving</p><h3 id="wl-preview-title" aria-live="polite"></h3><div id="wl-preview-items"></div><div id="wl-metric-preview"></div><p class="wl-help">Event matches in this 30-day snapshot through ${date(D.date)}. Partial coverage.</p></section><p class="wl-error" role="alert" id="wl-error"></p><div class="wl-editor-footer"><button type="submit" class="wl-primary">${replay?'Save in sample':!store.persistent()?'Use for this session':draft.id?'Save changes':'Save watchlist'}</button><button type="button" id="wl-cancel">Cancel</button><span>${replay?'In this sample only':'Only in this browser'}</span></div></form>`)
      const form=drawer.querySelector('form')
      const updateDates=rulesOnly?null:bindDates(form,draft)
      function ruleRows() {
        form.querySelector('#wl-rules').innerHTML=draft.rules.map((r,i)=>`<div class="wl-metric-rule" data-rule="${i}"><label>Measure<select data-field="metric">${Object.entries(store.metrics).map(([id,label])=>`<option value="${id}" ${id===r.metric?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label>Apply to<select data-field="supplier"><option value="">All suppliers in this list</option>${D.companies.filter(c=>draft.ids.includes(c.id)).map(c=>`<option value="${esc(c.id)}" ${r.supplier===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>Direction<select data-field="op"><option value="above" ${r.op==='above'?'selected':''}>Above</option><option value="below" ${r.op==='below'?'selected':''}>Below</option></select></label><label>Threshold<input data-field="value" aria-label="Performance threshold" type="number" step="any" required value="${r.value}"></label><button type="button" data-remove-rule="${i}" aria-label="Remove performance rule ${i+1}">Remove</button><p class="wl-help">${r.metric==='funding'?'USD millions':r.metric.startsWith('hiring')?'Open roles':r.metric==='growth'?'Percent year over year':'Percent price return'} · Strictly ${r.op}; equal values do not match.</p></div>`).join('')
        form.querySelectorAll('[data-remove-rule]').forEach(b=>b.onclick=()=>{draft.rules.splice(Number(b.dataset.removeRule),1);ruleRows();update()})
      }
      form.querySelector('#wl-add-rule').onclick=()=>{draft.rules.push({metric:'growth',supplier:'',op:'below',value:10});ruleRows();update();form.querySelector('#wl-rules .wl-metric-rule:last-child select')?.focus()}
      function update() {
        form.querySelector('#wl-search')?.setCustomValidity('')
        form.querySelectorAll('[data-rule]').forEach(el=>{const r=draft.rules[Number(el.dataset.rule)];el.querySelectorAll('[data-field]').forEach(input=>{r[input.dataset.field]=input.dataset.field==='value'?(input.value===''?NaN:Number(input.value)):input.value})})
        form.querySelectorAll('[data-rule]').forEach(el=>{const r=draft.rules[Number(el.dataset.rule)];el.querySelector('.wl-help').textContent=(r.metric==='funding'?'USD millions':r.metric.startsWith('hiring')?'Open roles':r.metric==='growth'?'Percent year over year':'Percent price return')+' · Strictly '+r.op+'; equal values do not match.'})
        if(!rulesOnly){
          draft.name=form.elements.name.value.trim()
          draft.ids=[...form.querySelectorAll('[name="supplier"]:checked')].map(i=>i.value)
          updateDates()
        }
        draft.groups=[...form.querySelectorAll('[name="group"]:checked')].map(i=>i.value)
        draft.below=form.querySelector('#wl-growth').checked&&form.querySelector('#wl-number').value!==''?Number(form.querySelector('#wl-number').value):null
        form.querySelector('#wl-number').disabled=!form.querySelector('#wl-growth').checked
        form.querySelector('#wl-number').required=form.querySelector('#wl-growth').checked
        const removed=draft.rules.filter(r=>r.supplier&&!draft.ids.includes(r.supplier));if(removed.length){draft.rules=draft.rules.filter(r=>!removed.includes(r));ruleRows();form.querySelector('#wl-error').textContent='Removed rules for suppliers no longer in this list.'}
        form.querySelectorAll('[data-field="supplier"]').forEach(select=>{const chosen=select.value;select.innerHTML='<option value="">All suppliers in this list</option>'+D.companies.filter(c=>draft.ids.includes(c.id)).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');select.value=draft.ids.includes(chosen)?chosen:''})
        const matches=store.matches(draft)
        form.querySelector('#wl-metric-preview').innerHTML=metricCards(store.performance(draft),draft,true)
        if(!rulesOnly){
          form.querySelector('#wl-selected-count').textContent=`(${draft.ids.length} selected)`
          form.querySelector('#wl-selection').innerHTML=names(draft).map((n,i)=>`<button type="button" data-unselect="${esc(draft.ids[i])}" aria-label="Remove ${esc(n)}">${esc(n)} <span aria-hidden="true">×</span></button>`).join('')
          form.querySelectorAll('[data-unselect]').forEach(b=>b.onclick=()=>{const input=[...form.querySelectorAll('[name="supplier"]')].find(i=>i.value===b.dataset.unselect);if(input)input.checked=false;update();form.querySelector('#wl-search').focus()})
        }
        form.querySelector('#wl-preview-title').textContent=`${matches.length} ${matches.length===1?'alert would have matched':'alerts would have matched'}`
        form.querySelector('#wl-preview-items').innerHTML=matches.length?matches.slice(0,4).map(m=>`<div><strong>${esc(m.event.title)}</strong><small>${date(m.event.date)} · ${esc(m.reason)}</small></div>`).join('')+(matches.length>4?`<p>And ${matches.length-4} more matching changes.</p>`:''):`<p>${draft.ids.length?'No recorded changes match these rules.':'Choose suppliers to see what would have matched.'}</p>`
      }
      form.addEventListener('input',update)
      form.querySelector('#wl-search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();let count=0;form.querySelectorAll('[data-supplier]').forEach(l=>{l.hidden=!l.dataset.supplier.includes(q);if(!l.hidden)count++});form.querySelector('#wl-search-empty').hidden=count>0})
      form.querySelector('#wl-cancel').onclick=()=>drawer.close()
      form.onsubmit=e=>{e.preventDefault();update();const error=form.querySelector('#wl-error');if(new Set(draft.rules.map(r=>JSON.stringify(r))).size!==draft.rules.length){error.textContent='Remove the duplicate performance rule before saving.';error.scrollIntoView({block:'center'});return}if(!draft.name){error.textContent='Give your watchlist a name.';form.querySelector('#wl-name').focus();return}if(!draft.ids.length){error.textContent='Choose at least one supplier.';form.querySelector('#wl-search').focus();form.querySelector('#wl-search').setCustomValidity(error.textContent);form.reportValidity();return}saveDraft(draft);day='';note=saved();drawer.close();draw(screen==='renewals'?'[data-watch="edit"]':'.wl-manage summary')}
      ruleRows()
      update()
      form.querySelector(rulesOnly?'[name="group"]':section==='edit'?'#wl-search':'#wl-name').focus()
    }
    draw()
    if(screen==='settings'){
      // Work on a copy. Only Save should change which list is active.
      const lists=store.all()
      const target=lists.find(list=>list.id===settingsId)
      root.querySelector('.wl-manage summary')?.focus({preventScroll:true})
      if(intent==='new'||!lists.length)return act('new')
      if(!target)return panel('Watchlist unavailable','<p>Open Settings to choose another watchlist.</p>')
      if(intent==='dates')return editDates(undefined,target)
      return edit(target,intent)
    }
    if(addId && companies.has(addId)) {
      const base=store.active() || store.all()[0]
      const draft=base?copy(base):{name:"My suppliers",ids:[],groups:[],below:null,paused:false,read:[]}
      if(!draft.ids.includes(addId))draft.ids.push(addId)
      edit(draft)
    }
  }
})()
