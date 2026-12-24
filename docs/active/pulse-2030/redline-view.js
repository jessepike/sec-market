// Negotiations live inside a private review. A proposal never replaces evidence.
;(() => {
  'use strict'
  const model=window.redlines
  const title=(suppliers,id)=>suppliers.find(s=>s.id===id)?.name||'Unknown supplier'
  const counts=items=>{
    const resolved=items.filter(i=>i.status==='resolved').length
    const withdrawn=items.filter(i=>i.status==='withdrawn').length
    return (items.length-resolved-withdrawn)+' open · '+resolved+' resolved'+(withdrawn?' · '+withdrawn+' withdrawn':'')
  }
  const closed=i=>i.status==='resolved'||i.status==='withdrawn'
  const itemDate=i=>closed(i)?i.history.at(-1)?.at?.slice(0,10):i.due
  const dateLabel=i=>closed(i)?(i.status==='resolved'?'Checked ':'Withdrawn '):'Due '
  function brief(state,suppliers,journey,esc){
    const items=model.list(state)
    if(!items.length)return ''
    return `<section data-rl-brief>
      <div class="tr-heading"><h3>Redlines · ${counts(items)}</h3><a href="${journey.href('redlines')}">Review redlines →</a></div>
      ${items.map(i=>`<details><summary>${esc(title(suppliers,i.supplier))} · ${esc(i.title)} · ${esc(i.label)}</summary>
        <p>${esc(i.owner)}${itemDate(i)?' · '+dateLabel(i)+esc(itemDate(i)):''}</p>
        ${wording(i).map(([name,value])=>`<p><b>${name}</b> · ${esc(value)}</p>`).join('')}</details>`).join('')}
      <p class="tr-note">Review proposed language with counsel. The comparison shows the original offers and your edits.</p></section>`
  }
  function wording(i){
    return [['Migration check',i.warning],['Proposal',i.proposal],['Supplier response',i.counter],['Agreed wording',i.agreed],['Final wording',i.final],['Document',i.receipt]].filter(([,v])=>v)
  }
  function markdown(state,suppliers,md){
    const items=model.list(state)
    if(!items.length)return []
    const lines=['','## Redlines · '+counts(items),'','Review proposed language with counsel. No notices or agreements are sent.']
    for(const i of items){
      lines.push('','### '+md(title(suppliers,i.supplier))+' · '+md(i.title)+' · '+md(i.label),'',
        md(i.owner)+' · '+md(itemDate(i)?dateLabel(i)+itemDate(i):'No due date')+' · '+md(i.ref),'')
      for(const [name,value] of wording(i))lines.push('**'+name+'** '+md(value),'')
      for(const event of i.history)lines.push('- '+md([event.at,event.label,event.note].filter(Boolean).join(' · ')))
    }
    return lines
  }
  function mount(host,{state,suppliers,topics,target,esc,date,panel,drawer,overlay,note,saveFailed,has,savedWhere}){
    const name=id=>title(suppliers,id)
    const day=iso=>iso?date(iso):'No due date'
    const button=(action,text,primary=false)=>`<button type="button" class="tr-btn${primary?' rl-primary':''}" data-rl-${action}>${text}</button>`
    const marker=i=>overlay.label({state:i.state,label:i.label})
    const summary=i=>esc(i.owner||'Unassigned')+' · '+(itemDate(i)?dateLabel(i):'')+day(itemDate(i))
    let current
    const find=s=>host.querySelector(s)
    const same=(i,a,b)=>i.supplier===a&&i.topic===b
    const changes=(from,to)=>model.diff(from,to).map(({type,text})=>{
      const safe=esc(text)
      return type==='del'?'<del>'+safe+'</del>':type==='ins'?'<ins>'+safe+'</ins>':safe
    }).join('')
    function history(i){
      if(!i.history.length)return ''
      return `<details data-rl-history><summary>History (${i.history.length})</summary>
        ${i.history.slice().reverse().map(ev=>`<div class="rl-record">
          <b>${esc(ev.label)}</b> · ${esc(ev.at)}<p>${esc(ev.owner)}${ev.due?' · Due '+day(ev.due):''}</p>
          ${ev.note?`<p>${esc(ev.note)}</p>`:''}
          <details><summary>Wording at this step</summary>${wording(ev).map(([key,value])=>`<p><b>${key}</b> · ${esc(value)}</p>`).join('')}</details>
        </div>`).join('')}</details>`
    }
    function detail(i){
      const {status,tracked,original,proposal,agreed,counter}=i
      const stale=status==='stale',resolved=status==='resolved',verify=status==='agreed'
      const open=['draft','waiting','counter'].includes(status)
      const text=resolved?i.final:verify?agreed:proposal
      const heading=stale?'Previous proposal':resolved?'Verified wording':verify?'Agreed wording':'Proposed wording'
      const legend='<span><del>Removed</del> <ins>Added</ins></span>'
      const diff=`<p class="rl-diff">${changes(original,text)||'Enter proposed wording to begin.'}</p>`
      const gap=i.counterGap
      const linked=window.residual.list({...state,id:i.supplier,pro:true}).find(r=>r.topic===i.topic)
      const response=status==='counter'?`<div class="rl-reply">
          <strong>Supplier counteroffer${Number.isInteger(gap)&&gap>0?' · '+gap+' day'+(gap===1?'':'s')+' short':''}</strong>
          <p>${esc(counter)}</p></div>`:''
      const controls=!tracked?button('edit','Edit and track',true):
        stale?button('refresh','Review changes',true):
        verify?button('verify','Check final draft',true)+button('reopen','Reopen'):
        open?button('edit','Edit proposal',status!=='waiting')+
          (status!=='waiting'?button('waiting','Mark shared'):'')+
          button('counter',counter?'Update counter':'Record counter',status==='waiting')+
          button('agree','Record agreement'):
          button('reopen','Reopen')
      return `<article class="rl-detail" aria-labelledby="rl-heading">
        <div class="rl-cap">${tracked?marker(i):'<b>Suggested clause</b>'}<span>${summary(i)}</span></div>
        <h2 id="rl-heading" tabindex="-1">${esc(name(i.supplier))} · ${esc(i.title)}</h2>
        ${stale?'<p>The draft or requirement changed. Check the current source before continuing.</p>':''}
        ${resolved?`<p>Checked against ${esc(i.receipt)}.</p>`:verify?'<p>Check the agreed text against the final draft before closing this item.</p>':''}
        <div class="rl-paper">
          <div class="rl-cap"><b>${heading} · ${esc(i.ref)}</b>${resolved?'':legend}</div>
          ${resolved?`<p class="rl-final">${esc(text)}</p><details><summary>Show changes</summary><div class="rl-cap">${legend}</div>${diff}</details>`:diff}
        </div>
        ${response}
        ${status==='counter'&&gap===null&&i.warning?`<p>${esc(i.warning)}</p>`:''}
        ${(resolved||verify)&&i.warning?`<p class="rl-reply"><strong>${esc(i.warning)}</strong> ${linked?'See the signed agreement on your watchlist.':'Only the wording is being tracked.'}</p>`:''}
        <div class="rl-actions">${controls}
          ${linked?'<a class="rk-button" data-risk-watch href="#watchlists">View risk on watchlist →</a>':
            resolved?'<button type="button" class="rk-button" data-risk-handoff>Track risk after signing</button>':''}
        </div>
        <div class="rl-docs">
          <details data-rl-source><summary>Original clause</summary><p>${esc(original||'No source wording recorded. This is a proposed addition.')}</p></details>
          ${history(i)}
          ${text?button('download','Download text'):''}
          ${tracked&&(open||stale||verify)?button('withdraw','Withdraw'):''}
        </div>
      </article>`
    }
    function render(message='',focus=false){
      const rows=model.list(state)
      const [id,key]=target
      const valid=suppliers.some(c=>c.id===id)&&topics.some(([k])=>k===key)
      current=valid?model.get(state,id,key):rows[0]||model.get(state,suppliers[0].id,'exit')
      const selected=i=>same(i,current.supplier,current.topic)
      const options=rows.map(i=>`<button type="button" data-rl-row data-supplier="${esc(i.supplier)}" data-topic="${esc(i.topic)}" data-status="${esc(i.status)}" aria-pressed="${selected(i)}">
        <strong>${esc(name(i.supplier))} · ${esc(i.title)}</strong>
        ${marker(i)}<small>${summary(i)}</small></button>`).join('')
      host.innerHTML=`<section class="tr rl-work">
        <div class="tr-status" role="${saveFailed?'alert':'status'}">${esc(message)}</div>
        <div class="rl-layout">
          <section class="rl-list" aria-label="Tracked changes">
            <div class="rl-cap"><h2>${counts(rows)}</h2>${rows.length?button('jump','View list ↓'):''}${button('new','New redline')}</div>
            ${options||'<p>Choose a supplier and clause, then save the proposal to start tracking.</p>'}
          </section>
          ${detail(current)}
        </div>
        <div class="rl-footer"><span>Review suggestions with counsel. Nothing is sent or signed.</span>
          <span>${window.pulseSample?.enabled?'Replay resets changes.':'Save this review in this browser.'}
          <button class="tr-btn" data-tr-save>${saveFailed?'Retry save':has?'Update draft':'Save draft'}</button></span></div>
      </section>`
      const view=find('.rl-work')
      const jump=view.querySelector('[data-rl-jump]')
      if(jump)jump.onclick=()=>{
        const row=view.querySelector('[data-rl-row]')
        row.focus({preventScroll:true})
        row.scrollIntoView({block:'start'})
      }
      view.onclick=e=>{
        const el=e.target.closest('button')
        if(!el)return
        if(el.hasAttribute('data-rl-row'))return select(el.dataset.supplier,el.dataset.topic)
        if(el.hasAttribute('data-rl-new'))return choose()
        if(el.hasAttribute('data-risk-handoff'))return window.riskView.editor({panel,drawer,esc,date},'handoff',{
          state,line:current,done:()=>render('Signed terms and residual risk recorded. Review the risk on your watchlist.',true)
        })
        if(el.hasAttribute('data-rl-download')){
          const a=document.createElement('a')
          a.href=URL.createObjectURL(new Blob([current.final||current.agreed||current.proposal],{type:'text/plain;charset=utf-8'}))
          a.download='clause-'+current.topic+'.txt'
          a.click()
          return setTimeout(()=>URL.revokeObjectURL(a.href),1500)
        }
        for(const action of ['edit','counter','waiting','agree','verify','reopen','refresh','withdraw']){
          if(el.hasAttribute('data-rl-'+action))return transition(current,action)
        }
      }
      if(focus){
        const box=find('.rl-detail')
        find('#rl-heading').focus({preventScroll:true})
        if(box.getBoundingClientRect().top<0||matchMedia('(max-width: 800px)').matches)
          box.scrollIntoView({block:'start'})
      }
    }
    function select(id,topic,message){
      target.splice(0,target.length,id,topic)
      render(message,true)
    }
    const bottom=text=>`<p role="alert"></p><div class="tr-footer">
      <button type="submit" class="tr-btn">${text}</button>${button('cancel','Cancel')}</div>`
    function choose(){
      panel('New redline',`<form class="tr-form" id="rl-new">
        <h2>Which clause are you reviewing?</h2>
        <label>Supplier<select name="supplier">${suppliers.map(c=>`<option value="${esc(c.id)}" ${c.id===current.supplier?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label>Topic<select name="topic">${topics.map(([key,label])=>`<option value="${key}" ${key===current.topic?'selected':''}>${label}</option>`).join('')}</select></label>
        <p>If a proposal already exists, you’ll open it here.</p>${bottom('Review wording')}</form>`)
      const form=drawer.querySelector('#rl-new')
      form.querySelector('[data-rl-cancel]').onclick=()=>drawer.close()
      form.onsubmit=e=>{
        e.preventDefault()
        drawer.close()
        select(form.elements.supplier.value,form.elements.topic.value)
      }
      form.elements.supplier.focus()
    }
    function transition(i,action){
      const textarea=(field,label,value)=>`<label>${label}<textarea name="${field}" maxlength="4000" required>${esc(value||'')}</textarea></label>`
      const field=(key,label,value)=>`<label>${label}<input name="${key}" maxlength="350" required value="${esc(value||'')}"></label>`
      const [heading,submit]={
        edit:['Edit proposal','Save proposal'],waiting:['Record sharing','Mark shared'],counter:['Supplier response','Record counter'],
        agree:['Record agreement','Save agreed wording'],verify:['Check final draft','Mark resolved'],
        reopen:['Reopen redline','Reopen'],withdraw:['Withdraw request','Withdraw'],refresh:['Review changes','Refresh proposal']
      }[action]
      let content=''
      if(action==='edit')content=textarea('proposal','Proposed wording',i.proposal)+`<div class="tr-pair">${field('owner','Owner',i.owner)}
        <label>Due date<input type="date" name="due" value="${esc(i.due||'')}"></label></div>`
      if(action==='waiting')content='<p>Record that you shared this version outside the prototype. No message will be sent.</p><blockquote>'+esc(i.proposal)+'</blockquote>'
      if(action==='counter')content=textarea('counter','Supplier’s proposed wording',i.counter)
      if(action==='agree')content=`<p>Record only wording both parties have agreed to. You’ll still need to check the final draft.</p>
        ${i.counter?'<div class="rl-actions">'+button('ours','Use our proposal')+button('theirs','Use counteroffer')+'</div>':''}
        ${textarea('agreed','Agreed wording',i.counter?'':i.proposal)}`
      if(action==='verify')content=`<strong>Agreed wording</strong><blockquote>${esc(i.agreed)}</blockquote>
        ${i.demoFinal?button('sample','Use sample final draft'):''}
        ${textarea('final','Paste the final clause', '')}
        ${field('receipt','Document version and section','')}
        <p class="rl-match" role="status"></p>
        <label class="rl-check"><input type="checkbox" name="confirmed" required>I checked the final wording and document reference.</label>`
      if(action==='refresh')content=`<p>The source or target changed. Review the new suggestion. Your earlier proposal stays in History.</p>
        <strong>${esc(i.currentRef)}</strong><blockquote>${esc(i.currentOriginal||'No source wording recorded.')}</blockquote>
        <strong>New suggestion</strong><blockquote>${esc(i.suggestion)}</blockquote>`
      if(action==='withdraw'||action==='reopen')content='<p>Earlier wording and decisions stay in History.</p>'
      panel(heading,`<form class="tr-form" id="rl-form"><h2>${esc(name(i.supplier))} · ${esc(i.title)}</h2>
        ${content}
        <label>${action==='withdraw'?'Reason for withdrawal':'Note (optional)'}<textarea name="note" maxlength="1000" ${action==='withdraw'?'required':''}></textarea></label>
        <p>${window.pulseSample?.enabled?'Sample changes last until replay or reload.':'Use Save draft to keep changes in this browser.'} Nothing is sent.</p>
        ${bottom(submit)}</form>`)
      const form=drawer.querySelector('#rl-form'), fields=form.elements
      const get=s=>form.querySelector(s)
      get('[data-rl-cancel]').onclick=()=>drawer.close()
      if(get('[data-rl-ours]')){
        get('[data-rl-ours]').onclick=()=>{fields.agreed.value=i.proposal;fields.agreed.focus()}
        get('[data-rl-theirs]').onclick=()=>{fields.agreed.value=i.counter;fields.agreed.focus()}
      }
      if(action==='verify'){
        const check=()=>{
          fields.confirmed.checked=false
          const raw=fields.final.value.trim()
          const normalize=t=>t.trim().replace(/\s+/g,' ')
          get('.rl-match').textContent=!raw?'':normalize(raw)===normalize(i.agreed)?'The wording matches. Confirm the document reference.':'Wording differs. Correct the text or reopen the request.'
        }
        fields.final.oninput=fields.receipt.oninput=check
        if(i.demoFinal)get('[data-rl-sample]').onclick=()=>{
          fields.final.value=i.demoFinal.final
          fields.receipt.value=i.demoFinal.receipt
          check()
        }
      }
      form.onsubmit=e=>{
        e.preventDefault()
        const payload=Object.fromEntries(new FormData(form))
        const result=model.update(state,i.supplier,i.topic,({edit:'save',verify:'resolve'})[action]||action,payload)
        if(result.error){get('[role=alert]').textContent=result.error;return}
        drawer.close()
        select(i.supplier,i.topic,window.pulseSample?.enabled?'Sample updated until replay or reload.':'Changes are unsaved. Save the draft to keep this review in your browser.')
      }
      form.querySelector('textarea,input').focus()
    }
    render(note)
  }
  window.redlineView={mount,brief,markdown}
})()
