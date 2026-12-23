import {writeFileSync} from 'node:fs'
import {feedEntries, filingLedger} from '../../../web/src/data/tracker/feed'
import {trackerSuppliers} from '../../../web/src/data/tracker/suppliers'
import {displayDomainIds,trackerDomains} from '../../../web/src/data/tracker/domains'
import {sourceFreshness} from '../../../web/src/data/tracker/sourceFreshness'
import {eventGroups,countedUnits,yearChanges,type ChangeItem} from '../../../web/src/data/tracker/presentation'
import {evidenceById} from '../../../web/src/data/evidence'
import {runStatus} from '../../../web/src/data/runStatus'
import {isCertifiedSupplier,certifiedClaimCount,receiptComplete} from '../../../web/src/data/tracker/certification'
import {shortSupplierName} from '../../../web/src/data/tracker/names'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import { suppliers } from '../../../contracts/market.json'
const aliases = new Map(suppliers.map(s=>[s.id, s.aliases]))

// Prototype pinned to the review snapshot. Never apply these labels to another day's data.
assert.equal(runStatus.lastChecked, '2026-12-22')
const headlines: Record<string, string> = {
  '0899932e': 'Okta appointed Padmanabhan Srinivasan to its board.',
  '200d1d03': 'Cyera raised $1B in new funding.',
  '0d10b26a': 'Xage Security raised $65M in a round led by GI Partners.',
  'filing-sailpoint-2026-10-31': 'SailPoint reported $329M in revenue for the quarter ended Oct 31, up 16.5% year over year.',
  'filing-s1-2026-10-31': 'SentinelOne reported $315M in revenue for the quarter ended Oct 31, up 21.5% year over year.',
  '60d99dc4': 'F5 expects to use a term loan of up to $500M to help buy Zenity.',
  '6ae4c645': 'F5 raised its fiscal 2027 revenue growth guidance from 8–9% to 9–10%.',
  '7c254b01': 'F5 expects Zenity to add at least one percentage point to revenue growth in each of fiscal 2028 and 2029.',
  '9cd4407a': 'F5 agreed to buy Zenity for about $700M, subject to regulatory approval.',
  'filing-netskope-2026-10-31': 'Netskope reported $233M in revenue for the quarter ended Oct 31, up 26.7% year over year.',
  'filing-okta-2026-10-31': 'Okta reported $834M in revenue for the quarter ended Oct 31, up 12.4% year over year.',
  'filing-rubrik-2026-10-31': 'Rubrik reported $462M in revenue for the quarter ended Oct 31, up 31.8% year over year.',
  'filing-zscaler-2026-10-31': 'Zscaler reported $949M in revenue for the quarter ended Oct 31, up 20.5% year over year.',
  '6bea5200': 'ePlus named Amanda Dupree chief legal officer and chief compliance officer.',
  'EV-filing-crwd-0001104659-26-130785': 'CrowdStrike agreed to acquire Zscaler for 1.135 CrowdStrike shares per Zscaler share.',
  'filing-crwd-2026-10-31': 'CrowdStrike reported $1.58B in revenue for the quarter ended Oct 31, up 28.3% year over year.'
}
function link(url: string) {
  assert.match(url, /^https?:\/\//)
  return url
}
function item(row: ChangeItem) {
  const evidence = row.evidenceIds.map(id => evidenceById[id]).find(Boolean)
  const filing = row.filings[0]
  const url = link(evidence?.canonicalUrl ?? filing.sourceUrl)
  const source = evidence?.organization ?? 'SEC ' + filing.form
  return {company:row.supplierId, date:row.date, text:row.text, url, source}
}
const feed = feedEntries.map(row => {
  const id = row.key.startsWith('EV-daily-') ? row.key.slice(9,17) : row.key
  const {company,url,source} = item(row.primary)
  const title = headlines[id]
  assert.ok(title, id)
  if (id.startsWith('filing-')) {
    assert.ok(title.includes(row.fact.line.replace('Revenue ', '')))
    assert.ok(title.includes(row.fact.amount!.text.slice(1)))
  }
  return {id, date:row.date, company, group:row.groupId, title, items:row.items.map(item), url, source}
})
assert.equal(new Set(feed.map(e=>e.id)).size, Object.keys(headlines).length)
const companies = trackerSuppliers.map(s => {
  const {id, revenue, lastRound} = s
  const latest = revenue?.latest
  // The dated announcements for Xage and Cyera supersede the older lastRound records.
  const round = feedEntries.find(row => row.groupId==='funding' && row.primary.supplierId===id && row.fact.line!=='Total funding' && row.fact.amount)
  const funding = round && (!lastRound || round.date > lastRound.date)
    ? {amount:round.fact.amount!.text, date:round.date, url:item(round.primary).url}
    : lastRound ? {amount:lastRound.amount, date:lastRound.date, url:link(evidenceById[lastRound.evidenceIds[0]].canonicalUrl)} : null
  return {
    id, name:shortSupplierName(s.name), full:s.name, kind:s.kind==='segment' ? (id==='splunk' ? 'Segment' : 'Product') : 'Company',
    aliases:aliases.get(id) ?? [], ticker:s.ticker ?? '', domains:displayDomainIds(s), certified:isCertifiedSupplier(id),
    revenue:latest ? {value:latest.value, growth:latest.yoyGrowth, prior:revenue?.prior?.yoyGrowth ?? null,
      period:latest.period, url:link(evidenceById[latest.evidenceIds[0]].canonicalUrl)} : null,
    funding, filings:filingLedger(id).map(f=>({date:f.filedDate, form:f.form, url:link(f.sourceUrl), period:f.periodEnd}))
  }
})
const year = countedUnits(yearChanges()).map(unit => ({date:unit.date, group:unit.groupId, items:unit.items.map(item)}))
  .sort((a,b)=>b.date.localeCompare(a.date))
const groups = eventGroups.map(({id,label}) => ({id, label:id==='results' ? 'Results & guidance' : label}))
const domains = trackerDomains.map(({id,name,scope}) => ({id,name,scope}))
for (const row of [...year,...feed]) {
  assert.ok(groups.some(g=>g.id===row.group))
  for (const detail of row.items) assert.ok(companies.some(c=>c.id===detail.company))
}
for (const company of companies) assert.ok(company.domains.every(id=>domains.some(d=>d.id===id)))
const data = {date:runStatus.lastChecked,groups,feed,companies,domains,year,coverage:sourceFreshness,checks:certifiedClaimCount,passed:receiptComplete}
writeFileSync(join(process.cwd(),'data.json'), JSON.stringify(data, null, 2)+'\n')
console.log(data.date, feed.length, 'recent changes,', companies.length, 'records,', domains.length, 'domains,',year.length, 'annual events.')
