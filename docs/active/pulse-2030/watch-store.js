/* Browser-local preferences for the local prototype. No network requests. */
(() => {
  'use strict';
  const key = 'pulse-2030-watch-v1';
  const copy = value => JSON.parse(JSON.stringify(value));
  const suppliers = new Set(D.companies.map(c => c.id));
  const groups = new Set(D.groups.map(g => g.id));
  const strings = (value, allowed) => Array.isArray(value) ? [...new Set(value.filter(x => typeof x === 'string' && (!allowed || allowed.has(x))))] : [];
  const metrics = {growth:'Quarterly revenue growth',funding:'Latest funding round',stock30:'Stock return · 30 days',stock90:'Stock return · 90 days',stock365:'Stock return · 365 days',hiringRecent:'Open roles posted · 30 days',hiringTotal:'Total open roles'};
  const cleanRules = rules => Array.isArray(rules) ? rules.filter(r=>r && Object.hasOwn(metrics,r.metric) && ['above','below'].includes(r.op) && typeof r.value==='number' && Number.isFinite(r.value) && (!r.supplier || suppliers.has(r.supplier))).map(r=>({metric:r.metric,op:r.op,value:r.value,supplier:r.supplier||''})) : [];
  // A date is local to the calendar. Subtract whole days without daylight saving offsets.
  const validDate = d => typeof d === 'string' && /^[1-9]\d{3}-\d\d-\d\d$/.test(d)
    && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
  const localDay = () => {
    if(window.pulseSample?.enabled)return window.pulseSample.today;
    const now = new Date();
    return new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10);
  };
  const leadDays = [30,60,90];
  const day = 86400000;
  const earlier = (date, n) => new Date(Date.parse(date)-n*day).toISOString().slice(0,10);
  const terms = value => {
    const auto = ['yes','no'].includes(value?.auto) ? value.auto : 'unknown';
    const notice = auto==='yes' && Number.isInteger(value.notice) && value.notice>=0 && value.notice<=9999 ? value.notice : null;
    const leads = leadDays.filter(n=>Array.isArray(value?.leads) && value.leads.includes(n));
    return {auto,notice,leads,basis:notice!==null && value.basis==='renewal'?'renewal':'notice'};
  };
  // The saved renewal date remains separate so existing watchlists do not opt into alerts.
  const plan = (date, value, today=localDay()) => {
    if(!validDate(date))return null;
    const {auto,notice,leads,basis:preferred} = terms(value);
    const by = notice===null ? null : earlier(date,notice);
    const basis = by && preferred==='notice' ? 'notice' : 'renewal';
    const target = basis==='notice' ? by : date;
    const daysLeft = (Date.parse(target)-Date.parse(today))/day;
    const noticeLeft = by ? (Date.parse(by)-Date.parse(today))/day : null;
    const lead = leads.find(n=>daysLeft<=n);
    const schedule = leads.map(n=>({lead:n,on:earlier(target,n)})).reverse();
    return {auto,notice,leads,date,by,basis,target,daysLeft,noticeLeft,lead,schedule};
  };
  const renewals = (value, today = localDay()) => {
    const list = clean(value);
    return (list?.ids || []).map(id => {
      const date = list.renewals[id] || '';
      const days = date ? (Date.parse(date)-Date.parse(today))/86400000 : null;
      return {id,date,days,plan:plan(date,list.contracts[id],today),bucket:!date?'undated':days<0?'past':days<=90?'upcoming':'later'};
    }).sort((a,b) => Math.abs(a.days ?? Infinity)-Math.abs(b.days ?? Infinity));
  };
  const renewalCount = (list, today) => renewals(list,today).filter(r => r.bucket === 'upcoming').length;
  const noticesDue = (list,today) => renewals(list,today)
    .filter(r=>r.days>=0 && r.plan?.by && r.plan.noticeLeft<=90)
    .sort((a,b)=>a.plan.noticeLeft-b.plan.noticeLeft);
  const renewalAlerts = (list,today) => list?.paused ? [] : renewals(list,today)
    .filter(r=>r.days>=0 && r.plan?.lead)
    .map(({id:company,plan:p})=>({...p,company,id:['renewal',company,p.date,p.basis,p.target,p.lead].join(':')}))
    .sort((a,b)=>a.daysLeft-b.daysLeft);
  const clean = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const ids = strings(value.ids,suppliers);
    const renewals = Object.fromEntries(ids.filter(id=>validDate(value.renewals?.[id])).map(id=>[id,value.renewals[id]]));
    const contracts = Object.fromEntries(Object.keys(renewals).map(id=>[id,terms(value.contracts?.[id])]));
    return {id:typeof value.id === 'string' ? value.id.slice(0,120) : '', name:typeof value.name === 'string' ? value.name.trim().slice(0,120) || 'My suppliers' : 'My suppliers', ids, renewals, contracts, groups:strings(value.groups,groups), below:typeof value.below === 'number' && Number.isFinite(value.below) ? value.below : null, rules:cleanRules(value.rules), paused:value.paused === true, read:strings(value.read).filter(id=>!id.startsWith('renewal:') || ids.some(s=>id.startsWith('renewal:'+s+':'+renewals[s]+':')))};
  };
  let lists = [], selected = null, storage = null;
  try {
    storage = window.pulseSample?.storage || window.localStorage;
    const raw = JSON.parse(storage.getItem(key) || 'null');
    if (raw && Array.isArray(raw.lists)) {
      const seen = new Set();
      lists = raw.lists.map(clean).filter(x => x && x.id && !seen.has(x.id) && seen.add(x.id));
      selected = lists.some(x => x.id === raw.selected) ? raw.selected : null;
    }
    storage.setItem(key, JSON.stringify({lists,selected}));
  } catch (_) { storage = null; }
  const persist = () => { if (storage) try { storage.setItem(key,JSON.stringify({lists,selected})); } catch (_) { storage = null; } };
  const events = value => {
    const list = clean(value); if (!list) return [];
    const seen = new Set();
    return D.feed.filter(event => {
      // The pinned F5 deal names Zenity in its title but has only F5 evidence items.
      const otherParties = event.id === '9cd4407a' ? ['zenity'] : [];
      const relevant = [...otherParties,event.company,...(event.items || []).map(item => item.company)].some(id => list.ids.includes(id));
      if (!relevant || seen.has(event.id)) return false;
      seen.add(event.id); return true;
    });
  };
  const matches = value => {
    const list = clean(value); if (!list || list.paused) return [];
    return events(list).flatMap(event => {
      const reasons = [], facts = {matchCategories:[]};
      if (list.groups.includes(event.group)) {
        reasons.push((D.groups.find(g => g.id === event.group)?.label || event.group) + ' alert');
        facts.matchCategories.push('eventType');
      }
      // Bind structured growth to this exact reported quarter and source URL.
      if (list.below !== null && event.group === 'results') {
        const revenue = D.companies.find(c => c.id === event.company)?.revenue;
        const period = revenue?.period?.match(/^Quarter ended (\d{4}-\d{2}-\d{2})$/);
        const numeric = typeof revenue?.growth === 'string' && /^[+-]?(?:\d+(?:\.\d+)?)%$/.test(revenue.growth);
        if (period && numeric && revenue.url === event.url && event.id === 'filing-' + event.company + '-' + period[1]) {
          const growth = Number(revenue.growth.slice(0,-1));
          if (growth < list.below) {
            reasons.push('Reported quarterly revenue growth of ' + growth + '% year over year is below your ' + list.below + '% threshold (' + revenue.period + ')');
            facts.matchCategories.push('quarterlyGrowth');
            facts.reportedGrowth={yearOverYear:revenue.growth,period:revenue.period,url:revenue.url};
          }
        }
      }
      return reasons.length ? [{event,reason:reasons.join(' and ') + '.',facts}] : [];
    });
  };
  const observation = (c,metric) => {
    const p=D.performance?.companies?.[c.id]; let value=null,date='',url='',unit='',source='';
    if(metric==='growth') { const r=c.revenue; if(/^(?:Quarter ended \d{4}-\d{2}-\d{2}|Q[1-4] (?:FY)?\d{4})$/.test(r?.period||'') && /^[+-]?(?:\d+(?:\.\d+)?)%$/.test(r?.growth||'')) {value=Number(r.growth.slice(0,-1));date=/\d{4}-\d{2}-\d{2}$/.test(r.period)?r.period.slice(-10):r.period;url=r.url;unit='% year over year';source='Reported quarter';} }
    if(metric==='funding') {const r=c.funding;const v=p?.fundingMillions;if(typeof v==='number'&&Number.isFinite(v)&&r){value=v;date=r.date;url=r.url;unit='USD million';source='Funding announcement';}}
    if(metric.startsWith('stock')) {value=p?.stock?.returns?.[metric.slice(5)];date=p?.stock?.date;url=p?.stock?.url;unit='%';source='Stock price history';}
    if(metric.startsWith('hiring')) {value=metric==='hiringRecent'?p?.hiring?.recent:p?.hiring?.count;date=p?.hiring?.date;url=p?.hiring?.url;unit='roles';source=p?.hiring?.source||'Open job listings';}
    return typeof value==='number' && Number.isFinite(value) && date && /^https?:\/\//.test(url||'') ? {value,date,url,unit,source} : null;
  };
  const performance = value => {
    const list=clean(value), matches=[],skipped=[];if(!list||list.paused)return {matches,skipped};
    for(const [i,r] of list.rules.entries()) for(const id of list.ids.filter(id=>!r.supplier||id===r.supplier)) {
      const c=D.companies.find(c=>c.id===id),o=observation(c,r.metric);
      if(!o){skipped.push({company:id,metric:r.metric});continue;}
      if(r.op==='above'?o.value>r.value:o.value<r.value) matches.push({id:'metric-'+id+'-'+r.metric+'-'+r.op+'-'+r.value+'-'+o.date,company:id,name:c.name,metric:r.metric,label:metrics[r.metric],op:r.op,threshold:r.value,...o});
    }
    return {matches:matches.filter((m,i,a)=>a.findIndex(x=>x.id===m.id)===i),skipped};
  };
  window.pulseWatch = {metrics, performance, observation, localDay, renewals, renewalCount,
    leadDays, plan, noticesDue, renewalAlerts,
    all:() => copy(lists),
    save(value) {
      const list = clean(value); if (!list) throw new TypeError('A supplier list is required');
      if (!list.id) { do { list.id = 'watch-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10); } while (lists.some(x => x.id === list.id)); }
      const index = lists.findIndex(x => x.id === list.id);
      if (index < 0) lists.push(list); else lists[index] = list;
      selected = list.id; persist(); return copy(list);
    },
    remove(id) { lists = lists.filter(x => x.id !== id); if (selected === id) selected = null; persist(); },
    active:() => copy(lists.find(x => x.id === selected) || null),
    select(id) { selected = lists.some(x => x.id === id) ? id : null; persist(); return this.active(); },
    persistent:() => Boolean(storage), events, matches,
    example:() => ({id:'',name:'My security suppliers',ids:['okta','f5','crwd','zscaler'].filter(id => suppliers.has(id)),groups:['ownership'],below:15,paused:false,read:[]})
  };
})();
