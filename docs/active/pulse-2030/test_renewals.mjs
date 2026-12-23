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
