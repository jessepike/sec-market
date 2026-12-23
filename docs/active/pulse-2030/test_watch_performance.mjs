import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const D=JSON.parse(fs.readFileSync('../reader-prototype/data.json','utf8'));
D.performance=JSON.parse(fs.readFileSync('performance.json','utf8'));
const context={D,window:{}};
vm.runInNewContext(fs.readFileSync('watch-store.js','utf8'),context);
const store=context.window.pulseWatch;
const base={name:'Private list',ids:D.companies.map(c=>c.id),groups:[],below:null,rules:[],read:[]};
for(const c of D.companies) for(const metric of Object.keys(store.metrics)) {
 const o=store.observation(c,metric);if(!o)continue;
 const list={...base,ids:[c.id],rules:[{metric,op:'above',value:o.value,supplier:c.id}]};
 assert.equal(store.performance(list).matches.length,0,'strict comparison');
 list.rules[0].value=o.value-1;
 assert.equal(store.performance(list).matches.length,1,'above threshold');
 list.rules[0].op='below';list.rules[0].value=o.value+1;
 const saved=store.save(list);assert.equal(store.performance(saved).matches.length,1,'save and below threshold');
 const match=store.performance(saved).matches[0];assert.ok(match.url&&match.date&&match.source);
 saved.rules.push({...saved.rules[0]});assert.equal(store.performance(saved).matches.length,1,'duplicate match deduplicated');
}
const missing=D.companies.find(c=>!D.performance.companies[c.id]?.stock);
if(missing){const r=store.performance({...base,ids:[missing.id],rules:[{metric:'stock30',op:'below',value:100,supplier:''}]});assert.equal(r.matches.length,0);assert.equal(r.skipped.length,1);}
const annual={id:'annual',revenue:{period:'FY2026',growth:'+15%',url:'https://example.com'}};
assert.equal(store.observation(annual,'growth'),null);
for(const period of ['Q3 2026','Q4 FY2026']) assert.equal(store.observation({...annual,revenue:{...annual.revenue,period}},'growth').value,15);
console.log('Threshold directions, strict equality, all available measures, persistence, sources, deduplication and missing data passed.');
