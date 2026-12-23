// Private draft values are never attached to D, the shared brief or the agent view.
;(() => {
  'use strict'
  const key='pulse-2030-terms-v1', sessions=new Map()
  const storage=()=>window.pulseSample?.storage||window.localStorage
  const savedWhere=window.pulseSample?.enabled?'until replay or reload':'in this browser'
  let saveFailed=false
  const colors=['#205dda','#008477','#8148c8','#b75017']
  const example={
    'sample-a':{
      days:15,exit:'Read-only access and log export. Rule export is not specified in the draft.',
      exitRef:'§12',exitQuote:'15 days of read-only access',
      data:'Service delivery only. Encryption at rest.',dataRef:'Data terms §4',
      deletion:'Deletion schedule unavailable for review.',
      incident:'Within 24 hours of confirmed unauthorized access.',incidentRef:'§8',incidentQuote:'after confirming unauthorized access',
      renewal:'2027-09-30',auto:'yes',notice:90,renewalRef:'§6',
      support:'Existing support lead through September.',supportRef:'April 12 acquisition update'
    },
    'sample-b':{
      days:60,exit:'Log and rule export in JSON. Includes 20 hours of migration help.',
      exitRef:'§9',exitQuote:'60 days to export logs and rules in JSON',
      data:'Service delivery only. Encryption at rest.',dataRef:'Data terms §§3–5',
      deletion:'All copies within 30 days after the export window, with written confirmation.',deletionRef:'Data terms §§3–5',
      incident:'Within 48 hours of suspected unauthorized access.',incidentRef:'§7',incidentQuote:'after first suspecting unauthorized access',
      renewal:'2027-09-30',auto:'yes',notice:30,renewalRef:'§5',
      support:'New operations chief. Support contact unconfirmed.',supportRef:'April 14 leadership announcement'
    }
  }
  const tasks=[
    {owner:'Adviser and Finance',due:'2027-05-07',ask:'Can B document committed financing for the debt coming due?'},
    {owner:'Procurement',due:'2027-05-10',ask:'Will A provide access for the full migration, let us export rules and confirm a deletion schedule?'},
    {owner:'Legal and the CISO',due:'2027-05-12',ask:'Which incident trigger meets our needs? Confirm how and where to send renewal notices.'}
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
  window.termReview=(host,{esc,date,link,panel,drawer,suppliers,sample,view,evidence=[]})=>{
    const ids=suppliers.map(c=>c.id), scope=listKey(ids), brief=view==='brief'
    const fresh=()=>({ids,need:sample?45:null,terms:Object.fromEntries(ids.map(id=>[id,copy(sample?example[id]:{})])),tasks:copy(sample?tasks:[])})
    const saved=()=>library().find(r=>listKey(r.ids)===scope)
    let state=sessions.get(scope)||saved()||fresh()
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
    const decision=()=>overlay.derive({kind:'contracts',sample,suppliers,terms:state.terms,need:state.need})
    let review
    const intro=sample?'Fictional review · May 3, 2027':'Manual review · Use nonconfidential examples only'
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
        ${c[topic+'Edited']?'<small class="tr-entered">Manually entered</small>':''}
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
    function briefBody(){
      return `<div class="tr-heading"><h2>Decision brief</h2>${action('download','Download Markdown ↓','tr-primary')}</div>
        <div class="tr-heading"><h3>Questions to resolve</h3>${action('actions',state.tasks.length?'Edit follow-ups':'Add follow-ups')}</div>
        <div class="tr-tasks">${state.tasks.map(task=>`<div><strong>${esc(task.owner||'Unassigned')}</strong><span>${task.due?date(task.due):'Date open'}</span><p>${esc(task.ask)}</p></div>`).join('')||'<p>Assign a question to a reviewer before negotiations.</p>'}</div>
        <h3>Supplier evidence</h3>
        ${suppliers.map((c,i)=>`<div class="tr-source">${label(c,i)}<div>${evidence.filter(e=>e.id===c.id).map(e=>`<p>${esc(e.text)} ${e.url?link(e.url,'Source'):''}</p>`).join('')||'No evidence available.'}</div></div>`).join('')}`
    }
    function draw(note=''){
      const has=saved()
      review=decision()
      host.innerHTML=`<section class="tr">
        <div class="tr-status" role="status">${esc(note)}</div>
        ${brief?briefBody():''}
        <div class="tr-attention" aria-live="polite">${overlay.render(saveFailed?overlay.derive({stopped:true,download:true}):review)}</div>
        <div class="tr-visual">
          <div class="tr-heading"><h2>Time to move your data</h2>
            <label>Days needed <input type="number" min="1" max="9999" step="1" id="tr-need" placeholder="Days" value="${state.need??''}"></label></div>
          <div class="tr-bars">${bars()}</div>
          <span class="tr-hint">Confirm which data and settings you can export during the access period.</span>
        </div>
        <div class="tr-tools">
          <span>${intro}</span>
          <details class="tr-options room-detail">
            <summary>Drafts</summary><div>
            ${library().length?action('saved','Saved reviews ('+library().length+')','tr-link'):''}
            ${action('reset',sample?'Reset sample':'Clear draft','tr-link')}
            </div>
          </details>
          ${action('save',saveFailed?'Retry save':has?'Update saved review':'Save review',brief?'':'tr-primary')}
        </div>
        ${matrix()}
        <div class="tr-heading"><span class="tr-note">Use nonconfidential examples only. Saved reviews stay ${savedWhere}. No files are uploaded.</span>
        <a href="#diligence/pro${brief?'':'/brief'}">${brief?'Back to contracts':'Open decision brief'} →</a></div>
      </section>`
      const grid=host.querySelector('.tr-grid'), hint=host.querySelector('.tr-swipe')
      if(hint){
        const check=()=>{hint.hidden=grid.scrollWidth<=grid.clientWidth+1}
        check()
        const observer=new ResizeObserver(()=>{if(grid.isConnected)check();else observer.disconnect()})
        observer.observe(grid)
      }
      const input=host.querySelector('#tr-need')
      input.oninput=()=>{
        state.need=input.validity.valid?parse(input.value):null
        review=decision()
        if(!saveFailed)host.querySelector('.tr-attention').innerHTML=overlay.render(review)
        host.querySelector('.tr-bars').innerHTML=bars()
        host.querySelector('.tr-status').textContent=input.validity.valid?'':'Enter a whole number from 1 to 9,999.'
      }
    }
    const field=(name,title,v,type='text')=>`<label>${title}<input name="${name}" type="${type}" value="${esc(v??'')}" ${type==='number'?'min="0" max="9999" step="1"':type==='date'?'min="1000-01-01" max="9999-12-31"':'maxlength="350"'}></label>`
    const cancel=action('cancel','Cancel','tr-link')
    function edit(c){
      const id=c.id, v=t(id), list=sample?null:window.pulseWatch.active()
      const watchDate=list?.renewals[id]
      panel('Review contract terms',`<form class="tr-form" id="tr-editor">
        <h2>${esc(c.name)}</h2><p>Use nonconfidential examples only. Leave unconfirmed terms blank. Check the contract before relying on dates.</p>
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
      preview()
      form.querySelector('[data-tr-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        const next=Object.fromEntries(new FormData(form))
        for(const k of ['days','notice'])next[k]=parse(next[k]||'')
        for(const [k] of topics){
          const keys=[k,...(k==='renewal'?['notice','auto']:k==='exit'?['days']:[])]
          const changed=keys.some(key=>(next[key]??(key==='auto'?'unknown':''))!==(v[key]??(key==='auto'?'unknown':'')))
          if(changed && sample)for(const suffix of ['Quote','Ref']){
            const field=k+suffix
            if(next[field]===example[id][field])next[field]=''
          }
          next[k+'Edited']=v[k+'Edited']||changed||[k+'Ref',k+'Quote'].some(key=>next[key]!== (v[key]||''))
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
          <label>Question<textarea name="ask" maxlength="800">${esc(task.ask||'')}</textarea></label>
          <div class="tr-pair">${field('owner','Owner',task.owner)}${field('due','Due date',task.due,'date')}</div></fieldset>`)
      ;(state.tasks.length?state.tasks:[{}]).forEach(add)
      form.querySelector('[data-tr-add]').onclick=()=>{add({});rows.lastElementChild.querySelector('textarea').focus()}
      form.querySelector('[data-tr-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        state.tasks=[...rows.children].map(f=>Object.fromEntries([...f.elements].map(i=>[i.name,i.value.trim()]))).filter(t=>t.ask)
        drawer.close()
        draw('Follow-ups updated in this draft.')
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
          <p>${r.ids.includes('sample-a')?'Fictional sample':'Manual terms'} · ${esc(r.savedOn||'')}</p>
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
      const lines=['# Supplier decision brief','',intro,'',state.need?'Migration target of '+days(state.need)+'.':'No migration target entered.','','## Questions to resolve','']
      for(const task of state.tasks)lines.push(`- ${md(task.owner||'Unassigned')} · ${md(task.due||'Date open')} · ${md(task.ask)}`)
      if(!state.tasks.length)lines.push('No questions entered.')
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
      if((has('save')||has('download')||b.dataset.ho==='download')&&!host.querySelector('#tr-need').reportValidity())return
      if(b.dataset.ho==='target')host.querySelector('#tr-need').focus()
      else if(b.dataset.ho==='exit')edit(suppliers.find(c=>c.id===review.id))
      else if(b.dataset.ho==='matrix')host.querySelector('.tr-grid').focus()
      else if(has('edit'))edit(suppliers.find(c=>c.id===b.dataset.trEdit))
      else if(has('actions'))editTasks()
      else if(has('download')||b.dataset.ho==='download')download()
      else if(has('saved'))shelf()
      else if(has('reset')){state=fresh();remember();draw('Draft reset. Saved reviews are unchanged.')}
      else if(has('save')){
        const r={...state,savedOn:window.pulseSample?.enabled?date(window.pulseSample.today):new Date().toLocaleDateString('en-US',{dateStyle:'medium'})}
        saveFailed=!write([r,...library().filter(item=>listKey(item.ids)!==scope)])
        draw(saveFailed?'Could not save. Download the brief to keep a copy.':window.pulseSample?.enabled?'Review saved until replay or reload.':'Review saved in this browser only.')
      }
    }
    draw(saved()?'A saved review is available in this browser.':'')
  }
})()
