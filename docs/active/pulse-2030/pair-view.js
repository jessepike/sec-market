// Both columns refer to the current draft. The source documents remain available separately.
;(() => {
  'use strict'
  window.pairView=(host,{state,esc,panel,drawer,overlay,journey,chosen,label,suppliers})=>{
    const pair=window.agreementPair
    const root=host.querySelector('[data-pair-view]')
    const brief=journey.href('brief')
    const names=new Map(suppliers.map(c=>[c.id,c.name]))
    const arrows='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m4 7 5 5 5-5"/></svg>'
    const action=(key,value,text,desc)=>`<button type="button" data-${key}="${esc(value)}" aria-label="${esc(desc)}">${text}</button>`
    const head=(c,i)=>`<div>${label(c,i)}<span>${action('pair-doc',c.id,'Read draft','Read original draft for '+c.name)}
      ${action('tr-edit',c.id,'Edit terms','Edit terms for '+c.name)}</span></div>`
    root.innerHTML=`<div class="pair-heading">
        <h2>Before you sign</h2>
        <div role="group" aria-label="Topics to compare">
          <button data-pair-filter="different">Differences <span></span></button>
          <button data-pair-filter="all">All terms <span></span></button>
        </div>
      </div>
      <div class="pair-table">
        <div class="pair-cols pair-head">
          <div>Topic <small>Select to review risks and requests</small></div>
          ${suppliers.map(head).join('')}
        </div>
        <div class="pair-body"></div>
      </div>`
    const find=s=>root.querySelector(s)
    const body=find('.pair-body')
    let rows,filter='different'
    function source({id,name},key){
      const term=state.terms[id]
      const original=pair.unchanged(term,id,key)
      const quote=original?pair.clauses[id][key]:term[key+'Quote']
      const ref=term[key+'Ref']
      const note=original?'':term[key+'Imported']?'Imported excerpt':'Edited draft'
      const source=[note,ref].filter(Boolean).join(' · ')
      return `<div><strong>${esc(name)}</strong> ${esc(source||'Source unknown')}
        <p>${quote?`<q>${esc(quote)}</q>`:'No excerpt available.'}</p></div>`
    }
    const inBrief=row=>state.tasks.some(t=>t.ask===row.ask&&t.supplier===row.supplier)
    function detail(row){
      const {key,ask,impact,supplier,owner}=row
      const scope=names.get(supplier)||'Both suppliers'
      const redline=window.redlines.list(state).find(i=>i.topic===key&&(!supplier||i.supplier===supplier))
      const focus=supplier||redline?.supplier||suppliers[0].id
      return `<div data-pair-note="${key}" class="pair-detail">
        <div class="pair-context">
          <div><h3>${row.kind==='same'?'What matches':'Why it matters'}</h3><p>${esc(impact)}</p></div>
          <div><h3>Ask ${esc(!supplier?'both suppliers':scope)}</h3><p>${esc(ask)}</p>
          <div class="pair-take"><span>${esc(owner)}</span>
            <button class="tr-btn" type="button" data-pair-add="${key}" ${inBrief(row)?'disabled':''}>${inBrief(row)?'Added to brief':'Add to brief'}</button>
            <a href="${brief}">Open brief →</a>
            <a data-pair-redline="${key}" href="${journey.href('redlines')}/item/${esc(focus)}/${key}">${redline?'View redline':'Draft redline'} · ${esc(names.get(focus))} →</a></div></div>
        </div>
        <div class="pair-sources">${suppliers.map(c=>source(c,key)).join('')}</div>
        <div class="pair-feedback" role="status"></div>
      </div>`
    }
    function cell(value,key,i){
      const id=suppliers[i].id
      const v=state.terms[id]
      const caption=v[key+'Imported']?'Imported':v[key+'Edited']?'Edited':''
      const deadline=key==='renewal'&&window.pulseWatch.plan(v.renewal,v)?.by
      return `<span ${deadline?'data-tr-deadline="'+id+'"':''}><span class="pair-sr">${esc(names.get(id))} · </span>${esc(value)}${caption?'<small>'+caption+'</small>':''}</span>`
    }
    function item(row,open){
      const {key,title,kind,label,a,b}=row
      const signal=['gap','unknown'].includes(kind)?overlay.label({state:'yellow',label}):esc(label)
      return `<details class="pair-row" data-pair-topic="${key}" data-kind="${kind}" ${open?'open':''}>
        <summary class="pair-cols">
          <span><strong>${esc(title)}</strong><small>${signal}</small></span>
          ${cell(a,key,0)}${cell(b,key,1)}${arrows}
        </summary>${detail(row)}</details>`
    }
    function refresh(){
      rows=pair.compare(state)
      const open=new Set([...body.querySelectorAll('details[open]')].map(el=>el.dataset.pairTopic))
      const differences=rows.filter(row=>row.kind!=='same')
      for(const button of root.querySelectorAll('[data-pair-filter]')){
        const name=button.dataset.pairFilter
        button.setAttribute('aria-pressed',String(filter===name))
        button.querySelector('span').textContent=name==='all'?rows.length:differences.length
      }
      const display=filter==='all'?rows:differences
      body.innerHTML=display.map(row=>item(row,open.has(row.key))).join('')||'<p>All listed terms match. Select All terms to review the wording.</p>'
    }
    function show(key){
      if(!find('[data-pair-topic="'+key+'"]')){
        filter='all'
        refresh()
      }
      const section=find('[data-pair-topic="'+key+'"]')
      section.open=true
      section.querySelector('summary').focus({preventScroll:true})
      section.style.scrollMarginTop=(find('.pair-head').offsetHeight+4)+'px'
      section.scrollIntoView({block:'start'})
    }
    function documentView(id){
      const text=pair.documents[id]
      panel(names.get(id)+' · Original draft',`<div class="pair-doc"><div class="tr-heading"><p>Original wording. Your comparison edits stay separate.</p>
        <button data-pair-download class="tr-btn">Download text</button></div><pre>${esc(text)}</pre></div>`)
      drawer.querySelector('[data-pair-download]').onclick=()=>{
        const a=document.createElement('a')
        a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}))
        a.download='supplier-'+id.slice(-1)+'-draft.txt'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),1500)
      }
    }
    root.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      const {pairFilter,pairDoc,pairAdd}=b.dataset
      if(pairFilter){
        filter=pairFilter
        refresh()
      }else if(pairDoc)documentView(pairDoc)
      else if(pairAdd){
        const row=rows.find(r=>r.key===pairAdd)
        if(!row||inBrief(row))return
        state.tasks.push({supplier:row.supplier,ask:row.ask,owner:row.owner,due:''})
        b.textContent='Added to brief'
        b.disabled=true
        const message=b.closest('.pair-detail').querySelector('.pair-feedback')
        message.textContent='Question added to this draft. Edit the owner and due date in the decision brief.'
        b.nextElementSibling.focus({preventScroll:true})
        if(!chosen)host.querySelector('[data-question-count]').textContent=state.tasks.length+' follow-up questions'
      }
    }
    refresh()
    return {refresh,show}
  }
})()
