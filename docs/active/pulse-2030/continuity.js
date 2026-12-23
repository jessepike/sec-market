/* The selected supplier and renewal calendar come from the shared review.
   Public events stay separate from the local notes and recorded decision. */
;(() => {
  'use strict'
  const count=n=>n+' day'+(n===1?'':'s')
  const known=n=>Number.isInteger(n)&&n>=0
  const delta=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000
  const outcomes={pending:'Pending',renew:'Renew',renegotiate:'Renegotiate',exit:'Exit'}
  const validDate=value=>/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))
  const store=window.pulseWatch
  const opt=(value,label,selected)=>`<option value="${value}"${value===selected?' selected':''}>${label}</option>`

  window.continuityPage=(host,{journey:j,date,link,esc})=>{
    const {sample,pro,today,stage,href,suppliers}=j
    const supplier=suppliers.find(s=>s.id===j.choice.id)
    const {id,name}=supplier
    const renewing=stage==='renew'
    const stamp=d=>validDate(d)?date(d):'Unknown'
    const label=(text,state='yellow')=>window.pulseOverlay.label({label:text,state})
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

    // Keep one calculation for the chart, reminder preview and saved brief.
    function model(){
      const c=j.choice
      const plan=store.plan(c.renewal,c,today)
      const list=c.watchId?store.all().find(l=>l.id===c.watchId&&l.ids.includes(id)):null
      const m={c,plan,list,days:plan?delta(plan.date,today):null}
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
      return {...m,t,gap,fit,questions,reviewKey,review,stale:review&&review.reviewKey!==reviewKey}
    }

    function schedule(p,paused=false){
      if(!p)return '<p>Add a renewal date to schedule reminders.</p>'
      if(!p.schedule.length)return '<p>No reminders set.</p>'
      const active=!paused&&p.date>=today?p.lead:null
      return `<ul class="ct-dates">${p.schedule.map(r=>`<li>
        <span>${count(r.lead)} before</span><b>${stamp(r.on)}</b>
        ${active===r.lead?label('Active'):r.on<today?'Past':' '}</li>`).join('')}</ul>
        ${p.basis==='renewal'&&p.by&&p.schedule.some(r=>r.on>p.by)?'<p>One or more reminders fall after the notice deadline.</p>':''}`
    }

    function editor({c,plan:p,list}){
      return `<details class="ct-settings" id="ct-dates">
        <summary>${p?'Edit dates and reminders':'Add dates and reminders'}</summary>
        <form id="ct-calendar">
          <label>Renewal date<input type="date" name="renewal" min="1000-01-01" max="9999-12-31" value="${esc(p?.date)}" required></label>
          <label>Auto-renews?<select name="auto">${[['unknown','Unknown'],['yes','Yes'],['no','No']].map(([v,l])=>opt(v,l,c.auto)).join('')}</select></label>
          <label data-notice>Notice in calendar days<input type="number" name="notice" min="0" max="9999" placeholder="Unknown" value="${esc(p?.notice)}"></label>
          <fieldset><legend>Remind me</legend>${store.leadDays.map(n=>`<label><input type="checkbox" name="lead" value="${n}" ${c.leads?.includes(n)?'checked':''}>${n} days</label>`).join('')}</fieldset>
          <label>Before<select name="basis">${opt('notice','Notice deadline',c.basis||'notice')}${opt('renewal','Renewal date',c.basis)}</select></label>
          <div data-preview aria-live="polite"></div>
          <p>${list?.paused?'This watchlist is paused. ':''}Reminders appear only when you open this prototype. No messages are sent.</p>
          ${renewing&&!pro?'<label class="ct-confirm"><input type="checkbox" name="confirm" required>I checked these dates and terms against the agreement.</label>':''}
          <div class="ct-actions"><button class="ct-primary" type="submit">Save reminders</button><button type="button" data-cancel>Cancel</button></div>
        </form></details>`
    }

    function timeline({plan:p,days,list,c}){
      const left=p?.by?p.noticeLeft:days
      const title=!p?'Renewal date unknown':p.by?'Notice by '+stamp(p.by):(p.auto==='no'?'Term ends ':'Renewal on ')+stamp(p.date)
      const note=!p?'Add the date from your contract.':p.by?count(p.notice)+' of notice for the '+stamp(p.date)+' renewal.':
        p.auto==='no'?'Auto-renewal is off.':p.auto==='yes'?'Notice period unknown. Check your agreement.':'Auto-renewal unknown. Check your agreement.'
      const status=!p?label('No date','grey'):left<0?label(count(-left)+' past'):left===0?label('Due today'):
        left<=90?label(count(left)+' left'):count(left)+' left'
      const track=p&&days>0&&left>=0&&p.by?`<div class="ct-rail" aria-hidden="true">
        <i style="width:${100*left/days}%"></i></div><div class="ct-scale"><span>${stamp(today)}</span><span>${stamp(p.date)}</span></div>`:''
      const watch=!sample&&list?`<a href="#watchlists" data-open-watch>Open watchlist →</a>`:
        !sample&&c.watchRemoved?`<a href="${href('decide')}">Reconnect watchlist →</a>`:''
      return `<section class="ct-window" aria-label="Contract calendar">
        <div class="ct-line"><span class="ct-tag">${esc(name)}</span><span>${status}</span></div>
        <h2>${title}</h2><p>${note}</p>${track}
        ${watch?`<div class="ct-watch">${watch}${list?.paused?' · Alerts paused':''}</div>`:''}
      </section>`
    }

    function reminders(m){
      const p=m.plan
      return `<section class="ct-reminders">
        <h3>Reminders${p?.schedule.length?' before '+(p.basis==='notice'?'notice':'renewal'):''}</h3>
        ${renewing&&p?.leads.length?`<p>${p.leads.join(', ')} days before ${stamp(p.target)}.</p>`:schedule(p,m.list?.paused)}
        ${editor(m)}</section>`
    }

    function records({c}){
      const item=e=>`<article class="ct-event"><time datetime="${esc(e.date)}">${stamp(e.date)}</time>
        <h4>${esc(e.title)}</h4>${e.url?link(e.url,e.source):`<small>${esc(e.source)}</small>`}</article>`
      return `<section class="ct-history"><div class="ct-line"><h3>${esc(name)} · ${sample?'Since May 3':'Supplier changes'}</h3>${sample?'':`<a href="#company/${encodeURIComponent(id)}">Company profile →</a>`}</div>
        ${events.length?events.slice(0,2).map(item).join(''):'<p>No changes found in this snapshot. Coverage is partial.</p>'}
        ${sample?`<p>${esc(change.then)}</p>`:''}
        ${pro?`<p><strong>Selection reason</strong> · ${esc(c.rationale||'No reason recorded.')}</p>`:''}
        ${events.length>2?`<details><summary>${events.length-2} more</summary>${events.slice(2).map(item).join('')}</details>`:''}
        ${sample?'':`<small>30 days through ${stamp(D.date)} · Partial coverage</small>`}
      </section>`
    }

    function questions(m){
      const open=m.questions.filter(q=>!q.done).length
      const status=q=>q.done?'Answered':!q.due?'Open':(q.due<today?'Overdue since ':'Due ')+stamp(q.due)
      return `<section id="ct-questions"><div class="ct-line"><h3>Review questions</h3>${open?label(open+' open'):'All answered'}</div>
        ${m.questions.map((q,i)=>`<details class="ct-task" data-question="${i}">
          <summary>${esc(q.ask)}<small>${esc(q.owner||(q.suggested?'Suggested follow-up':'Unassigned'))} · ${status(q)}</small></summary>
          <form><label>Responsible person or team<input name="owner" required maxlength="100" value="${esc(q.owner)}"></label>
            <label>Answer or next step<textarea name="note" required maxlength="1200">${esc(q.answer)}</textarea></label>
            <label>Status<select name="status">${opt('open','Open',q.done?'':'open')}${opt('answered','Answered',q.done?'answered':'')}</select></label>
            <button type="submit">Save follow-up</button>
          </form></details>`).join('')}
      </section>`
    }

    function terms(m){
      const {c,t,gap,fit}=m
      if(!c.terms)return `<section class="ct-terms"><h3>Contract evidence</h3>
        <p>This selection has no contract review yet.</p>
        <a href="${href('decide')}">Compare terms in Decide →</a></section>`
      const max=Math.max(c.need||0,t.days||0,1)
      const bar=(text,n)=>`<div class="ct-measure"><span>${text}</span>
        <div>${known(n)?`<i style="width:${100*n/max}%"></i>`:''}</div><b>${known(n)?count(n):'Unknown'}</b></div>`
      return `<section class="ct-terms"><div class="ct-line"><h3>Time to migrate</h3>${gap===null||gap<0?label(fit):esc(fit)}</div>
        ${bar('Required',c.need)}${bar('In draft',t.days)}
        <p>${esc(t.exit||'Export rights unknown.')} ${esc(t.exitRef)}</p>
        <details><summary>Other terms and original decision</summary>
          ${[['Incident notice','incident'],['Deletion','deletion'],['Data use','data'],['Support','support']].map(([title,k])=>`<p><strong>${title}</strong> · ${esc(t[k]||'Unknown')} ${esc(t[k+'Ref'])}</p>`).join('')}
          <p><strong>Selection reason</strong> · ${esc(c.rationale||'No reason recorded.')}</p>
          <a href="${href('decide')}">Review the comparison →</a>
        </details></section>`
    }

    function decision(m){
      const {review,stale}=m
      return `<section class="ct-outcome">
        <h3>Renewal decision</h3>
        ${events.length?`<p class="ct-latest"><strong>${stamp(events[0].date)}</strong> · ${esc(events[0].title)}</p>`:''}
        ${stale?label('Review changed since this decision'):''}
        ${review?`<p>${stale?'Previous decision':'Recorded'} · ${stamp(review.updated)} · ${esc(outcomes[review.decision])}</p>`:''}
        <form id="ct-review">
          <label>Outcome<select name="decision">${Object.entries(outcomes).map(([v,l])=>opt(v,l,review?.decision||'pending')).join('')}</select></label>
          <label>Reason<textarea name="reason" required maxlength="1500" placeholder="What evidence or conditions support this choice?">${esc(review?.reason)}</textarea></label>
          <div class="ct-actions"><button type="submit" class="ct-primary">${review?'Update decision':'Record decision'}</button>
          <button type="button" data-download>Download brief</button></div>
          <small>The brief includes saved entries only. Recording a decision sends no notice and changes no contract.</small>
        </form>
      </section>`
    }

    function brief(m){
      const {plan:p,c,t,review,questions,fit,stale}=m
      const lines=[name+' · Renewal review',sample?'Fictional exercise · '+stamp(today):'Private review · '+stamp(today),
        'Selection reason · '+(c.rationale||'Unknown'),
        'Renewal · '+stamp(p?.date),'Auto-renews · '+(p?.auto||'Unknown'),
        'Notice by · '+(p?.auto==='no'?'Not applicable':stamp(p?.by)),
        'Notice period · '+(known(p?.notice)?count(p.notice):'Unknown'),
        'Reminders · '+(p?.schedule.map(r=>stamp(r.on)).join(', ')||'Off'),
        '', 'Time to migrate · '+fit,
        'Required · '+(known(c.need)?count(c.need):'Unknown'),'Draft · '+(known(t.days)?count(t.days):'Unknown')]
      for(const k of ['exit','incident','deletion','data','support'])lines.push(k+' · '+(t[k]||'Unknown')+' '+(t[k+'Ref']||''))
      lines.push('','Supplier changes')
      if(sample)lines.push(change.then)
      for(const event of events)lines.push([event.date,event.title,event.source,event.url].filter(Boolean).join(' · '))
      if(!events.length)lines.push('No changes found in this snapshot. Coverage is partial.')
      lines.push('','Review questions')
      for(const q of questions)lines.push(q.ask,[q.owner||'Unassigned',q.due,q.done?'Answered':'Open',q.answer].filter(Boolean).join(' · '))
      lines.push('',stale?'Previous decision · Review changed':'Renewal decision',review?[outcomes[review.decision],stamp(review.updated),review.reason].join(' · '):'Pending · No decision recorded.',
        'This review does not send notice or change the contract.')
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([lines.join('\n')+'\n'],{type:'text/plain;charset=utf-8'}))
      a.download='renewal-review.txt'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }

    function save(changes,focus){
      // Saving one form must not discard a draft in another.
      const drafts=[...host.querySelectorAll('form[data-dirty]')].map(form=>({
        selector:form.id?'#'+form.id:`[data-question="${form.closest('details').dataset.question}"] form`,
        fields:[...form.elements].map(f=>f.type==='checkbox'?f.checked:f.value),
        open:form.closest('details')?.open
      }))
      const stored=j.save(changes)
      draw(window.pulseSample?.enabled?'Saved in this example.':stored?'Saved in this browser.':'Saved for this session only.')
      for(const draft of drafts){
        const form=host.querySelector(draft.selector)
        if(!form)continue
        if(draft.open)form.closest('details').open=true
        for(const [i,f] of [...form.elements].entries()){
          if(!f.name)continue
          if(f.type==='checkbox')f.checked=draft.fields[i]
          else f.value=draft.fields[i]
        }
        form.dataset.dirty='true'
        if(form.id==='ct-calendar')form.oninput({target:form.elements.confirm})
      }
      const target=host.querySelector(focus)
      target?.focus({preventScroll:true})
      target?.scrollIntoView({block:'nearest'})
    }

    function wireCalendar(){
      const form=host.querySelector('#ct-calendar'),f=form.elements
      function read(){
        const hasNotice=f.auto.value==='yes'
        f.notice.closest('label').hidden=!hasNotice
        f.notice.disabled=!hasNotice
        const notice=hasNotice&&f.notice.value!==''?Number(f.notice.value):null
        f.basis.options[0].disabled=!known(notice)
        if(!known(notice))f.basis.value='renewal'
        return {renewal:f.renewal.value,auto:f.auto.value,notice,basis:f.basis.value,
          leads:[...form.querySelectorAll('[name=lead]:checked')].map(x=>Number(x.value))}
      }
      function preview(){
        const p=store.plan(f.renewal.value,read(),today)
        form.querySelector('[data-preview]').innerHTML=(p?.by?'Notice by '+stamp(p.by):'')+schedule(p,model().list?.paused)
      }
      form.oninput=e=>{
        form.dataset.dirty='true'
        if(f.confirm&&e.target!==f.confirm)f.confirm.checked=false
        if(e.target===f.notice&&f.notice.value!==''&&f.basis.options[0].disabled)f.basis.value='notice'
        preview()
      }
      form.onsubmit=e=>{e.preventDefault();delete form.dataset.dirty;save(read(),'#ct-dates summary')}
      form.querySelector('[data-cancel]').onclick=()=>{
        form.reset()
        delete form.dataset.dirty
        preview()
        form.closest('details').open=false
        host.querySelector('#ct-dates summary').focus()
      }
      preview()
    }

    function monitor(m){
      return `<div class="ct-grid ct-body ct-monitor">
        <div>${records(m)}${pro?'':`<a href="${href(stage,true)}">Assign follow-up questions in Pro →</a>`}</div>
        <div class="ct-side"><div class="ct-summary">${timeline(m)}${reminders(m)}</div>
          <div class="ct-foot"><a class="ct-primary" href="${href('renew')}">Review renewal →</a>
            ${pro?'<button type="button" data-download>Download brief</button>':''}</div>
        </div>
        ${pro?questions(m):''}
      </div>`
    }

    function prepare({plan:p}){
      const question=!p?'When does this agreement end?':
        p.by&&p.noticeLeft<0?'What options remain after the notice deadline?':
        p.by?'Who must receive notice by '+stamp(p.by)+'?':
        p.auto==='no'?'Who will handle the end of the term?':'What notice does automatic renewal require?'
      const next=p?.by&&p.noticeLeft>=0?'Confirm the recipient and delivery method. Keep proof of receipt.':
        p?.auto==='no'?'Confirm access and export dates with the supplier.':'Check the signed agreement with your contract owner.'
      return `<section class="ct-free"><h3>${question}</h3>
        <p>${next}</p>
        <button class="ct-primary" type="button" data-next-date>${p?'Set next renewal date':'Add renewal date'}</button>
        <small>Update tracking and reminders only. This does not renew the agreement or send notice.</small>
        <a href="${href(stage,true)}">Compare terms and decide in Pro →</a>
      </section>`
    }

    function renew(m){
      return `<div class="ct-grid ct-summary">${timeline(m)}${reminders(m)}</div>
        <div class="ct-grid ct-body">
          <div>${pro?terms(m):prepare(m)}</div>
          <div>${pro?decision(m):records(m)}</div>
        </div>
        ${pro?`<div class="ct-followups">${questions(m)}</div>
          <div class="ct-foot"><a href="${href('monitor')}">Review supplier changes →</a></div>`:''}`
    }

    function draw(message=''){
      const m=model()
      host.innerHTML=`<div class="ct"><div class="ct-feedback" role="status">${esc(message)}</div>
        ${renewing?renew(m):monitor(m)}</div>`
      wireCalendar()
      const watchLink=host.querySelector('[data-open-watch]')
      if(watchLink)watchLink.onclick=()=>store.select(m.list.id)
      if(!pro){
        if(renewing)host.querySelector('[data-next-date]').onclick=()=>{
          host.querySelector('#ct-dates').open=true
          host.querySelector('#ct-calendar [name=renewal]').focus()
        }
        return
      }
      for(const form of host.querySelectorAll('form:not(#ct-calendar)')){
        form.oninput=e=>{form.dataset.dirty='true';e.target.setCustomValidity('')}
        form.onsubmit=e=>{
          e.preventDefault()
          for(const input of form.querySelectorAll('input,textarea')){
            if(input.value.trim())continue
            input.setCustomValidity('Enter a value before saving.')
            input.reportValidity()
            return
          }
          delete form.dataset.dirty
          const fields=Object.fromEntries(new FormData(form))
          if(form.id==='ct-review'){
            const renewalReview={...fields,updated:today,reviewKey:m.reviewKey}
            save({renewalReview},'#ct-review [name=decision]')
          }else{
            const i=form.closest('[data-question]').dataset.question
            const q=m.questions[i]
            save({followups:{...m.c.followups,[q.key]:{...fields,updated:today}}},`[data-question="${i}"] summary`)
          }
        }
      }
      host.querySelector('[data-download]').onclick=()=>brief(m)
    }
    draw()
  }
})()
