/* Supplier comparison uses only the public snapshot and selected supplier IDs. */
;(() => {
  'use strict'
  const catalog=[...D.companies].sort((a,b)=>a.name.localeCompare(b.name))
  const companies=new Map(catalog.map(c=>[c.id,c]))
  const colors=['#205dda','#008477','#8148c8','#b75017']
  const example=['okta','zscaler']
  const day=86400000
  const modes={revenue:'Financials',stock:'Stocks',hiring:'Hiring',events:'Events'}
  const number=n=>n.toLocaleString('en-US',{maximumFractionDigits:1})
  const dollars=n=>new Intl.NumberFormat('en-US',{notation:'compact',style:'currency',currency:'USD',maximumFractionDigits:1}).format(n)
  const change=n=>(n>0?'+':'')+n.toFixed(1)+'%'
  const shortDate=(iso,opts)=>new Date(iso).toLocaleDateString('en-US',{...opts,timeZone:'UTC'})
  const dates=Array.from({length:13},(_,i)=>new Date(Date.UTC(+D.date.slice(0,4),+D.date.slice(5,7)-13+i,1)).toISOString().slice(0,10))
  const monthName=d=>shortDate(d,{month:'short',year:'numeric'})
  const groupLabel=new Map(D.groups.map(g=>[g.id,g.label]))
  const unique=ids=>[...new Set(ids.filter(id=>companies.has(id)))]
  const data=id=>D.performance.companies[id]||{}
  const validSource=url=>/^https?:\/\//.test(url||'')

  // Use the same cutoff as prepare-performance.py, including weekends and exchange holidays.
  function returns(stock,days) {
    if(!Number.isFinite(stock?.returns?.[days]))return []
    const cutoff=Date.parse(D.performance.asOf)-days*day
    const base=stock.series.filter(p=>Date.parse(p.date)<=cutoff).at(-1)
    if(!base || !(base.value>0) || cutoff-Date.parse(base.date)>7*day)return []
    return stock.series.filter(p=>p.date>=base.date).map(p=>({date:p.date,value:(p.value/base.value-1)*100}))
  }
  function seriesFor(id,mode,range,events) {
    const p=data(id)
    if(mode==='stock')return returns(p.stock,range)
    if(mode==='hiring')return p.hiring?.weeks||[]
    if(mode==='revenue')return p.quarters||[]
    return dates.map(date=>({date,value:events.filter(e=>e.date.slice(0,7)===date.slice(0,7)).length}))
  }

  function chart(host,lines,mode,esc,date) {
    const points=lines.flatMap(l=>l.series)
    const days=[...new Set(points.map(p=>p.date))].sort()
    const start=Date.parse(days[0]), end=Date.parse(days.at(-1))
    const values=points.map(p=>p.value)
    const low=Math.min(...values,mode==='revenue'?Infinity:0), high=Math.max(...values,0)
    const ideal=(high-low)/4 || 1
    const power=10**Math.floor(Math.log10(ideal))
    let step=[1,2,2.5,5,10].map(v=>v*power).find(v=>v>=ideal)||10*power
    if(mode==='hiring'||mode==='events')step=Math.max(1,Math.ceil(step))
    const floor=Math.floor(low/step)*step, top=Math.max(floor+step,Math.ceil(high/step)*step)
    const units=n=>mode==='revenue'?dollars(n):mode==='stock'?number(n)+'%':number(n)
    const labelDate=d=>mode==='events'?monthName(d):date(d)
    const format=v=>mode==='stock'?change(v):mode==='revenue'?'$'+v.toLocaleString('en-US'):v
    const positions=lines.map(l=>new Map(l.series.map(p=>[p.date,p])))
    const name={stock:'Price return',revenue:'Quarterly revenue in USD',hiring:'Open listings by posting week',events:'Recorded changes per month'}[mode]
    let width=0
    function paint() {
      if(!host.clientWidth || width===host.clientWidth)return
      width=host.clientWidth
      const h=width<500?190:240, left=mode==='revenue'?59:43, right=width-8
      const x=d=>left+(Date.parse(d)-start)/(end-start||1)*(right-left)
      const y=n=>10+(top-n)/(top-floor)*(h-42)
      const svg=[]
      for(let i=0;i<=Math.round((top-floor)/step);i++){
        const n=top-i*step
        svg.push(`<path d="M${left} ${y(n)}H${right}" stroke="${n===0?'#b5c6dd':'#e0e9f3'}"/><text x="${left-9}" y="${y(n)+4}" text-anchor="end">${units(n)}</text>`)
      }
      const ticks=Math.min(days.length,Math.max(2,Math.min(8,Math.floor((right-left)/104))))
      let previousEnd=-Infinity
      for(let i=0;i<ticks;i++){
        const target=start+(end-start)*i/(ticks-1||1)
        const d=days.reduce((a,b)=>Math.abs(Date.parse(a)-target)<Math.abs(Date.parse(b)-target)?a:b)
        // Keep the endpoints legible when two suppliers close their quarters a month apart.
        const bound=x(d)-(i?34:0)
        if(i&&i<ticks-1&&(bound<previousEnd+6||bound+74>right-68))continue
        previousEnd=bound+68
        svg.push(`<text x="${x(d)}" y="${h-6}" text-anchor="${!i?'start':i===ticks-1?'end':'middle'}">${end-start>180*day?monthName(d):date(d,false)}</text>`)
      }
      for(const l of lines){
        if(!l.series.length)continue
        const path=l.series.map(p=>x(p.date).toFixed(2)+' '+y(p.value).toFixed(2)).join(' L')
        svg.push(`<path data-cmp-series="${l.id}" d="M${path}" fill="none" stroke="${l.color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`)
        const dots=mode==='stock'?[l.series.at(-1)]:l.series
        for(const p of dots)svg.push(`<circle cx="${x(p.date)}" cy="${y(p.value)}" r="4" fill="${l.color}" stroke="white" stroke-width="1.5"><title>${esc(l.name)} · ${labelDate(p.date)} · ${format(p.value)}</title></circle>`)
      }
      host.innerHTML=`<svg width="100%" height="${h}" role="img" aria-label="${name}. ${labelDate(days[0])} to ${labelDate(days.at(-1))}. Values in chart data below.">${svg.join('')}</svg>`
    }
    paint()
    const watcher=new ResizeObserver(()=>{if(host.isConnected)paint();else watcher.disconnect()})
    watcher.observe(host)
    const table=host.nextElementSibling
    // Daily stock histories can have 250 rows. Only build their table on request.
    table.ontoggle=()=>{
      if(!table.open||table.querySelector('table'))return
      table.insertAdjacentHTML('beforeend',`<div tabindex="0"><table><thead><tr><th scope="col">${mode==='hiring'?'Week of':'Period'}</th>${lines.map(l=>`<th scope="col">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>${days.slice().reverse().map(d=>`<tr><th scope="row">${labelDate(d)}</th>${positions.map(m=>{
        const point=m.get(d)
        if(!point)return '<td>—</td>'
        const v=format(point.value)
        return validSource(point.url)?`<td><a href="${esc(point.url)}" target="_blank" rel="noopener noreferrer">${v} ↗</a></td>`:`<td>${v}</td>`
      }).join('')}</tr>`).join('')}</tbody></table></div><p>Empty cells indicate no observation on that date.</p>`)
    }
    return ()=>watcher.disconnect()
  }

  window.compareSuppliers=(root,{esc,date,icon,link,coverage},ids)=>{
    const watched=unique(window.pulseWatch.active()?.ids||[])
    const requested=unique(ids||[])
    const initial=requested.length?requested:watched.length?watched:example
    const defaults=unique([...initial,...watched,...example]).slice(0,Math.max(2,Math.min(initial.length,4)))
    let selected=defaults.slice(), mode='revenue', range='90', filter=''
    let cleanup
    const annual=D.year.map(e=>({...e,ids:window.marketFiles.companyIds(e)})).sort((a,b)=>b.date.localeCompare(a.date))
    const option=(c,current)=>`<option value="${esc(c.id)}"${c.id===current?' selected':''}>${esc(c.name)}</option>`
    function options(current){
      const available=c=>c.id===current||!selected.includes(c.id)
      const list=catalog.filter(available)
      if(!watched.length)return list.map(c=>option(c,current)).join('')
      return [['Watchlist',true],['Other suppliers',false]].map(([label,onList])=>{
        const items=list.filter(c=>watched.includes(c.id)===onList)
        return items.length?`<optgroup label="${label}">${items.map(c=>option(c,current)).join('')}</optgroup>`:''
      }).join('')
    }
    const selector=(id,i)=>`<div class="cmp-slot" style="--series:${colors[i]}">
      <i></i><select aria-label="Supplier ${i+1}" data-cmp-pick="${i}">${options(id)}</select>
      <button data-cmp-remove="${i}" aria-label="Remove ${esc(companies.get(id).name)}">${icon('close',16)}</button></div>`
    function summary(line){
      const {id,series,events}=line, c=companies.get(id), p=data(id)
      const last=series.at(-1)
      let value='',detail='',source=''
      if(mode==='revenue'){
        if(c.revenue){
          value=last?dollars(last.value):esc(c.revenue.value)
          detail=`${last?date(last.date):esc(c.revenue.period)}<span class="cmp-growth">${esc(c.revenue.growth)} YoY</span>`
          source=link(c.revenue.url,c.certified?'SEC filing':'Reported figures')
        }else if(c.funding){
          value=esc(c.funding.amount)
          detail='Funding · '+(c.funding.date?.length===10?date(c.funding.date):esc(c.funding.date))
          source=link(c.funding.url,'Funding source')
        }
      }else if(mode==='stock'&&last){
        value=change(last.value)
        detail=p.stock.currency+' · '+date(series[0].date)+' to '+date(last.date)
        source=link(p.stock.url,'Price history')
      }else if(mode==='hiring'&&p.hiring){
        const h=p.hiring
        value=h.count+' open'
        detail=h.recent+' posted in 30 days · '+date(h.date)
        source=link(h.employerUrl||h.url,'Job board')
      }else if(mode==='events'){
        value=events.length+' recorded'
        detail=events.length?'Latest · '+date(events[0].date):'No matches in sources checked'
      }
      return `<div data-cmp-summary="${id}" style="--series:${line.color}"><a href="#company/${encodeURIComponent(id)}"><i></i>${esc(c.name)}</a>
        <strong>${value||'Unavailable'}</strong><span>${detail}</span>${source}
        ${series.length?'':`<small>No ${{revenue:'quarterly revenue',stock:'price',hiring:'job posting'}[mode]} history</small>`}</div>`
    }
    function timeline(){
      const records=annual.filter(e=>e.ids.some(id=>selected.includes(id)))
      const choices=D.groups.filter(g=>records.some(e=>e.group===g.id))
      const visible=records.filter(e=>!filter||e.group===filter)
      return `<section class="cmp-history"><div class="cmp-flex"><h2>Event sources (${visible.length})</h2>
        <select aria-label="Filter event sources" data-cmp-filter><option value="">All event types</option>${choices.map(g=>`<option value="${g.id}"${filter===g.id?' selected':''}>${esc(g.label)}</option>`).join('')}</select></div>
        ${visible.map(e=>`<details data-cmp-event><summary>${date(e.date)} · ${esc(e.ids.map(id=>companies.get(id)?.name||id).join(' + '))} · ${esc(groupLabel.get(e.group))}</summary>${e.items.map(it=>`<p>${esc(it.text)} ${link(it.url,it.source)}</p>`).join('')}</details>`).join('')||'<p>No matching events in these sources.</p>'}</section>`
    }
    function plot(){
      const lines=selected.map((id,i)=>{
        const events=annual.filter(e=>e.ids.includes(id))
        return {id,name:companies.get(id).name,color:colors[i],events,series:seriesFor(id,mode,range,events)}
      })
      linesForChart=lines
      const count=lines.filter(l=>l.series.length).length
      const label={revenue:count===lines.length?'Quarterly revenue · USD':'Reported financials',stock:'Stock price return',hiring:'Open jobs by posting week',events:'Recorded changes by month'}[mode]
      const hint={
        revenue:count?'Points mark each quarter end in USD. Growth compares revenue with the same period a year earlier. Only quarterly revenue histories appear on the chart.':'Funding amounts and reported revenue cover different periods and measures.',
        stock:'Each line starts at the last close on or before the start date. Price returns exclude dividends and use the listing currency.',
        hiring:'Lines count listings still open at capture, grouped by the week posted. Closed listings and hires are excluded.',
        events:`12 months through ${date(D.date)}. Both Decembers are partial. Each supplier includes shared events. Sources list each event once.`
      }[mode]
      return `<section class="cmp-plot" aria-label="Supplier trends">
        <div class="cmp-flex"><div role="group" aria-label="Comparison measure">${Object.entries(modes).map(([key,text])=>`<button data-cmp-mode="${key}" aria-pressed="${mode===key}">${text}</button>`).join('')}</div>
        ${mode==='stock'?`<div role="group" aria-label="Stock return period">${['30','90','365'].map(d=>`<button data-cmp-range="${d}" aria-pressed="${range===d}">${d==='365'?'1Y':d+'D'}</button>`).join('')}</div>`:''}</div>
        <h2>${label}</h2><div class="cmp-summary">${lines.map(summary).join('')}</div>
        ${count?`<div class="cmp-canvas"></div><details class="cmp-table"><summary>Chart data</summary></details>`:'<p>No comparable histories for these suppliers in this snapshot.</p>'}
        <details class="room-detail"><summary>How to read this chart</summary><p class="cmp-note">${hint}</p></details></section>${mode==='events'?timeline():''}`
    }
    function render(focus){
      cleanup?.()
      const showExample=!example.every(id=>selected.includes(id))
      root.innerHTML=`<div class="cmp">
        <div class="cmp-flex"><h1>Compare suppliers</h1>${coverage}</div>
        <div class="cmp-selectors">${selected.map(selector).join('')}
        ${selected.length<4?`<label>＋ Add supplier<select data-cmp-add aria-label="Add supplier"><option value="">Add supplier</option>${options('')}</select></label>`:''}</div>
        <div class="cmp-presets">
          <button aria-label="Reset view" data-cmp-reset>${icon('reset',16)} Reset</button>
          <details class="room-detail cmp-actions"><summary>Options</summary><div><span>Choose two to four suppliers</span>
          ${watched.length?`<button data-cmp-watched>Use watchlist${watched.length>4?' (first four)':''}</button>`:''}
          ${showExample?'<button data-cmp-example>Try Okta + Zscaler</button>':''}
          ${selected.length?'<button data-cmp-clear>Clear all</button>':''}
          </div></details>
          ${selected.length>=2?`<a class="cmp-review" href="#diligence/free/${selected.map(encodeURIComponent).join('/')}">Review shortlist</a>`:''}
        </div>
        ${selected.length>=2?plot():'<p class="cmp-empty" role="status">Add '+(selected.length?'one more supplier':'two suppliers')+' to compare their reported figures and events.</p>'}</div>`
      const host=root.querySelector('.cmp-canvas')
      if(host)cleanup=chart(host,linesForChart,mode,esc,date)
      if(focus)root.querySelector(focus)?.focus({preventScroll:true})
    }
    let linesForChart=[]
    root.onchange=e=>{
      const el=e.target
      if(el.hasAttribute('data-cmp-filter')){
        filter=el.value
        root.querySelector('.cmp-history').outerHTML=timeline()
        root.querySelector('[data-cmp-filter]').focus({preventScroll:true})
        return
      }
      if(!el.value || selected.includes(el.value)||!companies.has(el.value))return
      if(el.hasAttribute('data-cmp-add'))selected.push(el.value)
      else if(el.hasAttribute('data-cmp-pick'))selected[Number(el.dataset.cmpPick)]=el.value
      else return
      filter=''
      render(el.hasAttribute('data-cmp-pick')?`[data-cmp-pick="${el.dataset.cmpPick}"]`:'[data-cmp-add]')
    }
    root.onclick=e=>{
      const el=e.target.closest('button')
      if(!el)return
      let focus=''
      if(el.hasAttribute('data-cmp-reset')){selected=defaults.slice();mode='revenue';range='90'}
      else if(el.hasAttribute('data-cmp-remove')){selected.splice(Number(el.dataset.cmpRemove),1);focus='[data-cmp-add]'}
      else if(el.hasAttribute('data-cmp-watched'))selected=watched.slice(0,4)
      else if(el.hasAttribute('data-cmp-example'))selected=example.slice()
      else if(el.hasAttribute('data-cmp-clear')){selected=[];focus='[data-cmp-add]'}
      else if(el.dataset.cmpMode){mode=el.dataset.cmpMode;focus='[data-cmp-mode="'+mode+'"]'}
      else if(el.dataset.cmpRange){range=el.dataset.cmpRange;focus='[data-cmp-range="'+range+'"]'}
      else return
      filter=''
      render(focus||'[data-cmp-reset]')
    }
    render()
  }
})()
