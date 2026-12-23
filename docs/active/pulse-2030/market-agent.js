;(() => {
  'use strict';
  const clone = x => JSON.parse(JSON.stringify(x));
  const windowRange = {from:new Date(Date.parse(D.date) - 365 * 86400000).toISOString().slice(0,10),through:D.date};
  const limits = ['Coverage is partial. No matches means none found in checked sources.', 'This local dated snapshot does not refresh. Missing information is unknown, never zero.', 'Keep source, date and reporting period with each fact. Event summaries are outside SEC revenue certification.', 'Grouped events may include several reports of one transaction. Do not add year events to recent feed events.'];
  const attribution = {name:'Security Market Pulse',url:'https://securitymarketpulse.com/',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/'};
  const companyIds = event => [...new Set((event.items || []).map(i=>i.company).concat(event.date === '2026-12-03' && event.group === 'ownership' && event.items.some(i=>i.company === 'f5' && /Zenity/i.test(i.text)) ? ['zenity'] : []))].sort();
  const domainIds = event => [...new Set(companyIds(event).flatMap(id=>D.companies.find(c=>c.id===id)?.domains || []))].sort();
  const key = e => JSON.stringify([e.date,e.group,e.items.map(i=>[i.company,i.date,i.source,i.url,i.text]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))]);
  const hash = text => { let h=2166136261; for(let i=0;i<text.length;i++) h=Math.imul(h ^ text.charCodeAt(i),16777619); return (h>>>0).toString(16).padStart(8,'0'); };
  const keys = new Map();
  const records = new Map();
  for(const event of D.year) {
    const canonical=key(event), id='market-'+event.date+'-'+hash(canonical);
    if(keys.has(id) && keys.get(id)!==canonical) throw Error('Market event ID collision');
    if(records.has(canonical)) throw Error('Duplicate market event');
    keys.set(id,canonical);
    records.set(canonical,{id,date:event.date,month:event.date.slice(0,7),groupId:event.group,companyIds:companyIds(event),domainIds:domainIds(event),evidence:clone(event.items)});
  }
  const packet = (events,label='All market events') => ({schemaVersion:'1.0',scope:label,snapshot:D.date,window:clone(windowRange),coverage:clone(D.coverage),partialCoverage:true,limits:clone(limits),attribution:clone(attribution),events:events.map(event=>{ const record=records.get(key(event)); if(!record) throw Error('Event is outside the market snapshot'); return clone(record); })});
  const index = () => {
    const rows=[...records.values()];
    const counts=(items,field)=>items.map(({id,name,label})=>({id,name:name || label || id,eventCount:rows.filter(e=>Array.isArray(e[field])?e[field].includes(id):e[field]===id).length}));
    const months=[]; for(let date=windowRange.from.slice(0,7);date<=D.date.slice(0,7);){months.push({id:date}); const [y,m]=date.split('-').map(Number);date=m===12?(y+1)+'-01':y+'-'+String(m+1).padStart(2,'0');}
    return {schemaVersion:'1.0',snapshot:D.date,window:clone(windowRange),dataUrl:'./market.json',eventCount:rows.length,noJavaScriptRequired:true,partialCoverage:true,limits:clone(limits),attribution:clone(attribution),schema:{events:'id, date, month, groupId, companyIds[], domainIds[], evidence[] (original company, date, source, url, text)',matching:'Use exact IDs. A shared deal can match several suppliers or domains; deduplicate by event id.'},domains:counts(D.domains,'domainIds'),months:counts(months,'month').map(m=>({...m,dataUrl:'./months/'+m.id+'.json'})),suppliers:counts(D.companies,'companyIds'),eventTypes:counts(D.groups,'groupId'),lookupExamples:[{field:'domainIds',includes:D.domains[0].id},{field:'month',equals:D.date.slice(0,7)},{field:'companyIds',includes:'okta'},{field:'groupId',equals:'ownership'}]};
  };
  const markdown = p => ['# Security Market Pulse market events','',p.scope,'',p.window.from+' to '+p.window.through+'. Snapshot '+p.snapshot+'.','',...p.limits.map(x=>'- '+x),'',...p.events.flatMap(e=>['## '+e.date+' · '+e.groupId,'', 'Event '+e.id+'. Suppliers: '+e.companyIds.join(', ')+'. Domains: '+e.domainIds.join(', ')+'.','',...e.evidence.map(i=>'- '+i.date+' · '+i.company+' · ['+i.source+']('+i.url+') · '+i.text),'']),'## Coverage','',...p.coverage.map(c=>'- '+c.label+': '+c.read+' of '+c.registered+' sources read.'),'','['+p.attribution.name+']('+p.attribution.url+') · ['+p.attribution.license+']('+p.attribution.licenseUrl+')',''].join('\n');
  window.marketFiles={packet,markdown,index,companyIds,domainIds};
})();
