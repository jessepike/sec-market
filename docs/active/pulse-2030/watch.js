/* Personal watchlists: local snapshot review, no delivery or background service. */
;(() => {
  'use strict'
  window.watchPage = (root, api, addId) => {
    const {row,panel,drawer,esc,date,coverage}=api
    const store=window.pulseWatch
    const companies=new Map(D.companies.map(c=>[c.id,c]))
    let current=store.active() || store.all()[0] || store.example()
    let sample=!current.id, mode='all', day='', note=''
    const copy=v=>JSON.parse(JSON.stringify(v))
    const button=(action,label,cls='')=>`<button type="button" data-watch="${action}" class="${cls}">${label}</button>`
    const names=list=>list.ids.map(id=>companies.get(id)?.name||id)
    function draw(focus) {
      const events=store.events(current), matches=store.matches(current)
      const unread=matches.filter(m=>!current.read?.includes(m.event.id))
      const chartRows=mode==='alerts'?matches.map(m=>m.event):events
      const shown=chartRows.filter(e=>!day||e.date===day)
      const reasons=new Map(matches.map(m=>[m.event.id,m.reason]))
      const lists=store.all()
      root.classList.add('wl-page')
      root.innerHTML=`<section class="wl-intro"><div><h1>Watchlists</h1><p>Alerts use the ${date(D.date,false)} snapshot. No notifications are sent.</p></div>${button('new','＋ New watchlist','wl-primary')}</section>
      <section class="wl-workspace" aria-label="Personal watchlist">
      ${sample?`<div class="wl-sample"><span><strong>Sample watchlist</strong> · Not saved yet.</span>${button('save','Save this watchlist')}</div>`:''}
      <div class="wl-heading"><div>${sample?'':`<p class="wl-eyebrow">${current.paused?'Alerts paused':'Your watchlist'}</p>`}<h2>${esc(current.name)}</h2></div><div class="wl-actions">${lists.length?`<label class="wl-switch"><span class="wl-sr">Switch watchlist</span><select data-switch><option value="" ${sample?'selected':''} ${sample?'':'disabled'}>${sample?'Sample: '+esc(current.name):'Choose watchlist'}</option>${lists.map(l=>`<option value="${esc(l.id)}" ${l.id===current.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`:''}${button('edit','Edit watchlist')}${!sample?`<details class="wl-more"><summary aria-label="Watchlist options">•••</summary><div>${button('pause',current.paused?'Resume alerts':'Pause alerts')}${button('remove','Remove watchlist')}</div></details>`:''}</div></div>
      <div class="wl-chips" aria-label="Suppliers in this watchlist">${names(current).map(n=>`<span>${esc(n)}</span>`).join('')}</div>
      <p class="wl-rule">${current.groups.length?current.groups.map(id=>esc(D.groups.find(g=>g.id===id)?.label||id)).join(' · '):current.below===null?'Alerts off':''}${current.below!==null?`${current.groups.length?'<span class="wl-rule-sep">or</span>':''}Quarterly revenue growth below <strong>${esc(current.below)}%</strong> year over year`:''}</p>
      <div class="wl-results-head"><div class="wl-tabs" role="group" aria-label="Activity view"><button type="button" data-watch="all" aria-label="All changes, ${events.length}" aria-pressed="${mode==='all'}">All changes <b>${events.length}</b></button><button type="button" data-watch="alerts" aria-label="Alerts, ${matches.length} ${matches.length===1?'match':'matches'}, ${unread.length} unread" aria-pressed="${mode==='alerts'}">Alerts <b>${matches.length}</b>${unread.length?`<span class="wl-unread">${unread.length} unread</span>`:''}</button></div>${mode==='alerts'&&!sample&&unread.length?button('read','Mark all read'):''}</div>
      <div class="wl-chart-head"><span><strong>${chartRows.length} ${mode==='alerts'?'alert':'change'}${chartRows.length===1?'':'s'}</strong> across ${current.ids.length} ${current.ids.length===1?'supplier':'suppliers'}</span><span>30-day snapshot through ${date(D.date)}</span></div><div class="wl-chart" id="wl-chart"></div>
      <div class="wl-export"><span>${shown.length} ${shown.length===1?'change':'changes'} with sources${mode==='alerts'?' and match categories':''}. Your settings stay private.</span>${button('agents','Open in agent view')}</div>
      </section>
      <section class="wl-results" aria-label="Watchlist activity">
      ${current.paused?'<p class="wl-notice">Alerts are paused. Existing matches stay visible for review. Resume alerts whenever you are ready.</p>':''}
      <div class="wl-filter">${day?`<span>Showing ${date(day)} ${button('clear','Clear day filter')}</span>`:`<span>${mode==='alerts'?'Changes matching your alert rules':'Every recorded change for your suppliers'}</span>`}<span>${shown.length} ${shown.length===1?'change':'changes'}</span></div>
      <div class="wl-feed">${shown.length?shown.map(e=>`<div class="wl-entry">${mode==='alerts'?`<div class="wl-match"><span>${!current.read?.includes(e.id)?'<i aria-label="Unread"></i>':''}${esc(reasons.get(e.id)||'Matches your rules')}</span>${sample?'<small>Preview</small>':!current.read?.includes(e.id)?`<button type="button" data-read="${esc(e.id)}">Mark read</button>`:'<small>Read</small>'}</div>`:''}${row(e)}</div>`).join(''):`<div class="wl-empty"><h3>${day?'No changes on this day':mode==='alerts'?'No alerts match these rules':'No recorded changes for these suppliers'}</h3><p>${day?'Choose another day or clear the filter.':'You can edit your watchlist to preview other suppliers and rules. Missing records do not mean nothing happened.'}</p>${button(day?'clear':'edit',day?'Show all days':'Edit watchlist')}</div>`}</div></section>
      <p class="wl-feedback" role="status">${esc(note)}</p><div class="wl-limits"><p>Saved in this browser${store.persistent()?'':' for this session only. Browser storage is unavailable'}. No email, push notifications or background monitoring.</p><p>This fixed snapshot ends ${date(D.date)}. Growth rules use reported quarterly year-over-year revenue growth only. Missing growth never triggers a match. Coverage is partial. ${coverage||''}</p></div>`
      root.querySelector('[data-switch]')?.addEventListener('change',e=>{if(!e.target.value)return;store.select(e.target.value);current=store.active();sample=false;day='';mode='all';draw('[data-switch]')})
      root.querySelectorAll('[data-watch]').forEach(b=>b.addEventListener('click',()=>b.dataset.watch==='agents'?api.watchHandoff(shown,mode==='alerts'?matches:null):act(b.dataset.watch)))
      root.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',()=>{current=store.save({...current,read:[...new Set([...(current.read||[]),b.dataset.read])]});note='Marked as read.';draw()}))
      if(window.drawPulse)window.drawPulse(root.querySelector('#wl-chart'),chartRows,day,d=>{day=day===d?'':d;draw('[data-watch="clear"]')})
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    function act(action) {
      note=''
      if(action==='new')return edit({name:'',ids:[],groups:[],below:null,paused:false,read:[]})
      if(action==='edit')return edit(copy(current))
      if(action==='remove') {
        panel('Remove watchlist',`<div class="wl-editor"><h2>Remove ${esc(current.name)}?</h2><p>This removes the watchlist and its read history from this browser. You can create a new list later.</p><div class="wl-actions">${button('confirm-remove','Remove watchlist','wl-danger')}${button('cancel-remove','Keep watchlist')}</div></div>`)
        drawer.querySelector('[data-watch="confirm-remove"]').onclick=()=>{store.remove(current.id);current=store.active()||store.all()[0]||store.example();if(current.id)store.select(current.id);sample=!current.id;mode='all';day='';drawer.close();note='Watchlist removed.';draw('[data-watch="new"]')}
        drawer.querySelector('[data-watch="cancel-remove"]').onclick=()=>drawer.close()
        return
      }
      if(action==='save'){current=store.save(current);store.select(current.id);sample=false;note='Watchlist saved in this browser.'}
      if(action==='pause'){current=store.save({...current,paused:!current.paused});note=current.paused?'Alerts paused.':'Alerts resumed.'}
      if(action==='read'){current=store.save({...current,read:[...new Set([...(current.read||[]),...store.matches(current).map(m=>m.event.id)])]});note='All matching alerts marked as read.'}
      if(action==='all'||action==='alerts'){mode=action;day=''}
      if(action==='clear')day=''
      draw(`[data-watch="${action}"]`)
    }
    function edit(draft) {
      panel(draft.id?'Edit watchlist':'Make it yours',`<form class="wl-editor"><h2>${draft.id?'Fine-tune your watchlist':'Follow your corner of the market'}</h2><p>Choose suppliers, then decide what should appear in Alerts. Leave the rules empty to follow all changes with alerts off.</p><label class="wl-label" for="wl-name">Watchlist name</label><input id="wl-name" name="name" maxlength="70" required placeholder="For example, Renewal shortlist" value="${esc(draft.name)}"><fieldset><legend>1. Choose suppliers <span id="wl-selected-count"></span></legend><label class="wl-sr" for="wl-search">Search suppliers</label><input id="wl-search" type="search" placeholder="Search suppliers or ticker"><div class="wl-selection" id="wl-selection"></div><div class="wl-suppliers">${D.companies.map(c=>`<label data-supplier="${esc((c.name+' '+(c.ticker||'')).toLowerCase())}"><input type="checkbox" name="supplier" value="${esc(c.id)}" ${draft.ids.includes(c.id)?'checked':''}><span>${esc(c.name)}<small>${esc(c.ticker||c.kind||'Supplier')}</small></span></label>`).join('')}</div><p id="wl-search-empty" hidden>No suppliers found. Try another name.</p></fieldset><fieldset><legend>2. Set your alert rules</legend><p class="wl-help">An alert can match an event type or the growth threshold. Choose Results and you will also see results above your threshold. For growth alerts alone, leave all event types unchecked.</p><div class="wl-event-types">${D.groups.map(g=>`<label><input type="checkbox" name="group" value="${esc(g.id)}" ${draft.groups.includes(g.id)?'checked':''}>${esc(g.label)}</label>`).join('')}</div><label class="wl-threshold"><span><input type="checkbox" id="wl-growth" ${draft.below!==null?'checked':''}> Quarterly revenue growth below</span><span><input aria-label="Quarterly year-over-year growth threshold in percent" id="wl-number" type="number" step="any" placeholder="10" value="${draft.below===null?'10':esc(draft.below)}"> % year over year</span></label><p class="wl-help">Only reported quarterly revenue growth is evaluated. Missing values and guidance are excluded.</p></fieldset><section class="wl-preview" aria-labelledby="wl-preview-title"><p class="wl-eyebrow">Preview before saving</p><h3 id="wl-preview-title" aria-live="polite"></h3><div id="wl-preview-items"></div><p class="wl-help">In this 30-day snapshot through ${date(D.date)}. Partial coverage.</p></section><p class="wl-error" role="alert" id="wl-error"></p><div class="wl-editor-footer"><button type="submit" class="wl-primary">${draft.id?'Save changes':'Save watchlist'}</button><button type="button" id="wl-cancel">Cancel</button><span>Only in this browser</span></div></form>`)
      const form=drawer.querySelector('form')
      function update() {
        draft.name=form.elements.name.value.trim()
        draft.ids=[...form.querySelectorAll('[name="supplier"]:checked')].map(i=>i.value)
        draft.groups=[...form.querySelectorAll('[name="group"]:checked')].map(i=>i.value)
        draft.below=form.querySelector('#wl-growth').checked&&form.querySelector('#wl-number').value!==''?Number(form.querySelector('#wl-number').value):null
        form.querySelector('#wl-number').disabled=!form.querySelector('#wl-growth').checked
        form.querySelector('#wl-number').required=form.querySelector('#wl-growth').checked
        const matches=store.matches(draft)
        form.querySelector('#wl-selected-count').textContent=`(${draft.ids.length} selected)`
        form.querySelector('#wl-selection').innerHTML=names(draft).map((n,i)=>`<button type="button" data-unselect="${esc(draft.ids[i])}" aria-label="Remove ${esc(n)}">${esc(n)} <span aria-hidden="true">×</span></button>`).join('')
        form.querySelectorAll('[data-unselect]').forEach(b=>b.onclick=()=>{const input=[...form.querySelectorAll('[name="supplier"]')].find(i=>i.value===b.dataset.unselect);if(input)input.checked=false;update();form.querySelector('#wl-search').focus()})
        form.querySelector('#wl-preview-title').textContent=`${matches.length} ${matches.length===1?'alert would have matched':'alerts would have matched'}`
        form.querySelector('#wl-preview-items').innerHTML=matches.length?matches.slice(0,4).map(m=>`<div><strong>${esc(m.event.title)}</strong><small>${date(m.event.date)} · ${esc(m.reason)}</small></div>`).join('')+(matches.length>4?`<p>And ${matches.length-4} more matching changes.</p>`:''):`<p>${draft.ids.length?'No recorded changes match these rules.':'Choose suppliers to see what would have matched.'}</p>`
      }
      form.addEventListener('input',update)
      form.querySelector('#wl-search').addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();let count=0;form.querySelectorAll('[data-supplier]').forEach(l=>{l.hidden=!l.dataset.supplier.includes(q);if(!l.hidden)count++});form.querySelector('#wl-search-empty').hidden=count>0})
      form.querySelector('#wl-cancel').onclick=()=>drawer.close()
      form.onsubmit=e=>{e.preventDefault();update();const error=form.querySelector('#wl-error');if(!draft.name){error.textContent='Give your watchlist a name.';form.querySelector('#wl-name').focus();return}if(!draft.ids.length){error.textContent='Choose at least one supplier.';form.querySelector('#wl-search').focus();return}current=store.save(draft);store.select(current.id);sample=false;day='';note='Watchlist saved in this browser.';drawer.close();draw('[data-watch="edit"]')}
      update()
      form.querySelector('#wl-name').focus()
    }
    draw()
    if(addId && companies.has(addId)) {
      const base=store.active() || store.all()[0]
      const draft=base?copy(base):{name:"My suppliers",ids:[],groups:[],below:null,paused:false,read:[]}
      if(!draft.ids.includes(addId))draft.ids.push(addId)
      edit(draft)
    }
  }
})()
