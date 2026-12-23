// One numbered marker per day with matching records. Only markers encode counts.
// The threads are a projection under those markers, not extra observations.
;(() => {
  const clamp = (x,min,max) => Math.max(min,Math.min(max,x))
  const time = date => new Date(date).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
  const make = (parent,tag,cls,txt) => {
    const el = document.createElement(tag)
    el.className = cls
    if(txt !== undefined) el.textContent = txt
    parent.append(el)
    return el
  }
  const px = x => x+'px'
  const companyNames = new Map(D.companies.map(c=>[c.id,c.name]))
  const month = Array.from({length:30},(_,i) => new Date(Date.parse(D.date)-(29-i)*86400000).toISOString().slice(0,10))

  // A spine interpolates the tops of neighboring peaks, with a trough after
  // a gap in activity. Each thread shifts slightly as the surface approaches.
  function field(ctx,peaks,w,h,base,day) {
    const palette = ctx.createLinearGradient(0,0,w,0)
    for (const [pos,col] of [[0,'#0fbadc'],[.24,'#087fef'],[.46,'#2152e7'],[.65,'#7240e3'],[.84,'#6636db'],[1,'#3d8efa']]) palette.addColorStop(pos,col)
    const dots = peaks.map(p=>[p.x,base-p.y])
    const nodes=[[-day*2,0]]
    for(let i=0;i<dots.length;i++){
      const [x,y]=dots[i]
      if(i){
        const [a,b]=dots[i-1], gap=(x-a)/day
        if(gap>1.5) nodes.push([a+(x-a)*.49, Math.min(y,b)*Math.max(.02,.38-gap*.047)])
        else if(y===b) nodes.push([(x+a)/2,y*.88])
      }
      nodes.push([x,y])
    }
    const last=nodes.at(-1)[0]
    nodes.push([Math.min(w+day*2,last+day*4),0])
    const profile=[]
    for(let i=1;i<nodes.length;i++){
      const [x,y]=nodes[i-1], [end,to]=nodes[i]
      const steps=Math.max(5,Math.ceil((end-x)/1.3))
      for(let j=0;j<steps;j++){
        const t=j/steps
        profile.push([x+(end-x)*t,y+(to-y)*t*t*(3-2*t)])
      }
    }
    function path(t){
      const line=new Path2D()
      const arc=Math.sin(Math.PI*t)
      for(const [x,y] of profile){
        const u=x/w
        const dx=(arc*(.84*Math.sin(8*u+2*t+1)-.63)+t*2.2)*day
        const dy=(.15*Math.sin(15*u+6*t)+.12*Math.cos(23*u+1+t*4))*arc
        const ridge=y*Math.max(0,1-t+dy)
        const lift=arc*h*(.038+.029*Math.sin(21*u+8*t)+.021*Math.sin(10*u+3*t))
        line.lineTo(x+dx,base-ridge-lift+t*9)
      }
      return line
    }
    ctx.save()
    ctx.strokeStyle=ctx.fillStyle=palette
    for(let j=0;j<=58;j++) {
      const t=j/58, line=path(t)
      const shared=Math.sin(Math.PI*t)
      ctx.globalAlpha=.014-.008*t
      const fill=new Path2D(line)
      fill.lineTo(w+day*5,base+12); fill.lineTo(-day*4,base+12); fill.closePath()
      ctx.fill(fill)
      ctx.globalAlpha=j===0 ? .92 : (.48-.36*t+.16*Math.cos(t*11))
      ctx.lineWidth=j===0?1.7:.7+.14*shared
      ctx.stroke(line)
    }
    ctx.globalCompositeOperation='destination-in'
    const fade=ctx.createLinearGradient(0,base-32,0,base+11)
    fade.addColorStop(0,'#fff'); fade.addColorStop(.66,'#ffffffc9');fade.addColorStop(1,'#ffffff00')
    ctx.globalAlpha=1;ctx.fillStyle=fade;ctx.fillRect(0,0,w,h)
    const edges=ctx.createLinearGradient(0,0,w,0)
    edges.addColorStop(0,'#ffffff12');edges.addColorStop(.042,'white');edges.addColorStop(.96,'white');edges.addColorStop(1,'#ffffff00')
    ctx.fillStyle=edges;ctx.fillRect(0,0,w,h)
    ctx.restore()
  }

  window.drawPulse = (host,events,selected,onSelectDate,from) => {
    // Keep backfilled records in view, even if their event date predates the visit.
    const start=from && [from,...events.map(e=>e.date)].sort()[0]
    const dates=start?month.slice(Math.min(23, Math.max(0,month.indexOf(start)))):month
    host._pulseCleanup?.()
    const focusISO = host.contains(document.activeElement) && document.activeElement.dataset.day
    host.replaceChildren()
    const plot=make(host,'div','mp-landscape')
    plot.setAttribute('role','group')
    plot.setAttribute('aria-label','Daily changes, '+time(dates[0])+' to '+time(dates.at(-1))+'. Each number is a daily count. Select a day to filter.')
    const days=dates.map((date,i)=>{
      const items=events.filter(e=>e.date===date)
      const names=[...new Set(items.map(e=>companyNames.get(e.company)||e.company))]
      return {date,i,n:items.length,names}
    })
    const peaks=days.filter(d=>d.n)
    if(!peaks.length){
      plot.classList.add('mp-empty')
      make(plot,'p','','No matching changes in the sources checked.')
    }
    const canvas=make(plot,'canvas','')
    canvas.setAttribute('aria-hidden','true')
    const ctx=canvas.getContext('2d')
    make(plot,'div','mp-guide')
    const highlight=make(plot,'div','mp-highlight')
    const readout=make(plot,'div','mp-readout')
    readout.setAttribute('aria-hidden','true')
    let hover=null, focus=null
    const active=peaks.find(p=>p.date===selected)
    function trace(){
      const current=hover||focus||active
      plot.classList.toggle('mp-tracing',!!current)
      if(!current) return
      for(const p of peaks) p.button.classList.toggle('mp-hot',p===current)
      highlight.style.left=px(current.x)
      highlight.style.top=px(current.y)
      readout.textContent=time(current.date)+' · '+current.n+(current.n===1?' change':' changes')
      const x=clamp(current.x-readout.offsetWidth/2,0,plot.clientWidth-readout.offsetWidth)
      readout.style.left=px(x)
      readout.style.zIndex=2
      for(const label of plot.querySelectorAll('.mp-tick')) {
        label.style.visibility=label.offsetLeft < x+readout.offsetWidth+4 && label.offsetLeft+label.offsetWidth > x-4 ? 'hidden' : ''
      }
    }
    function reset(){
      trace()
      if(!hover&&!focus&&!active){
        for(const el of plot.querySelectorAll('.mp-tick')) el.style.visibility=''
        for(const p of peaks) p.button.classList.remove('mp-hot')
      }
    }
    for(const [i,p] of peaks.entries()){
      const button=p.button=make(plot,'button','mp-point')
      button.type='button'
      button.dataset.day=p.date
      button.setAttribute('aria-label',time(p.date)+', '+p.n+(p.n===1?' change, ':' changes, ')+p.names.join(', '))
      button.setAttribute('aria-pressed',String(active===p))
      make(button,'span','mp-key',p.n)
      p.caption=make(button,'span','mp-caption')
      button.onclick=()=>onSelectDate(active===p?'':p.date)
      button.onpointerenter=e=>{if(e.pointerType!=='touch'){hover=p;trace()}}
      button.onpointerleave=()=>{hover=null;reset()}
      button.onfocus=()=>{focus=p;trace()}
      button.onblur=()=>{focus=null;reset()}
      button.onkeydown=e=>{
        if(e.key==='Escape'&&active){onSelectDate('');return}
        const target={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:peaks.length-1}[e.key]
        if(target!==undefined){
          e.preventDefault(); hover=null; peaks[clamp(target,0,peaks.length-1)].button.focus()
        }
      }
    }
    let lastSize=''
    function paint(force=false){
      const w=plot.clientWidth,h=plot.clientHeight
      if(!w||!h) return
      const size=w+'/'+h+'/'+devicePixelRatio
      if(!force&&lastSize===size)return
      lastSize=size
      const ratio=Math.min(devicePixelRatio||1,3)
      canvas.width=w*ratio; canvas.height=h*ratio; ctx.scale(ratio,ratio)
      const inset=Math.max(22,w*.034)
      const day=(w-2*inset)/(dates.length-1), base=h-49, axis=h-32
      const unit=(base-47)/Math.max(2,...peaks.map(p=>p.n))
      const busy=[]
      const collision=(x,y,ww,hh)=>busy.some(([a,b,c,d])=>x<a+c+4&&x+ww+4>a&&y<b+d+3&&y+hh+3>b)
      for(const d of days){
        d.x=inset+day*d.i
        d.y=base-unit*d.n
      }
      if(peaks.length)field(ctx,peaks,w,h,base,day)
      for(const d of days){
        const x=Math.round(d.x)+.5
        ctx.beginPath();ctx.moveTo(x,axis);ctx.lineTo(x,axis-(d.n?8:4))
        ctx.strokeStyle=d.n?'#31588d':'#acbacf';ctx.stroke()
      }
      for(const p of peaks){

        // Adjacent days can be closer than a finger width. Fan their buttons
        // apart, and keep a leader pinned to the true underlying x position.
        let lo=p.i,hi=p.i
        while(days[lo-1]?.n===p.n)lo--
        while(days[hi+1]?.n===p.n)hi++
        const sibling=lo===hi ? null : days[p.i===lo ? hi : lo]
        const crowded=day<44 && sibling
        const dx=crowded ? (p.i-(lo+hi)/2)*(44-day) : 0
        const bx=p.x+dx, by=p.y-(crowded?9:0)
        const ink=p.i<dates.length*.26?'#0764b6':p.i<dates.length*.5?'#204fca':'#6634bc'
        ctx.strokeStyle='#27349666';ctx.setLineDash([2,3])
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,axis-8);ctx.stroke();ctx.setLineDash([])
        if(crowded){
          ctx.beginPath();ctx.arc(p.x,p.y,3,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill()
          ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(bx,by);ctx.strokeStyle=ink;ctx.stroke()
        }
        Object.assign(p.button.style,{left:px(bx),top:px(by)})
        p.button.style.setProperty('--mp',ink)
        Object.assign(p,{bx,by,sibling})
        busy.push([bx-14,by-14,28,28])
        busy.push([p.x-day*.36,p.y,day*.72,base-p.y])
      }
      for(const p of [...peaks].sort((a,b)=>b.n-a.n)){
        const label=p.caption
        const name=p.names.length>2?p.names.length+' companies':p.names.map(n=>n.replace('Xage Security','Xage')).join(' + ')
        label.textContent=name
        label.hidden=false
        const ww=label.offsetWidth
        const half=p.button.offsetWidth/2
        const offset=p.sibling ? (p.sibling.i>p.i? -ww+10:-10) : -ww/2
        const options=[[offset,-38],[-ww/2,-38],[18,-30],[-ww-18,-30]]
        const fits=options.find(([dx,dy])=>{
          const x=clamp(p.bx+dx,0,w-ww), y=p.by+dy
          if(y<0||collision(x,y,ww,20))return false
          label.style.left=px(x-p.bx+half)
          label.style.top=px(y-p.by+p.button.offsetHeight/2)
          busy.push([x,y,ww,20])
          return true
        })
        label.hidden=!fits
      }
      for(const el of plot.querySelectorAll('.mp-tick'))el.remove()
      const intervals=w<450?3:w<680?4:6
      for(let tick=0;tick<=intervals;tick++){
        const i=Math.round(tick*(dates.length-1)/intervals)
        const el=make(plot,'span','mp-tick',time(days[i].date))
        el.style.left=px(clamp(days[i].x-el.offsetWidth/2,0,w-el.offsetWidth))
      }
      trace()
    }
    const resize=new ResizeObserver(()=>paint())
    resize.observe(plot)
    host._pulseCleanup=()=>resize.disconnect()
    paint()
    document.fonts?.ready.then(()=>{if(plot.isConnected)paint(true)})
    if(focusISO)peaks.find(p=>p.date===focusISO)?.button.focus({preventScroll:true})
    return host._pulseCleanup
  }
})()
