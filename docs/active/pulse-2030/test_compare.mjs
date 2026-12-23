// Exercise the same comparison formatter used in the browser, independently of its controls.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8')
const D=JSON.parse(read('snapshot.json'))
D.performance=JSON.parse(read('performance.json'))
let watched=null
const context=vm.createContext({D,window:{pulseWatch:{active:()=>watched}},ResizeObserver:class{observe(){} disconnect(){}}})
for(const file of ['market-agent.js','compare.js'])vm.runInContext(read(file),context)
const a={esc:String,date:String,link:(url,text)=>text+' '+url,coverage:'',icon:()=>''}
const host={clientWidth:720,isConnected:true,nextElementSibling:{}}
const root={querySelector:s=>s==='.cmp-canvas'&&root.innerHTML.includes('cmp-canvas')?host:null}
function start(ids){context.window.compareSuppliers(root,a,ids)}
function click(dataset){root.onclick({target:{closest:()=>({dataset,hasAttribute:()=>false})}})}
function mode(key){click({cmpMode:key})}
start()
assert.deepEqual([...root.innerHTML.matchAll(/data-cmp-summary="([^"]+)"/g)].map(m=>m[1]),['okta','zscaler'])
assert.equal(host.innerHTML.match(/data-cmp-series/g).length,2)
watched={ids:['7ai','7ai','whatever','zenity'],renewals:{'7ai':'2027-01-01'}}
start()
assert.match(root.innerHTML,/\$130 million/)
assert.doesNotMatch(root.innerHTML,/2027-01-01|data-cmp-summary="whatever"|cmp-canvas/)
mode('stock')
assert.doesNotMatch(root.innerHTML,/cmp-canvas/)
mode('hiring')
assert.equal(host.innerHTML.match(/data-cmp-series/g).length,1)
assert.match(root.innerHTML,/45 open/)
start(['f5','zenity'])
mode('events')
assert.match(root.innerHTML,/F5 \+ Zenity/)
assert.equal(root.innerHTML.match(/Dec 3, 2026 · F5 \+ Zenity|2026-12-03 · F5 \+ Zenity/g).length,1)
for(const [id,{stock}] of Object.entries(D.performance.companies)) {
  if(!stock)continue
  start([id,'7ai'])
  mode('stock')
  for(const range of ['30','90','365']){
    click({cmpRange:range})
    const pct=stock.returns[range]
    assert.ok(root.innerHTML.includes(`<strong>${pct>0?'+':''}${pct.toFixed(1)}%</strong>`),id+' '+range)
    assert.equal(host.innerHTML.match(/data-cmp-series/g).length,1)
    assert.doesNotMatch(host.innerHTML,/NaN|Infinity/)
  }
}
console.log('Comparison checks passed for default pair, private suppliers, shared acquisition and stock returns.')
