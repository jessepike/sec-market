// Private draft values are never attached to D, the shared brief or the agent view.
;(() => {
  'use strict'
  const key='pulse-2030-terms-v1', sessions=new Map()
  const storage=()=>window.pulseSample?.storage||window.localStorage
  const savedWhere=window.pulseSample?.enabled?'until replay or reload':'in this browser'
  let saveFailed=false
  const colors=['#205dda','#008477','#8148c8','#b75017']
  const example=window.agreementPair.terms
  const tasks=[
    {supplier:'sample-b',owner:'Adviser and Finance',due:'2027-05-07',ask:'Can B document committed financing for the debt coming due?'},
    {supplier:'sample-a',owner:'Procurement',due:'2027-05-10',ask:'Who at Supplier A can approve changes to the agreement before May 14?'},
    {supplier:'',owner:'Legal and the CISO',due:'2027-05-12',ask:'Who can sign off on the final notice terms for our team?'}
  ]
  const topics=[
    ['exit','Exit and portability'],['renewal','Auto-renewal'],['incident','Incident notice'],
    ['data','Data use and security'],['deletion','Data deletion'],['support','Support continuity']
  ]
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=9999
  const parse=n=>n===''?null:Number(n)
  const days=n=>n+' day'+(n===1?'':'s')
  const copy=o=>JSON.parse(JSON.stringify(o))
  const catalog=new Map(D.companies.map(c=>[c.id,c.name]))
  const sampleIDs=['sample-a','sample-b']
  const names=ids=>ids.map(id=>catalog.get(id)||({'sample-a':'Supplier A','sample-b':'Supplier B'})[id]).join(' · ')
  const listKey=ids=>[...ids].sort().join('/')
  function library() {
    try {
      const stored=JSON.parse(storage().getItem(key))
      return Array.isArray(stored)?stored.filter(r=>Array.isArray(r?.ids)&&r.ids.length>=2&&r.ids.length<=4&&new Set(r.ids).size===r.ids.length &&
        (listKey(r.ids)===listKey(sampleIDs)||r.ids.every(id=>catalog.has(id)))&&r.ids.every(id=>r.terms?.[id]&&typeof r.terms[id]==='object') &&
        (r.need===null||valid(r.need))&&Array.isArray(r.tasks)&&r.tasks.every(t=>typeof t?.ask==='string')):[]
    }catch{return []}
  }
  function freshReview(ids){
    const sample=listKey(ids)===listKey(sampleIDs)
    const state={ids:ids.slice(),need:sample?45:null,terms:Object.fromEntries(ids.map(id=>[id,copy(sample?example[id]:{})])),tasks:copy(sample?tasks:[])}
    window.redlines.init(state)
    return state
  }
  const datesDiffer=(a,b)=>(a.renewal||'')!==(b.renewal||'') ||
    (a.auto||'unknown')!==(b.auto||'unknown') || (a.notice??null)!==(b.notice??null)
  function withTrackedDates(draft,choice){
    const current=draft.terms[choice?.id]
    if(!current || current.renewalEdited || !datesDiffer(choice,current))return draft
    // A tracked date is useful context but never evidence of a contract clause.
    Object.assign(current,{renewal:choice.renewal||'',auto:choice.auto||'unknown',
      notice:choice.notice??null,renewalRef:'Tracked dates · Confirm against the contract',renewalQuote:''})
    return draft
  }
  // The editor owns its draft. Monitoring only receives a snapshot after the reader chooses.
  function readReview(ids,choice){
    const scope=listKey(ids)
    if(sessions.has(scope))return withTrackedDates(copy(sessions.get(scope)),choice)
    const saved=library().find(r=>listKey(r.ids)===scope)
    if(choice?.terms && ids.includes(choice.id) && ids.every(id=>choice.terms[id]) &&
       (!saved || choice.reviewedAt>(saved.savedAt||0))){
      return withTrackedDates(copy({ids,need:choice.need??null,terms:choice.terms,tasks:choice.tasks||[],redlines:choice.redlines}),choice)
    }
    return withTrackedDates(saved||freshReview(ids),choice)
  }
  window.termReview=(host,{esc,date,link,panel,drawer,suppliers,sample,view,target=[],evidence=[],journey,importing})=>{
    const ids=suppliers.map(c=>c.id), scope=listKey(ids), brief=view==='brief'
    const fresh=()=>freshReview(ids)
    const saved=()=>library().find(r=>listKey(r.ids)===scope)
    const choice=journey?.choice
    const chosen=suppliers.find(c=>c.id===choice?.id)
    let state=readReview(ids,choice)
    const remember=()=>sessions.set(scope,state)
    remember()
    const t=id=>state.terms[id]
    const plan=c=>window.pulseWatch.plan(c.renewal,c)
    const summary=(c,topic)=>{
      if(topic==='exit')return [valid(c.days)?days(c.days)+' of access.':'',c.exit].filter(Boolean).join(' ')
      if(topic!=='renewal')return c[topic]||''
      const p=plan(c)
      if(c.auto==='no')return 'No auto-renewal.'+(p?' Term ends '+date(p.date)+'.':'')
      if(!p)return c.auto==='yes'?'Auto-renews. Date unknown.':''
      if(c.auto!=='yes')return date(p.date)+' · Auto-renewal unknown'
      return 'Renews '+date(p.date)+'. '+(p.by?days(p.notice)+' of notice. Notice by '+date(p.by)+'.':'Notice period unknown.')
    }
    const overlay=window.pulseOverlay
    const decision=()=>{
      const card=overlay.derive({kind:'contracts',sample,suppliers,terms:state.terms,need:state.need})
      if(pair&&card.command==='exit'&&card.rows.some(r=>r.diff<0))
        return {...card,action:'Compare exit clauses',command:'matrix'}
      return card
    }
    const pair=sample&&view==='contracts'
    let review,comparison
    const intro=sample?'Fictional review · May 3, 2027':window.pulseSample?.enabled?'Fictional contract terms and decisions · Public supplier records':'Manual review · Use nonconfidential examples only'
    const action=(s,label,cls='')=>`<button type="button" class="tr-btn ${cls}" data-tr-${s}>${label}</button>`
    const label=(c,i)=>`<strong class="tr-company" style="--tr-color:${colors[i]}">${esc(c.name)}</strong>`
    function bars() {
      const max=Math.max(1,state.need,...ids.map(id=>t(id).days||0))
      const scale=n=>100*n/max+'%'
      return suppliers.map((c,i)=>{
        const v=t(c.id), known=valid(v.days), {delta,kind,state:signal}=review.rows[i]
        return `<div class="tr-bar" style="--tr-color:${colors[i]}">
          ${label(c,i)}<b>${known?days(v.days):''}</b>
          <span class="tr-track" aria-hidden="true"><i style="width:${known?scale(v.days):'0'}"></i>${valid(state.need)?`<em style="left:${scale(state.need)}"></em>`:''}</span>
          <span class="tr-gap ${kind}" data-tr-gap="${c.id}">${overlay.label({state:signal,label:delta})}</span></div>`
      }).join('')
    }
    function cell(c,id,topic){
      const p=topic==='renewal'?plan(c):null
      const quote=c[topic+'Quote'], ref=c[topic+'Ref']
      return `<div class="tr-cell">
        ${c[topic+'Imported']?'<small class="tr-entered">Imported into draft</small>':c[topic+'Edited']?'<small class="tr-entered">Manually entered</small>':''}
        ${p?.by?`<b data-tr-deadline="${id}">Notice by ${date(p.by)}</b><div>${days(p.notice)} before ${date(p.date)}</div>`:esc(summary(c,topic))||'<span class="tr-unknown">Unknown</span>'}
        ${quote?`<details><summary>${esc(ref||'Excerpt')}</summary><q>${esc(quote)}</q></details>`:ref?`<small>${esc(ref)}</small>`:''}
      </div>`
    }
    function matrix(){
      return `${ids.length>2?'<span class="tr-swipe" hidden>Scroll sideways to compare all suppliers →</span>':''}
        <div class="tr-grid" style="--tr-cols:${ids.length}" role="region" tabindex="0" aria-label="Contract terms by supplier">
        <div class="tr-matrix">
          <div class="tr-row tr-first"><h3>Contract terms</h3>
            ${suppliers.map((c,i)=>`<div>${label(c,i)}${action('edit="'+c.id+'"',sample||Object.keys(t(c.id)).length?'Edit terms':'Add terms','tr-link')}</div>`).join('')}
          </div>
          ${topics.map(([k,title])=>`<div class="tr-row"><strong>${title}</strong>${ids.map(id=>cell(t(id),id,k)).join('')}</div>`).join('')}
        </div></div>
        <p class="tr-note">Verify calendar days and delivery rules against the contract. A missing reference leaves a term unconfirmed.</p>`
    }
    const taskScope=task=>suppliers.find(c=>c.id===task.supplier)?.name||'All suppliers'
    function briefBody(){
      return `<div class="tr-heading"><h2>Decision brief</h2>${action('download','Download Markdown ↓','tr-primary')}</div>
        ${chosen?`<div class="tr-reason"><strong>Monitoring ${esc(chosen.name)}</strong><p>${esc(choice.rationale||'No reason recorded.')}</p></div>`:'<p>No supplier selected for monitoring.</p>'}
        ${window.redlineView.brief(state,suppliers,journey,esc)}
        <div class="tr-heading"><h3>Questions to resolve</h3>${action('actions',state.tasks.length?'Edit follow-ups':'Add follow-ups')}</div>
        <div class="tr-tasks">${state.tasks.map(task=>`<div><strong>${esc(task.owner||'Unassigned')}<small>${esc(taskScope(task))}</small></strong><span>${task.due?date(task.due):'Date open'}</span><p>${esc(task.ask)}</p></div>`).join('')||'<p>Assign a question to a reviewer before negotiations.</p>'}</div>
        <h3>Supplier evidence</h3>
        ${suppliers.map((c,i)=>`<div class="tr-source">${label(c,i)}<div>${evidence.filter(e=>e.id===c.id).map(e=>`<p>${esc(e.text)} ${e.url?link(e.url,'Source'):''}</p>`).join('')||'No evidence available.'}</div></div>`).join('')}`
    }
    function draw(note=''){
      const has=saved()
      window.redlines.init(state)
      review=decision()
      if(view==='redlines'){
        window.redlineView.mount(host,{state,suppliers,topics,target,journey,esc,date,panel,drawer,overlay,note,saveFailed,has,savedWhere})
        return
      }
      host.innerHTML=`<section class="tr">
        <div class="tr-status" role="status">${esc(note)}</div>
        ${brief?briefBody():''}
        ${pair?'<div class="pair-overview">':''}
        <div class="tr-attention" aria-live="polite">${overlay.render(saveFailed?overlay.derive({stopped:true,download:true}):review)}</div>
        <div class="tr-visual">
          <div class="tr-heading"><h2>${pair?'Exit access':'Time to move your data'}</h2>
            <label>Days needed <input type="number" min="1" max="9999" step="1" id="tr-need" placeholder="Days" value="${state.need??''}"></label></div>
          <div class="tr-bars">${bars()}</div>
          ${pair?'':'<span class="tr-hint">Confirm which data and settings you can export during the access period.</span>'}
        </div>
        ${pair?'</div><div data-pair-view></div>':''}
        <div class="tr-tools">
          <span data-question-count>${chosen?'Monitoring '+esc(chosen.name):state.tasks.length+' follow-up question'+(state.tasks.length===1?'':'s')}</span>
          <details class="tr-options room-detail">
            <summary>Drafts</summary><div>
            ${library().length?action('saved','Saved reviews ('+library().length+')','tr-link'):''}
            ${action('reset',sample?'Reset sample':'Clear draft','tr-link')}
            </div>
          </details>
          ${action('save',saveFailed?'Retry save':has?'Update draft':'Save draft')}
          ${journey?`<button type="button" class="tr-btn tr-primary tr-choose" data-tr-decide ${saveFailed?'disabled':''}>${chosen?'Review decision':'Choose supplier'} →</button>`:''}
        </div>
        ${pair?'':matrix()}
        <div class="tr-heading"><span class="tr-note">Use nonconfidential examples only. Saved reviews stay ${savedWhere}. No files are uploaded.</span>
        <a href="${journey?journey.href(brief?'decide':'brief'):'#diligence/pro'+(brief?'':'/brief')}">${brief?'Back to contracts':'Open decision brief'} →</a></div>
      </section>`
      const grid=host.querySelector('.tr-grid'), hint=host.querySelector('.tr-swipe')
      if(hint){
        const check=()=>{hint.hidden=grid.scrollWidth<=grid.clientWidth+1}
        check()
        const observer=new ResizeObserver(()=>{if(grid.isConnected)check();else observer.disconnect()})
        observer.observe(grid)
      }
      if(pair)comparison=window.pairView(host,{state,esc,panel,drawer,overlay,journey,chosen,label,suppliers})
      const input=host.querySelector('#tr-need')
      input.oninput=()=>{
        state.need=input.validity.valid?parse(input.value):null
        review=decision()
        if(!saveFailed)host.querySelector('.tr-attention').innerHTML=overlay.render(review)
        host.querySelector('.tr-bars').innerHTML=bars()
        if(pair)comparison.refresh()
        host.querySelector('.tr-status').textContent=input.validity.valid?'':'Enter a whole number from 1 to 9,999.'
      }
    }
    const field=(name,title,v,type='text')=>`<label>${title}<input name="${name}" type="${type}" value="${esc(v??'')}" ${type==='number'?'min="0" max="9999" step="1"':type==='date'?'min="1000-01-01" max="9999-12-31"':'maxlength="350"'}></label>`
    const cancel=action('cancel','Cancel','tr-link')
    function chooseSupplier(){
      panel('Supplier decision',`<form class="tr-form" id="tr-choice">
        <h2>Which supplier will you monitor?</h2>
        <label>Supplier<select name="supplier" required>
          <option value="">Choose a supplier</option>
          ${suppliers.map(c=>`<option value="${esc(c.id)}" ${c===chosen?'selected':''}>${esc(c.name)}</option>`).join('')}
        </select></label>
        <div class="tr-choice-summary" aria-live="polite"></div>
        <label>Reason for this choice (optional)<textarea name="rationale" maxlength="1000" placeholder="What should your team revisit before renewal?"></textarea></label>
        <p>${window.pulseSample?.enabled?'Fictional contract terms. ':''}Save this review for monitoring. No agreement is signed or sent.</p>
        <p>Use nonconfidential examples. This decision stays ${savedWhere}.</p>
        <div class="tr-footer"><button type="submit" class="tr-btn tr-primary">Save and monitor →</button>${cancel}</div></form>`)
      const form=drawer.querySelector('#tr-choice'), {supplier,rationale}=form.elements
      const notes=new Map(chosen?[[chosen.id,choice.rationale||'']]:[])
      rationale.oninput=()=>notes.set(supplier.value,rationale.value)
      const preview=()=>{
        const id=supplier.value, row=review.rows.find(r=>r.id===id)
        const box=form.querySelector('.tr-choice-summary')
        rationale.value=notes.get(id)||''
        rationale.disabled=!row
        box.hidden=!row
        if(!row)return
        const n=state.tasks.filter(task=>!task.supplier||task.supplier===id).length
        const draft=t(id)
        const conflict=id===choice?.id && datesDiffer(choice,draft)
        const dates=conflict?`<label>Dates to monitor<select name="dates">
          <option value="current">Keep tracked dates</option>
          <option value="draft">Use draft terms</option>
        </select></label><p>Tracked · ${esc(summary(choice,'renewal')||'Unknown')}</p>`:''
        box.innerHTML=`<p>${overlay.label({state:row.state,label:'Exit window · '+row.delta})}</p>
          ${dates}<p>${conflict?'Draft · ':''}${esc(summary(draft,'renewal')||'Renewal date unknown.')}</p>
          <p>${n} follow-up question${n===1?'':'s'} for ${esc(row.name)}.</p>`
      }
      supplier.onchange=preview
      preview()
      form.querySelector('[data-tr-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        const id=supplier.value
        if(!ids.includes(id))return
        const snapshot=copy({...state,...t(id),choice:id,rationale:rationale.value.trim(),reviewedAt:Date.now()})
        if(form.elements.dates?.value==='current'){
          for(const k of ['renewal','auto','notice'])snapshot[k]=choice[k]
        }
        drawer.close()
        journey.choose(id,snapshot)
      }
      supplier.focus()
    }
    function importTerms(editor){
      const selected=editor?[editor.company]:suppliers
      const values=id=>editor?Object.fromEntries(new FormData(editor.form)):t(id)
      window.importContract({host,esc,topics,suppliers:selected,preferred:chosen?.id,values,editing:!!editor,
        apply(id,patch,used){
          if(editor){
            for(const [name,value] of Object.entries(patch))editor.form.elements[name].value=value??''
            for(const topic of used)editor.imports.add(topic)
            editor.preview()
            editor.form.querySelector('[role=status]').textContent='Imported into this form. Apply terms to update your draft.'
            return
          }
          const v=t(id)
          Object.assign(v,patch)
          for(const k of used){
            v[k+'Edited']=true
            v[k+'Imported']=true
          }
          draw('Added '+used.length+(used.length===1?' term':' terms')+' to the draft for '+suppliers.find(c=>c.id===id).name+'. The watchlist is unchanged.')
          host.querySelector('.tr-status').scrollIntoView({block:'nearest'})
        }
      })
    }
    function edit(c){
      const id=c.id, v=t(id), list=sample?null:window.pulseWatch.active()
      const watchDate=list?.renewals[id]
      panel('Review contract terms',`<form class="tr-form" id="tr-editor">
        <h2>${esc(c.name)}</h2><p>${window.pulseSample?.enabled?'Fictional contract terms. ':''}Use nonconfidential examples only. Leave unconfirmed terms blank. Check the contract before relying on dates.</p>
        <button type="button" data-import-contract>Import contract</button><p role="status"></p>
        ${topics.map(([k,title])=>`<fieldset><legend>${title}</legend>
          ${k==='exit'?field('days','Days of access after exit',v.days,'number'):''}
          ${k==='renewal'?`${watchDate?action('import','Use active watchlist dates','tr-link'):''}
            ${field('renewal','Renewal or end date',v.renewal,'date')}
            <div class="tr-pair"><label>Auto-renews<select name="auto"><option value="unknown">Unknown</option>
              <option value="yes" ${v.auto==='yes'?'selected':''}>Yes</option>
              <option value="no" ${v.auto==='no'?'selected':''}>No</option></select></label>
              ${field('notice','Notice in calendar days',v.notice,'number')}</div>
            <output></output>`:
            `<label>${k==='exit'?'Export rights and assistance':'Term or open question'}<textarea name="${k}" maxlength="1000">${esc(v[k]||'')}</textarea></label>`}
          <div class="tr-pair">${field(k+'Ref','Source or clause',v[k+'Ref'])}${field(k+'Quote','Short excerpt',v[k+'Quote'])}</div>
        </fieldset>`).join('')}
        <div class="tr-footer"><button type="submit" class="tr-btn tr-primary">Apply terms</button>${cancel}</div></form>`)
      const form=drawer.querySelector('#tr-editor'), fields=form.elements
      const preview=()=>{
        fields.notice.disabled=fields.auto.value!=='yes'
        const p=plan({renewal:fields.renewal.value,auto:fields.auto.value,notice:parse(fields.notice.value)})
        form.querySelector('output').textContent=p?.by?'Notice by '+date(p.by):''
      }
      const importBtn=form.querySelector('[data-tr-import]')
      if(importBtn)importBtn.onclick=()=>{
        fields.renewal.value=watchDate
        fields.auto.value=list.contracts[id]?.auto||'unknown'
        fields.notice.value=list.contracts[id]?.notice??''
        fields.renewalRef.value='Active watchlist'
        fields.renewalQuote.value=''
        preview()
      }
      form.oninput=preview
      const imports=new Set()
      form.querySelector('[data-import-contract]').onclick=()=>importTerms({company:c,form,preview,imports})
      preview()
      form.querySelector('[data-tr-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        const next=Object.fromEntries(new FormData(form))
        for(const k of ['days','notice'])next[k]=parse(next[k]||'')
        for(const [k] of topics){
          const keys=[k,...(k==='renewal'?['notice','auto']:k==='exit'?['days']:[])]
          const changed=keys.some(key=>(next[key]??(key==='auto'?'unknown':''))!==(v[key]??(key==='auto'?'unknown':'')))
          const fixture=sample?example[id]:window.pulseSample?.enabled&&v[k+'Ref']?.startsWith('Fictional draft')?v:null
          if(changed && fixture&&!imports.has(k))for(const suffix of ['Quote','Ref']){
            const field=k+suffix
            if(next[field]===fixture[field])next[field]=''
          }
          if(k==='renewal' && changed && next.renewalRef===v.renewalRef && v.renewalRef==='Tracked dates · Confirm against the contract')next.renewalRef=''
          next[k+'Edited']=v[k+'Edited']||changed||[k+'Ref',k+'Quote'].some(key=>next[key]!== (v[key]||''))
          if(imports.has(k)||v[k+'Imported']&&!changed)next[k+'Imported']=true
        }
        state.terms[id]=next
        drawer.close()
        draw('Applied to this draft. Save the review to keep your changes '+savedWhere+'.')
        host.querySelector(`[data-tr-edit="${id}"]`)?.focus({preventScroll:true})
      }
    }
    function editTasks(){
      panel('Follow-up questions',`<form id="tr-followups" class="tr-form">
        <h2>Assign the next questions</h2><p>Leave a question blank to remove it. This list sends no notifications.</p>
        <div class="tr-fields"></div>${action('add','＋ Add question')}
        <div class="tr-footer"><button type="submit" class="tr-btn tr-primary">Apply follow-ups</button>${cancel}</div></form>`)
      const form=drawer.querySelector('#tr-followups'), rows=form.querySelector('.tr-fields')
      const add=task=>rows.insertAdjacentHTML('beforeend',`<fieldset><legend>Follow-up ${rows.children.length+1}</legend>
          <label>Applies to<select name="supplier"><option value="">All suppliers</option>${suppliers.map(c=>`<option value="${esc(c.id)}" ${task.supplier===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label>Question<textarea name="ask" maxlength="800">${esc(task.ask||'')}</textarea></label>
          <div class="tr-pair">${field('owner','Owner',task.owner)}${field('due','Due date',task.due,'date')}</div></fieldset>`)
      ;(state.tasks.length?state.tasks:[{}]).forEach(add)
      form.querySelector('[data-tr-add]').onclick=()=>{add({});rows.lastElementChild.querySelector('textarea').focus()}
      form.querySelector('[data-tr-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        state.tasks=[...rows.children].map(f=>Object.fromEntries([...f.elements].map(i=>[i.name,i.value.trim()]))).filter(t=>t.ask)
        drawer.close()
        draw(chosen?'Draft updated. Review the decision to update monitoring.':'Follow-ups updated in this draft.')
      }
    }
    function write(records){
      try{
        if(records.length)storage().setItem(key,JSON.stringify(records))
        else storage().removeItem(key)
        return true
      }catch{return false}
    }
    function shelf(){
      const records=library()
      panel('Saved '+savedWhere,`<div class="tr-form"><h2>Saved reviews</h2>
        <p>Opening a saved review replaces any unsaved changes for that shortlist. Removing it clears that draft too.</p>
        ${records.map((r,i)=>`<fieldset><legend>${esc(names(r.ids))}</legend>
          <p>${r.ids.includes('sample-a')||window.pulseSample?.enabled?'Fictional sample':'Manual terms'} · ${esc(r.savedOn||'')}</p>
          <div class="tr-heading">${action('load="'+i+'"','Open review','tr-primary')}${action('delete="'+i+'"','Remove','tr-link')}</div></fieldset>`).join('')}</div>`)
      drawer.querySelectorAll('[data-tr-load]').forEach(b=>b.onclick=()=>{
        const r=records[b.dataset.trLoad]
        sessions.set(listKey(r.ids),r)
        drawer.close()
        if(listKey(r.ids)===scope){state=r;draw('Saved review opened.')}
        else location.hash='#diligence/pro/contracts/'+r.ids.map(encodeURIComponent).join('/')
      })
      drawer.querySelectorAll('[data-tr-delete]').forEach(b=>b.onclick=()=>{
        if(!b.dataset.confirm){b.dataset.confirm='yes'; b.textContent='Confirm removal'; return}
        const remove=listKey(records[b.dataset.trDelete].ids)
        drawer.close()
        if(!write(library().filter(r=>listKey(r.ids)!==remove)))return draw('Could not remove this review from browser storage.')
        sessions.delete(remove)
        if(remove===scope){state=fresh();remember()}
        draw('Review removed from this browser.')
      })
    }
    function download(){
      const md=v=>String(v??'').replace(/\s+/g,' ').replace(/[\\\x60*_{}\[\]()<>#+!|]/g,'\\$&')
      const lines=['# Supplier decision brief','',intro,'',chosen?'Monitoring '+md(chosen.name)+'. '+md(choice.rationale||'No reason recorded.'):'No supplier selected for monitoring.','',state.need?'Migration target of '+days(state.need)+'.':'No migration target entered.','','## Questions to resolve','']
      for(const task of state.tasks)lines.push(`- ${md(taskScope(task))} · ${md(task.owner||'Unassigned')} · ${md(task.due||'Date open')} · ${md(task.ask)}`)
      if(!state.tasks.length)lines.push('No questions entered.')
      lines.push(...window.redlineView.markdown(state,suppliers,md))
      if(sample){
        lines.push('','## Contract differences for review','')
        for(const row of window.agreementPair.compare(state)){
          if(row.kind==='same')continue
          lines.push('### '+md(row.title)+' · '+md(row.label),'', 'Supplier A · '+md(row.a),'Supplier B · '+md(row.b),'',md(row.impact),'')
        }
      }
      for(const c of suppliers){
        const v=t(c.id)
        lines.push('','## '+md(c.name),'')
        for(const e of evidence.filter(e=>e.id===c.id))lines.push(md(e.text),/^https?:\/\//.test(e.url)?e.url:'')
        lines.push('',review.rows.find(row=>row.id===c.id).delta,'')
        for(const [k,title] of topics){
          const source=[v[k+'Ref'],v[k+'Quote'],v[k+'Edited']?'Edited manually':''].filter(Boolean).map(md).join(' · ')
          lines.push(`- **${title}**  ${md(summary(v,k)||'Unconfirmed')}${source?' · '+source:''}`)
        }
      }
      lines.push('','Verify dates, delivery rules and unresolved terms against the signed agreements.','')
      const href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/markdown;charset=utf-8'}))
      const a=document.createElement('a'); a.href=href; a.download='supplier-decision-brief.md'; a.click()
      setTimeout(()=>URL.revokeObjectURL(href),1500)
    }
    host.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      const has=k=>b.hasAttribute('data-tr-'+k)
      if((has('save')||has('decide')||has('download')||b.dataset.ho==='download')&&host.querySelector('#tr-need')?.reportValidity()===false)return
      if(b.dataset.ho==='target')host.querySelector('#tr-need').focus()
      else if(b.dataset.ho==='exit')edit(suppliers.find(c=>c.id===review.id))
      else if(b.dataset.ho==='matrix'){
        if(pair)comparison.show('exit')
        else host.querySelector('.tr-grid').focus()
      }
      else if(has('edit'))edit(suppliers.find(c=>c.id===b.dataset.trEdit))
      else if(has('actions'))editTasks()
      else if(has('decide')&&!saveFailed)chooseSupplier()
      else if(has('download')||b.dataset.ho==='download')download()
      else if(has('saved'))shelf()
      else if(has('reset')){state=fresh();remember();draw('Draft reset. Saved reviews are unchanged.')}
      else if(has('save')){
        const r={...state,savedAt:Date.now(),savedOn:window.pulseSample?.enabled?date(window.pulseSample.today):new Date().toLocaleDateString('en-US',{dateStyle:'medium'})}
        saveFailed=!write([r,...library().filter(item=>listKey(item.ids)!==scope)])
        draw(saveFailed?'Could not save. Download the brief to keep a copy.':window.pulseSample?.enabled?'Review saved until replay or reload.':'Review saved in this browser only.')
      }
    }
    draw(saved()?'A saved draft is available '+savedWhere+'.':'')
    if(importing){
      history.replaceState(null,'',journey.href('decide'))
      importTerms()
    }
  }
  window.termReview.read=readReview
  // The front door can illustrate the fictional clauses without reading a draft.
  window.termReview.example=()=>freshReview(sampleIDs)
  window.termReview.latestIds=()=>library()[0]?.ids.slice()
})()
