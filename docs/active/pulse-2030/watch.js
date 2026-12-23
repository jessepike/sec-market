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
      const lists=store.all(), perf=store.performance(current), metricUnread=perf.matches.filter(m=>!current.read?.includes(m.id))
      root.classList.add('wl-page')
      root.innerHTML=`<section class="wl-intro"><div><h1>Watchlists</h1><p>Alerts use saved data. No notifications are sent.</p></div>${button('new','＋ New watchlist','wl-primary')}</section>
      <section class="wl-workspace" aria-label="Personal watchlist">
      ${sample?`<div class="wl-sample"><span><strong>Sample watchlist</strong> · Not saved yet.</span>${button('save','Save this watchlist')}</div>`:''}
      <div class="wl-heading"><div>${sample?'':`<p class="wl-eyebrow">${current.paused?'Alerts paused':'Your watchlist'}</p>`}<h2>${esc(current.name)}</h2></div><div class="wl-actions">${lists.length?`<label class="wl-switch"><span class="wl-sr">Switch watchlist</span><select data-switch><option value="" ${sample?'selected':''} ${sample?'':'disabled'}>${sample?'Sample: '+esc(current.name):'Choose watchlist'}</option>${lists.map(l=>`<option value="${esc(l.id)}" ${l.id===current.id?'selected':''}>${esc(l.name)}</option>`).join('')}</select></label>`:''}${button('edit','Edit watchlist')}${!sample?`<details class="wl-more"><summary aria-label="Watchlist options">•••</summary><div>${button('pause',current.paused?'Resume alerts':'Pause alerts')}${button('remove','Remove watchlist')}</div></details>`:''}</div></div>
      <div class="wl-chips" aria-label="Suppliers in this watchlist">${names(current).map(n=>`<span>${esc(n)}</span>`).join('')}</div>
      <p class="wl-rule">${current.rules?.length?`${current.rules.length} performance rule${current.rules.length===1?'':'s'} · `:''}${current.groups.length?current.groups.map(id=>esc(D.groups.find(g=>g.id===id)?.label||id)).join(' · '):current.below===null&&!current.rules?.length?'Alerts off':''}${current.below!==null?`${current.groups.length?'<span class="wl-rule-sep">or</span>':''}Quarterly revenue growth below <strong>${esc(current.below)}%</strong> year over year`:''}</p>
      <div class="wl-results-head"><div class="wl-tabs" role="group" aria-label="Activity view"><button type="button" data-watch="all" aria-label="All changes, ${events.length}" aria-pressed="${mode==='all'}"><span class="wl-all-label">All<span> changes</span></span> <b>${events.length}</b></button><button type="button" data-watch="alerts" aria-label="Alerts, ${matches.length+perf.matches.length} ${matches.length+perf.matches.length===1?'match':'matches'}, ${unread.length+metricUnread.length} unread" aria-pressed="${mode==='alerts'}">Alerts <b>${matches.length+perf.matches.length}</b>${unread.length+metricUnread.length?`<span class="wl-unread">${unread.length+metricUnread.length} unread</span>`:''}</button><button type="button" data-watch="performance" aria-pressed="${mode==='performance'}">Performance</button></div>${mode==='alerts'&&!sample&&(unread.length||metricUnread.length)?button('read','Mark all read'):''}</div>
      <div class="wl-chart-head" ${mode==='performance'?'hidden':''}><span><strong>${chartRows.length} ${mode==='alerts'?'alert':'change'}${chartRows.length===1?'':'s'}</strong> across ${current.ids.length} ${current.ids.length===1?'supplier':'suppliers'}</span><span>30-day snapshot through ${date(D.date)}</span></div><div class="wl-chart" id="wl-chart" ${mode==='performance'?'hidden':''}></div>
      <div class="wl-export" ${mode==='performance'?'hidden':''}><span>${shown.length} ${shown.length===1?'change':'changes'} with sources${mode==='alerts'?' and match categories':''}. Your settings stay private.</span>${button('agents','Open in agent view')}</div>
      </section>
      <section id="wl-performance" ${mode==='performance'?'':'hidden'}>${mode==='performance'?`<div class="wl-performance-actions"><p>Compare your suppliers, then set thresholds for the figures you follow.</p>${button('edit','Configure performance alerts')}</div><div id="wl-performance-view"></div>`:''}</section><section class="wl-results" aria-label="Watchlist activity" ${mode==='performance'?'hidden':''}>
      ${current.paused?'<p class="wl-notice">Alerts are paused. Resume alerts to see matches. Your rules and read history are saved.</p>':''}
      ${mode==='alerts'?metricCards(perf,current):''}<div class="wl-filter">${day?`<span>Showing ${date(day)} ${button('clear','Clear day filter')}</span>`:`<span>${mode==='alerts'?'Changes matching your alert rules':'Every recorded change for your suppliers'}</span>`}<span>${shown.length} ${shown.length===1?'change':'changes'}</span></div>
      <div class="wl-feed">${shown.length?shown.map(e=>`<div class="wl-entry">${mode==='alerts'?`<div class="wl-match"><span>${!current.read?.includes(e.id)?'<i aria-label="Unread"></i>':''}${esc(reasons.get(e.id)||'Matches your rules')}</span>${sample?'<small>Preview</small>':!current.read?.includes(e.id)?`<button type="button" data-read="${esc(e.id)}">Mark read</button>`:'<small>Read</small>'}</div>`:''}${row(e)}</div>`).join(''):`<div class="wl-empty"><h3>${day?'No changes on this day':mode==='alerts'?'No event alerts match these rules':'No recorded changes for these suppliers'}</h3><p>${day?'Choose another day or clear the filter.':'You can edit your watchlist to preview other suppliers and rules. Missing records do not mean nothing happened.'}</p>${button(day?'clear':'edit',day?'Show all days':'Edit watchlist')}</div>`}</div></section>
      <p class="wl-feedback" role="status">${esc(note)}</p><div class="wl-limits"><p>Saved in this browser${store.persistent()?'':' for this session only. Browser storage is unavailable'}. No email, push notifications or background monitoring.</p><p>Event records end ${date(D.date)}. Performance figures keep their own observation dates. Growth rules use reported quarterly year-over-year revenue growth only. Missing values never trigger a match. Coverage is partial. ${coverage||''}</p></div>`
      root.querySelector('[data-switch]')?.addEventListener('change',e=>{if(!e.target.value)return;store.select(e.target.value);current=store.active();sample=false;day='';mode='all';draw('[data-switch]')})
      root.querySelectorAll('[data-watch]').forEach(b=>b.addEventListener('click',()=>b.dataset.watch==='agents'?api.watchHandoff(shown,mode==='alerts'?matches:null):act(b.dataset.watch)))
      root.querySelectorAll('[data-read]').forEach(b=>b.addEventListener('click',()=>{current=store.save({...current,read:[...new Set([...(current.read||[]),b.dataset.read])]});note='Marked as read.';draw()}))
      root.querySelectorAll('[data-metric-read]').forEach(b=>b.onclick=()=>{current=store.save({...current,read:[...new Set([...(current.read||[]),b.dataset.metricRead])]});draw()})
      if(mode==='performance')window.performanceView?.mount(root.querySelector('#wl-performance-view'),current.ids)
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
      if(action==='read'){current=store.save({...current,read:[...new Set([...(current.read||[]),...store.matches(current).map(m=>m.event.id),...store.performance(current).matches.map(m=>m.id)])]});note='All matching alerts marked as read.'}
      if(action==='all'||action==='alerts'||action==='performance'){mode=action;day=''}
      if(action==='clear')day=''
      draw(`[data-watch="${action}"]`)
    }
    function metricCards(result,list,preview=false) {
      if(list.paused)return '<section class="wl-metric-results"><h3>Performance alerts paused</h3><p>Resume alerts to see matches. Your rules and read history are saved.</p></section>'
      return `<section class="wl-metric-results"><h3>Performance thresholds · ${result.matches.length} matches</h3><p class="wl-help">Latest available observations across reporting dates. These are separate from the 30-day event feed. ${result.skipped.length} unavailable observations skipped.</p>${result.matches.map(m=>`<article><div><strong>${esc(m.name)} · ${esc(m.label)}</strong><p>${esc(m.value)} ${esc(m.unit)} is ${m.op} your ${esc(m.threshold)} ${esc(m.unit)} threshold.</p><small>${(/\d{4}-\d{2}-\d{2}/.test(m.date)?date(m.date):esc(m.date))} · <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.source)}</a></small></div>${preview?'<small>Preview</small>':sample?'<small>Not saved</small>':!list.read?.includes(m.id)?`<button type="button" data-metric-read="${esc(m.id)}">Mark read</button>`:'<small>Read</small>'}</article>`).join('')}${!result.matches.length?'<p>No performance thresholds match. Missing values never trigger alerts.</p>':''}</section>`
    }
    function edit(draft) {
      draft.rules=draft.rules||[]
      panel(draft.id?'Edit watchlist':'Make it yours',`<form class="wl-editor"><h2>${draft.id?'Fine-tune your watchlist':'Follow your corner of the market'}</h2><p>Choose suppliers, then decide what should appear in Alerts. Leave the rules empty to follow all changes with alerts off.</p><label class="wl-label" for="wl-name">Watchlist name</label><input id="wl-name" name="name" maxlength="70" required placeholder="For example, Renewal shortlist" value="${esc(draft.name)}"><fieldset><legend>1. Choose suppliers <span id="wl-selected-count"></span></legend><label class="wl-sr" for="wl-search">Search suppliers</label><input id="wl-search" type="search" placeholder="Search suppliers or ticker"><div class="wl-selection" id="wl-selection"></div><div class="wl-suppliers">${D.companies.map(c=>`<label data-supplier="${esc((c.name+' '+(c.ticker||'')).toLowerCase())}"><input type="checkbox" name="supplier" value="${esc(c.id)}" ${draft.ids.includes(c.id)?'checked':''}><span>${esc(c.name)}<small>${esc(c.ticker||c.kind||'Supplier')}</small></span></label>`).join('')}</div><p id="wl-search-empty" hidden>No suppliers found. Try another name.</p></fieldset><fieldset><legend>2. Set your alert rules</legend><p class="wl-help">An alert can match an event type or the growth threshold. Choose Results and you will also see results above your threshold. For growth alerts alone, leave all event types unchecked.</p><div class="wl-event-types">${D.groups.map(g=>`<label><input type="checkbox" name="group" value="${esc(g.id)}" ${draft.groups.includes(g.id)?'checked':''}>${esc(g.label)}</label>`).join('')}</div><label class="wl-threshold"><span><input type="checkbox" id="wl-growth" ${draft.below!==null?'checked':''}> Quarterly revenue growth below</span><span><input aria-label="Quarterly year-over-year growth threshold in percent" id="wl-number" type="number" step="any" placeholder="10" value="${draft.below===null?'10':esc(draft.below)}"> % year over year</span></label><p class="wl-help">Only reported quarterly revenue growth is evaluated. Missing values and guidance are excluded.</p></fieldset><fieldset><legend>3. Performance thresholds</legend><p class="wl-help">Evaluate the latest available figure, including reports older than 30 days. Add several rules for the whole list or a single supplier. Each rule can match separately. Missing values are skipped.</p><div id="wl-rules"></div><button type="button" id="wl-add-rule">＋ Add performance rule</button></fieldset><section class="wl-preview" aria-labelledby="wl-preview-title"><p class="wl-eyebrow">Preview before saving</p><h3 id="wl-preview-title" aria-live="polite"></h3><div id="wl-preview-items"></div><div id="wl-metric-preview"></div><p class="wl-help">Event matches in this 30-day snapshot through ${date(D.date)}. Partial coverage.</p></section><p class="wl-error" role="alert" id="wl-error"></p><div class="wl-editor-footer"><button type="submit" class="wl-primary">${draft.id?'Save changes':'Save watchlist'}</button><button type="button" id="wl-cancel">Cancel</button><span>Only in this browser</span></div></form>`)
      const form=drawer.querySelector('form')
      function ruleRows() {
        form.querySelector('#wl-rules').innerHTML=draft.rules.map((r,i)=>`<div class="wl-metric-rule" data-rule="${i}"><label>Measure<select data-field="metric">${Object.entries(store.metrics).map(([id,label])=>`<option value="${id}" ${id===r.metric?'selected':''}>${esc(label)}</option>`).join('')}</select></label><label>Apply to<select data-field="supplier"><option value="">All suppliers in this list</option>${D.companies.filter(c=>draft.ids.includes(c.id)).map(c=>`<option value="${esc(c.id)}" ${r.supplier===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label><label>Direction<select data-field="op"><option value="above" ${r.op==='above'?'selected':''}>Above</option><option value="below" ${r.op==='below'?'selected':''}>Below</option></select></label><label>Threshold<input data-field="value" aria-label="Performance threshold" type="number" step="any" required value="${r.value}"></label><button type="button" data-remove-rule="${i}" aria-label="Remove performance rule ${i+1}">Remove</button><p class="wl-help">${r.metric==='funding'?'USD millions':r.metric.startsWith('hiring')?'Open roles':r.metric==='growth'?'Percent year over year':'Percent price return'} · Strictly ${r.op}; equal values do not match.</p></div>`).join('')
        form.querySelectorAll('[data-remove-rule]').forEach(b=>b.onclick=()=>{draft.rules.splice(Number(b.dataset.removeRule),1);ruleRows();update()})
      }
      form.querySelector('#wl-add-rule').onclick=()=>{draft.rules.push({metric:'growth',supplier:'',op:'below',value:10});ruleRows();update();form.querySelector('#wl-rules .wl-metric-rule:last-child select')?.focus()}
      function update() {
        form.querySelectorAll('[data-rule]').forEach(el=>{const r=draft.rules[Number(el.dataset.rule)];el.querySelectorAll('[data-field]').forEach(input=>{r[input.dataset.field]=input.dataset.field==='value'?(input.value===''?NaN:Number(input.value)):input.value})})
        form.querySelectorAll('[data-rule]').forEach(el=>{const r=draft.rules[Number(el.dataset.rule)];el.querySelector('.wl-help').textContent=(r.metric==='funding'?'USD millions':r.metric.startsWith('hiring')?'Open roles':r.metric==='growth'?'Percent year over year':'Percent price return')+' · Strictly '+r.op+'; equal values do not match.'})
        draft.name=form.elements.name.value.trim()
        draft.ids=[...form.querySelectorAll('[name="supplier"]:checked')].map(i=>i.value)
        draft.groups=[...form.querySelectorAll('[name="group"]:checked')].map(i=>i.value)
        draft.below=form.querySelector('#wl-growth').checked&&form.querySelector('#wl-number').value!==''?Number(form.querySelector('#wl-number').value):null
        form.querySelector('#wl-number').disabled=!form.querySelector('#wl-growth').checked
        form.querySelector('#wl-number').required=form.querySelector('#wl-growth').checked
        const removed=draft.rules.filter(r=>r.supplier&&!draft.ids.includes(r.supplier));if(removed.length){draft.rules=draft.rules.filter(r=>!removed.includes(r));ruleRows();form.querySelector('#wl-error').textContent='Removed rules for suppliers no longer in this list.'}
        form.querySelectorAll('[data-field="supplier"]').forEach(select=>{const chosen=select.value;select.innerHTML='<option value="">All suppliers in this list</option>'+D.companies.filter(c=>draft.ids.includes(c.id)).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');select.value=draft.ids.includes(chosen)?chosen:''})
        const matches=store.matches(draft)
        form.querySelector('#wl-metric-preview').innerHTML=metricCards(store.performance(draft),draft,true)
        form.querySelector('#wl-selected-count').textContent=`(${draft.ids.length} selected)`
        form.querySelector('#wl-selection').innerHTML=names(draft).map((n,i)=>`<button type="button" data-unselect="${esc(draft.ids[i])}" aria-label="Remove ${esc(n)}">${esc(n)} <span aria-hidden="true">×</span></button>`).join('')
        form.querySelectorAll('[data-unselect]').forEach(b=>b.onclick=()=>{const input=[...form.querySelectorAll('[name="supplier"]')].find(i=>i.value===b.dataset.unselect);if(input)input.checked=false;update();form.querySelector('#wl-search').focus()})
        form.querySelector('#wl-preview-title').textContent=`${matches.length} ${matches.length===1?'alert would have matched':'alerts would have matched'}`
        form.querySelector('#wl-preview-items').innerHTML=matches.length?matches.slice(0,4).map(m=>`<div><strong>${esc(m.event.title)}</strong><small>${date(m.event.date)} · ${esc(m.reason)}</small></div>`).join('')+(matches.length>4?`<p>And ${matches.length-4} more matching changes.</p>`:''):`<p>${draft.ids.length?'No recorded changes match these rules.':'Choose suppliers to see what would have matched.'}</p>`
      }
      form.addEventListener('input',update)
      form.querySelector('#wl-search').addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();let count=0;form.querySelectorAll('[data-supplier]').forEach(l=>{l.hidden=!l.dataset.supplier.includes(q);if(!l.hidden)count++});form.querySelector('#wl-search-empty').hidden=count>0})
      form.querySelector('#wl-cancel').onclick=()=>drawer.close()
      form.onsubmit=e=>{e.preventDefault();update();const error=form.querySelector('#wl-error');if(new Set(draft.rules.map(r=>JSON.stringify(r))).size!==draft.rules.length){error.textContent='Remove the duplicate performance rule before saving.';return}if(!draft.name){error.textContent='Give your watchlist a name.';form.querySelector('#wl-name').focus();return}if(!draft.ids.length){error.textContent='Choose at least one supplier.';form.querySelector('#wl-search').focus();return}current=store.save(draft);store.select(current.id);sample=false;day='';note='Watchlist saved in this browser.';drawer.close();draw('[data-watch="edit"]')}
      ruleRows()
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
