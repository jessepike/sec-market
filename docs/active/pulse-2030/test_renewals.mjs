import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const D=JSON.parse(fs.readFileSync(new URL('../reader-prototype/data.json',import.meta.url)))
const script=fs.readFileSync(new URL('watch-store.js',import.meta.url),'utf8')
const old={id:'first',name:'Test',ids:['okta','f5','crwd','zenity','zscaler'],groups:['ownership'],below:10,read:['old']}
let saved=JSON.stringify({lists:[old],selected:old.id})
const storage={getItem:()=>saved,setItem:(_,value)=>{saved=value}}
function load(localStorage) {
  const context={D,window:{localStorage}}
  vm.runInNewContext(script,context)
  return context.window.pulseWatch
}
const store=load(storage)
assert.equal(store.persistent(),true)
const original=store.active()
assert.equal(Object.keys(original.renewals).length,0)
assert.equal(original.read[0],'old')
assert.equal(store.renewalCount(null),0)
assert.equal(store.renewalCount(original),0)
const today='2027-01-01'
const first=store.save({...original,renewals:{okta:'2027-04-01',f5:today,zenity:'2027-04-02',zscaler:'2026-12-31',crwd:'2027-02-29',unknown:'2027-03-01'}})
assert.equal(Object.keys(first.renewals).length,4)
assert.equal(store.renewalCount(first,today),2)
assert.equal(store.renewals(first,today).map(r=>[r.id,r.days,r.bucket].join('/')).join(' '),
  'f5/0/upcoming zscaler/-1/past okta/90/upcoming zenity/91/later crwd//undated')
const second=store.save({ids:['okta','crwd','f5'],renewals:{okta:'2028-02-29',crwd:'2027-01-01T00:00',f5:'2027-1-02'}})
assert.equal(Object.keys(second.renewals).length,1)
assert.equal(second.renewals.okta,'2028-02-29')
const reloaded=load(storage)
assert.equal(reloaded.active().id,second.id)
assert.equal(reloaded.select(first.id).renewals.okta,'2027-04-01')
const edited=reloaded.save({...first,paused:true,ids:['okta','f5'],renewals:{...first.renewals,f5:''}})
assert.equal(JSON.stringify(edited.renewals),'{"okta":"2027-04-01"}')
assert.equal(reloaded.renewalCount(edited,today),1)
assert.equal(reloaded.select(second.id).renewals.okta,'2028-02-29')
const temporary=load(undefined)
assert.equal(temporary.persistent(),false)
temporary.save(first)
assert.equal(temporary.active().renewals.f5,today)
console.log('Renewal migration, validation, calendar boundaries, list isolation, editing, removal, reload and temporary storage passed.')

// Keep contract alerts independent of the event feed, saved thresholds and the renewal bucket.
const terms={auto:'yes',notice:60,leads:[90,60,30,30,0,'90',89]}
const tracked=store.save({...old,ids:['okta'],renewals:{okta:'2027-05-01'},contracts:{okta:terms}})
assert.equal(store.renewalCount(tracked,today),0)
assert.equal(store.noticesDue(tracked,today)[0].plan.by,'2027-03-02')
assert.equal(store.renewalAlerts(first,today).length,0)
assert.equal(store.renewalAlerts(null,today).length,0)
assert.equal(store.renewalAlerts(tracked,'2026-12-01').length,0)
const [ninety]=store.renewalAlerts(tracked,'2026-12-02')
assert.equal(ninety.lead,90)
assert.equal(ninety.daysLeft,90)
assert.equal(store.renewalAlerts(tracked,'2026-12-31')[0].id,ninety.id)
const read=store.save({...tracked,read:[ninety.id]})
assert.equal(store.renewalAlerts(read,today).length,1)
const [sixty]=store.renewalAlerts(read,today)
assert.equal(sixty.daysLeft,60)
assert.equal(sixty.lead,60)
assert.equal(sixty.basis,'notice')
assert.equal(sixty.target,'2027-03-02')
assert.ok(!read.read.includes(sixty.id))
assert.equal(store.renewalAlerts(read,'2027-01-31')[0].lead,30)
assert.equal(store.renewalAlerts(read,'2027-03-02')[0].daysLeft,0)
assert.equal(store.renewalAlerts(read,'2027-05-01')[0].daysLeft,-60)
assert.equal(store.renewalAlerts(read,'2027-05-02').length,0)
assert.equal(store.noticesDue(read,'2027-05-02').length,0)
assert.equal(store.renewalAlerts({...read,paused:true},today).length,0)
assert.equal(store.noticesDue({...read,paused:true},today).length,1)
assert.equal(store.noticesDue({...read,contracts:{okta:{...terms,leads:[]}}},today).length,1)
assert.equal(store.renewalAlerts({...read,contracts:{okta:{...terms,leads:[]}}},today).length,0)
const basis={...read,contracts:{okta:{...terms,basis:'renewal'}}}
assert.equal(store.renewalAlerts(basis,today).length,0)
assert.equal(store.renewalAlerts(basis,'2027-01-31')[0].lead,90)
assert.equal(store.noticesDue(basis,today)[0].plan.by,'2027-03-02')
assert.equal(store.plan('2028-03-01',{...terms,notice:1}).by,'2028-02-29')
assert.equal(store.plan('2028-03-01',{...terms,notice:0}).by,'2028-03-01')
for(const notice of [undefined,null,'',-1,2.5,NaN,10000]) {
  const p=store.plan('2027-03-01',{...terms,notice})
  assert.equal(p.by,null)
  assert.equal(p.basis,'renewal')
}
assert.equal(store.plan('2027-03-01',{...terms,auto:'no'}).by,null)
assert.equal(store.plan('2027-03-01',{...terms,auto:'unknown'}).by,null)
const restore=load(storage)
assert.equal(restore.active().contracts.okta.notice,60)
assert.equal(restore.active().contracts.okta.leads.join(','),'30,60,90')
assert.equal(restore.select(second.id).contracts.okta.notice,null)
assert.equal(restore.save({...read,renewals:{}}).contracts.okta,undefined)
assert.equal(restore.active().read.length,0)
assert.equal(restore.save({...read,ids:[]}).contracts.okta,undefined)
console.log('Contract notice dates, per-supplier alerts, reading, pause, lapse, validation and isolation passed.')
