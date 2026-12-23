/* These previews use the same local snapshot. Nothing in it reads or
   writes the reader's saved data. A reload restores the original scenario. */
;(() => {
  'use strict'
  const mode=new URLSearchParams(location.search).get('sample')
  if(!['1','first','free','pro'].includes(mode))return
  const through='2026-12-07'
  const list={
    id:'sample-core',name:'Core suppliers',ids:['okta','cyera','sailpoint','s1','fortinet'],
    groups:['leadership','funding'],
    rules:[{metric:'growth',op:'below',value:20,supplier:'sailpoint'}],
    renewals:{okta:'2027-03-01',s1:'2027-02-15',fortinet:'2027-03-15'},
    contracts:{
      okta:{auto:'yes',notice:60,leads:[30,60,90],basis:'notice'},
      s1:{auto:'no',leads:[30]},
      fortinet:{auto:'no',leads:[30,60]}
    }
  }
  const records=new Map(mode==='first'?[]:[
    ['pulse-2030-watch-v1',JSON.stringify({lists:[list],selected:list.id})],
    ['pulse-2030-visit-v1',JSON.stringify({at:through+'T12:00:00Z',through,
      ids:D.feed.filter(event=>event.date<=through).map(event=>event.id)})]
  ])
  window.pulseSample={enabled:true,mode:mode==='1'?'free':mode,today:D.date,storage:{
    getItem:key=>records.get(key)??null,
    setItem:(key,value)=>records.set(key,value),
    removeItem:key=>records.delete(key)
  }}
})()
