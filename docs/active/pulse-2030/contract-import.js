// The source lives only in this dialog. Only explicitly checked fields enter the draft.
;(() => {
  'use strict'
  const example=[
    '§1 Exit. Customer may export its records for 30 days after termination.',
    '§2 Renewal. This agreement automatically renews on 2027-12-31 unless either party gives 60 days’ written notice.',
    '§3 Incident notice. Provider must report a security incident within 24 hours of discovery.',
    '§4 Data use. Provider may process customer data only to deliver the service.',
    '§5 Deletion. Provider must delete all copies within 45 days after expiry.',
    '§6 Support. Technical support is available 24 hours a day.'
  ].join('\n\n')
  const button=(key,text,cls='')=>`<button type="button" data-ci-${key} class="tr-btn ${cls}">${text}</button>`
  const cancel=button('cancel','Cancel','tr-link')
  const close=`<button type="button" aria-label="Close import" data-ci-close><svg width="18" height="18" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5 5 19"/></svg></button>`
  const number=s=>s===''?null:Number(s)
  const labelFor={days:'Exit access (days)',notice:'Notice (calendar days)',renewal:'Renewal or end date'}
  function importContract({host,esc,topics,suppliers,preferred,values,apply,editing}){
    const dialog=document.createElement('dialog')
    dialog.className='hp-drawer ci-dialog'
    dialog.setAttribute('aria-labelledby','ci-head')
    host.append(dialog)
    const find=s=>dialog.querySelector(s)
    const cancelImport=()=>dialog.close()
    dialog.onclose=()=>dialog.remove()
    dialog.onclick=e=>{if(e.target.closest('[data-ci-close],[data-ci-cancel]'))cancelImport()}
    let id=suppliers.find(c=>c.id===preferred)?.id||suppliers[0].id
    const shell=(title,html)=>{
      dialog.innerHTML=`<header class="hp-cap"><strong id="ci-head">${title}</strong>${close}</header>${html}`
      dialog.scrollTop=0
      if(!dialog.open)dialog.showModal()
      find('h2').focus({preventScroll:true})
    }
    function source(text=''){
      shell('Import contract',`<form id="ci-source" class="tr-form" autocomplete="off">
        <h2 tabindex="-1">Whose terms are you reviewing?</h2>
        <p>Use nonconfidential examples only. The file stays in this browser. Only terms you select can enter your draft.</p>
        <label>Supplier<select id="ci-supplier">${suppliers.map(c=>`<option value="${esc(c.id)}" ${c.id===id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>
        <div class="ci-file">
          <label for="ci-file">Choose a contract</label>
          <input type="file" id="ci-file" accept=".pdf,.docx,.txt,.md">
          <small>Text-based PDF, DOCX, TXT or Markdown · Up to 10 MB</small>
        </div>
        <label>Or paste contract text<textarea id="ci-text" rows="4" spellcheck="false" placeholder="Paste a clause or agreement here">${esc(text)}</textarea></label>
        <p role="status"></p><p role="alert"></p>
        <div class="ci-choices">${button('example','Try a fictional contract','tr-link')}
          <div>${cancel}<button class="tr-btn tr-primary" data-ci-review>Review text</button></div></div>
      </form>`)
      const form=find('#ci-source'),paste=find('#ci-text'),file=find('#ci-file')
      const error=find('[role=alert]'), status=find('[role=status]')
      find('#ci-supplier').onchange=e=>{id=e.target.value}
      find('[data-ci-example]').onclick=()=>stage(example,'Fictional contract')
      form.onsubmit=e=>{
        e.preventDefault()
        if(!paste.value.trim()){error.textContent='Paste some text, choose a file or try the example.';paste.focus();return}
        if(paste.value.length>500000){error.textContent='Paste up to 500,000 characters at a time.';return}
        stage(paste.value,'Pasted contract')
      }
      file.onchange=async()=>{
        const selected=file.files[0]
        if(!selected)return
        error.textContent=''
        status.textContent='Reading the contract in this browser…'
        const controls=form.querySelectorAll('input,select,textarea,button:not([data-ci-cancel])')
        controls.forEach(control=>control.disabled=true)
        try{
          const result=await window.contractReader.read(selected)
          if(dialog.open&&form.isConnected)stage(result,'Imported contract')
        }catch(e){
          error.textContent=e.message
          status.textContent=''
          file.value=''
          controls.forEach(control=>control.disabled=false)
        }
      }
    }
    function stage(text,origin){
      const matches=window.contractMatch(text), current=values(id)
      const supplier=suppliers.find(c=>c.id===id)
      const hits=topics.filter(([key])=>matches[key].length).length
      const num=(key,val)=>`<label>${labelFor[key]}<input name="${key}" type="number" min="0" max="9999" step="1" value="${esc(val??'')}"></label>`
      const passage=(key,raw)=>{
        const quote=raw.trim().slice(0,350)
        const hints=window.contractFields(key,raw)
        const auto=hints.auto||'unknown'
        const section=quote.match(/^(?:§\s*|section\s+)\d+(?:\.\d+)*/i)?.[0]
        const ref=raw?origin+(section?' · '+section:''):''
        const dates=key==='renewal'
        return `<div class="ci-fields">
          ${raw.length>350?'<p>Only the first 350 characters are suggested. Check the full source below and shorten as needed.</p>':''}
          <label>Source excerpt<textarea name="${key}Quote" maxlength="350" spellcheck="false">${esc(quote)}</textarea></label>
          <label>Source or clause<input name="${key}Ref" maxlength="350" value="${esc(ref)}"></label>
          ${key==='exit'?num('days',hints.days):''}
          ${dates?`<label>Renewal or end date<input type="date" name="renewal" min="1000-01-01" max="9999-12-31" value="${esc(hints.renewal||'')}"></label>
          <div class="tr-pair"><label>Auto-renews<select name="auto">
          <option value="unknown">Unknown</option><option value="yes" ${auto==='yes'?'selected':''}>Yes</option>
          <option value="no" ${auto==='no'?'selected':''}>No</option></select></label>
          ${num('notice',hints.notice)}</div>`:
          `<label>Draft term<textarea name="${key}" maxlength="1000">${esc(quote)}</textarea></label>`}
          <button type="button" class="tr-btn" data-ci-select-text>Use selected source text</button>
        </div>`
      }
      const topic=([key,title])=>{
        const choices=matches[key]
        const old=[key==='exit'&&current.days!=null&&current.days!==''?current.days+' days of access':'',current[key],
          key==='renewal'&&current.auto==='yes'?'Auto-renews':key==='renewal'&&current.auto==='no'?'Auto-renewal off':'',
          key==='renewal'&&current.notice!=null&&current.notice!==''?current.notice+' days of notice':'',
          current[key+'Ref'],current[key+'Quote']].filter(Boolean).join(' · ')
        return `<section data-ci-topic="${key}">
          <div class="ci-line"><label><input type="checkbox" data-ci-use="${key}">${title}</label>
            <span>${choices.length?choices.length+(choices.length===1?' match':' matches'):'No match'}</span></div>
          <p class="ci-preview"><b>Proposed</b> <span></span></p>
          ${old?`<p class="ci-old"><b>Current</b> ${esc(old)}</p>`:''}
          <details><summary>${choices.length?'Review and edit':'Enter terms manually'}</summary>
            ${choices.length>1?`<label>Matching passage<select data-ci-match>${choices.map((m,i)=>`<option value="${i}">${i+1}. ${esc(m.slice(0,85))}</option>`).join('')}</select></label>`:''}
            ${passage(key,choices[0]||'')}
          </details>
        </section>`
      }
      shell('Review contract',`<form class="tr-form" id="ci-stage" autocomplete="off" novalidate>
        <h2 tabindex="-1">${esc(supplier.name)}</h2>
        <p>${origin} · ${hits} of ${topics.length} topics matched. Check the wording and dates. Keyword matches can miss terms.</p>
        <p>Choose only the topics to replace. A blank or unknown value clears the current entry for a selected topic.</p>
        <details class="ci-full"><summary>View source text</summary>
          <label>Select text here, then choose the topic to fill.<textarea readonly spellcheck="false"></textarea></label>
        </details>
        ${topics.map(topic).join('')}
        <p role="alert"></p>
        <div class="tr-footer">${button('back','Change source','tr-link')}${cancel}
          <button class="tr-btn tr-primary" data-ci-apply disabled>${editing?'Use in editor':'Apply to draft'} <span>(<span data-ci-count>0</span>)</span></button>
        </div>
      </form>`)
      const form=find('#ci-stage'), raw=find('.ci-full textarea'), error=find('[role=alert]')
      raw.value=text
      const selected=()=>[...form.querySelectorAll('[data-ci-use]:checked')].map(c=>c.dataset.ciUse)
      const block=k=>find('[data-ci-topic="'+k+'"]')
      const checked=k=>block(k).querySelector('input[type=checkbox]')
      const val=name=>form.elements.namedItem(name).value.trim()
      const sync=key=>{
        const picked=selected()
        find('[data-ci-count]').textContent=picked.length
        find('[data-ci-apply]').disabled=!picked.length
        const section=block(key)
        const auto=key==='renewal'?val('auto'):''
        if(key==='renewal')form.elements.notice.disabled=auto!=='yes'
        const date=key==='renewal'?val('renewal'):''
        const access=key==='exit'?val('days'):''
        const note=key==='renewal'?[date,auto==='yes'?'Auto-renews':auto==='no'?'Auto-renewal off':'',
          auto==='yes'&&val('notice')!==''?val('notice')+' days of notice':''].filter(Boolean).join(' · '):access!==''?access+' days of access':''
        const copy=val(key+'Quote'),value=key!=='renewal'?val(key):''
        section.querySelector('.ci-preview span').textContent=[note,copy,value!==copy?value:''].filter(Boolean).join(' · ')||'No passage found. Check the source or enter the term manually.'
      }
      for(const [key] of topics){
        const section=block(key)
        const change=excerpt=>{
          section.querySelector('.ci-fields').outerHTML=passage(key,excerpt)
          checked(key).checked=false
          sync(key)
        }
        const picker=section.querySelector('[data-ci-match]')
        if(picker)picker.onchange=()=>change(matches[key][picker.value])
        section.onclick=e=>{
          if(!e.target.closest('[data-ci-select-text]'))return
          const selection=raw.value.slice(raw.selectionStart,raw.selectionEnd).trim()
          if(selection)change(selection)
          else{find('.ci-full').open=true;raw.focus()}
        }
        section.oninput=()=>sync(key)
        sync(key)
      }
      find('[data-ci-back]').onclick=()=>source(origin==='Pasted contract'?text:'')
      form.onsubmit=e=>{
        e.preventDefault()
        const used=selected(),patch={}
        if(!used.length)return
        for(const key of used){
          const section=block(key)
          const fields=section.querySelectorAll('.ci-fields [name]')
          const invalid=[...fields].find(f=>!f.checkValidity()||f.maxLength>0&&f.value.length>f.maxLength)
          const blank=!val(key+'Quote')&&!val(key)
          if(invalid||blank){
            section.querySelector('details').open=true
            error.textContent=blank?'Enter a term or clear the empty selection.':'Check the highlighted value.'
            const target=invalid||section.querySelector('textarea')
            target.focus();target.reportValidity()
            return
          }
          for(const f of fields)patch[f.name]=f.disabled?null:f.type==='number'?number(f.value):f.value.trim()
        }
        dialog.close()
        apply(id,patch,used)
      }
    }
    source()
  }
  window.importContract=importContract
})()
