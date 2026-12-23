/* Browser-local preferences for the local prototype. No network requests. */
(() => {
  'use strict';
  const key = 'pulse-2030-watch-v1';
  const copy = value => JSON.parse(JSON.stringify(value));
  const suppliers = new Set(D.companies.map(c => c.id));
  const groups = new Set(D.groups.map(g => g.id));
  const strings = (value, allowed) => Array.isArray(value) ? [...new Set(value.filter(x => typeof x === 'string' && (!allowed || allowed.has(x))))] : [];
  const clean = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return {id:typeof value.id === 'string' ? value.id.slice(0,120) : '', name:typeof value.name === 'string' ? value.name.trim().slice(0,120) || 'My suppliers' : 'My suppliers', ids:strings(value.ids,suppliers), groups:strings(value.groups,groups), below:typeof value.below === 'number' && Number.isFinite(value.below) ? value.below : null, paused:value.paused === true, read:strings(value.read)};
  };
  let lists = [], selected = null, storage = null;
  try {
    storage = window.localStorage;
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
    const list = clean(value); if (!list) return [];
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
  window.pulseWatch = {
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
