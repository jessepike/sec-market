// SEC-MARKET-AUTO-002-P0: certified-tier contract and independent verifier.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { edgarRegistry } from '../src/data/edgarRegistry.ts'
import { trackerSuppliers } from '../src/data/tracker/suppliers.ts'
import { selectRevenueFacts } from '../src/data/edgarLogic.ts'
import { verifyRevenuePeriod, verifyNotStale, verifyIdentity, verifySecEvents, verifyPriorAdjacent, verifyHistory, accessionFromUrl, normalizeName } from '../scripts/sec-verify/independent.mjs'

const contract = JSON.parse(readFileSync(new URL('../src/data/tracker/certifiedContract.json', import.meta.url), 'utf8'))

test('certified supplier set is derived from the SEC registry, never hand-set', () => {
  const registry = new Set(edgarRegistry.filter(r => !r.delisted).map(r => r.id))
  const derived = trackerSuppliers.filter(s => s.edgarId && registry.has(s.edgarId)).map(s => s.id).sort()
  assert.deepEqual([...contract.supplierIds].sort(), derived)
  assert.deepEqual(contract.exclusions, {})
  assert.deepEqual(contract.undisclosedAnswers, {})
  // Varonis was delisted on 2026-12-28 (Form 25-NSE): history kept, no longer certified.
  assert.ok(!contract.supplierIds.includes('varonis'))
  assert.ok(trackerSuppliers.some(s => s.id === 'varonis' && s.edgarId === 'varonis'))
})

// Fixture: fiscal year = calendar year. Q1-Q3 filed in 10-Qs, Q4 derived from the 10-K.
const fact = (start, end, val, form, filed, accn) => ({ start, end, val, form, filed, accn })
const facts = (rows, concept = 'Revenues') => ({ facts: { 'us-gaap': { [concept]: { units: { USD: rows } } } } })
const rows = [
  fact('2025-01-01', '2025-03-31', 100, '10-Q', '2025-05-01', 'a1'),
  fact('2025-04-01', '2025-06-30', 110, '10-Q', '2025-08-01', 'a2'),
  fact('2025-07-01', '2025-09-30', 120, '10-Q', '2025-11-01', 'a3'),
  fact('2025-01-01', '2025-12-31', 460, '10-K', '2026-02-20', 'a4'),
  fact('2026-01-01', '2026-03-31', 125, '10-Q', '2026-05-01', 'a5'),
]
const latest = { value: '$125', priorYearValue: '$100', yoyGrowth: '+25.0%', period: 'Quarter ended 2026-03-31', periodEnd: '2026-03-31', releaseDate: '2026-05-01' }
const subs = (forms = [], extra = {}) => ({ cik: '1', name: 'Example Security, Inc.', tickers: ['EXS'], ...extra,
  filings: { recent: { form: forms.map(f => f.form), filingDate: forms.map(f => f.date), reportDate: forms.map(f => f.report ?? f.date), accessionNumber: forms.map(f => f.accn), items: forms.map(f => f.items ?? ''), primaryDocument: forms.map(() => 'x.htm') } } })

test('a displayed quarter that matches SEC passes, including a derived Q4', () => {
  assert.equal(verifyRevenuePeriod(facts(rows), ['Revenues'], latest, { requireReleaseDate: true }).ok, true)
  const q4 = { value: '$130', period: 'Quarter ended 2025-12-31 (derived from annual less preceding quarters)', periodEnd: '2025-12-31', yoyGrowth: '' }
  assert.equal(verifyRevenuePeriod(facts(rows), ['Revenues'], q4, { requireReleaseDate: false }).ok, true)
})

test('a changed value, wrong growth, wrong period text or wrong release date fails', () => {
  for (const bad of [{ value: '$126' }, { yoyGrowth: '+26.0%' }, { period: 'Quarter ended 2026-03-31 (derived)' }, { releaseDate: '2026-04-30' }]) {
    assert.equal(verifyRevenuePeriod(facts(rows), ['Revenues'], { ...latest, ...bad }, { requireReleaseDate: true }).ok, false, JSON.stringify(bad))
  }
})

test('a newer quarter under another concept or a newer 10-Q filing makes the latest quarter stale', () => {
  const both = { facts: { 'us-gaap': { ...facts(rows).facts['us-gaap'], RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [fact('2026-04-01', '2026-06-30', 140, '10-Q', '2026-08-01', 'b1')] } } } } }
  assert.equal(verifyNotStale(both, subs(), ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax'], latest).ok, false)
  assert.equal(verifyNotStale(facts(rows), subs([{ form: '10-Q', date: '2026-08-01', accn: 'z' }]), ['Revenues'], latest).ok, false)
  assert.equal(verifyNotStale(facts(rows), subs([{ form: '10-Q', date: '2026-05-01', accn: 'a5' }]), ['Revenues'], latest).ok, true)
})

test('the producer now picks the concept with the newest period, not the first listed', () => {
  const both = { facts: { 'us-gaap': { Revenues: { units: { USD: rows } }, RevenueFromContractWithCustomerExcludingAssessedTax: { units: { USD: [fact('2026-04-01', '2026-06-30', 140, '10-Q', '2026-08-01', 'b1')] } } } } }
  assert.equal(selectRevenueFacts(both, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax']).concept, 'RevenueFromContractWithCustomerExcludingAssessedTax')
})

test('identity passes on name and ticker match and fails on mismatch or a delisting form', () => {
  const now = Date.parse('2026-10-15T00:00:00Z')
  assert.equal(normalizeName('CrowdStrike Holdings, Inc.'), normalizeName('CrowdStrike'))
  assert.equal(verifyIdentity(subs(), { name: 'Example Security', ticker: 'EXS', kind: 'public' }, now).ok, true)
  assert.equal(verifyIdentity(subs(), { name: 'Other Co', ticker: 'EXS', kind: 'public' }, now).ok, false)
  assert.equal(verifyIdentity(subs(), { name: 'Example Security', ticker: 'XXX', kind: 'public' }, now).ok, false)
  assert.equal(verifyIdentity(subs([{ form: '25-NSE', date: '2026-09-01', accn: 'd' }]), { name: 'Example Security', ticker: 'EXS', kind: 'public' }, now).ok, false)
})

test('the prior quarter must be the one immediately before latest, and every table row must match SEC', () => {
  assert.equal(verifyPriorAdjacent(facts(rows), ['Revenues'], '2026-03-31', '2025-12-31').ok, true)
  assert.equal(verifyPriorAdjacent(facts(rows), ['Revenues'], '2026-03-31', '2025-09-30').ok, false, 'stale prior quarter')
  const table = [{ periodEnd: '2026-03-31', value: 125, filedDate: '2026-05-01', accessionNumber: 'a5', derived: false }, { periodEnd: '2025-12-31', value: 130, filedDate: '2026-02-20', accessionNumber: 'a4', derived: true }]
  assert.equal(verifyHistory(facts(rows), ['Revenues'], table).ok, true)
  assert.equal(verifyHistory(facts(rows), ['Revenues'], [{ ...table[0], value: 126 }]).ok, false)
  assert.equal(verifyHistory(facts(rows), ['Revenues'], [{ ...table[1], derived: false }]).ok, false)
})

test('SEC events are anchored to filings and every tracked item is represented by type', () => {
  const W = ['2025-10-15', '2026-10-15', '2026-10-15']
  const index = subs([{ form: '8-K', date: '2026-06-03', report: '2026-06-01', accn: '0000000001-26-000001', items: '5.02,9.01' },
    { form: '8-K', date: '2026-07-01', accn: '0000000001-26-000002', items: '2.02' }])
  const ev = { id: 'EV-1', date: '2026-06-01', type: 'exec-change', accessions: ['0000000001-26-000001'], evidenceDates: ['2026-06-03'] }
  assert.equal(verifySecEvents(index, [ev], [ev], ...W).ok, true, 'event on report date')
  assert.equal(verifySecEvents(index, [], [], ...W).ok, false, 'missing 5.02 event')
  assert.equal(verifySecEvents(index, [{ ...ev, date: '2026-04-01' }], [{ ...ev, date: '2026-04-01' }], ...W).ok, false, 'event far before its 8-K')
  assert.equal(verifySecEvents(index, [{ ...ev, date: '2026-06-04' }], [{ ...ev, date: '2026-06-04' }], ...W).ok, false, 'event after its filing')
  assert.equal(verifySecEvents(index, [{ ...ev, evidenceDates: ['2026-06-01'] }], [ev], ...W).ok, false, 'evidence date not the filing date')
  assert.equal(verifySecEvents(index, [{ ...ev, accessions: ['9999999999-26-000009'] }], [ev], ...W).ok, false, 'unknown accession')
  const sameDayOtherType = { date: '2026-06-03', type: 'acquisition', accessions: [] }
  assert.equal(verifySecEvents(index, [], [sameDayOtherType], ...W).ok, false, 'same-day event of another type does not cover Item 5.02')
  const earnings = { date: '2026-06-01', type: 'results', accessions: ['0000000001-26-000001'] }
  assert.equal(verifySecEvents(index, [], [earnings], ...W).ok, false, 'event citing the 8-K with another type does not cover Item 5.02')
  const tenQ = subs([{ form: '10-Q', date: '2026-08-10', report: '2026-06-30', accn: '0000000001-26-000004' }])
  const inPeriod = { id: 'EV-2', date: '2026-05-15', type: 'acquisition', accessions: ['0000000001-26-000004'], evidenceDates: ['2026-08-10'] }
  assert.equal(verifySecEvents(tenQ, [inPeriod], [inPeriod], ...W).ok, true, 'event inside the 10-Q period')
  assert.equal(verifySecEvents(tenQ, [{ ...inPeriod, date: '2026-03-20' }], [], ...W).ok, false, 'event before the 10-Q period')
  const late = subs([{ form: '8-K', date: '2026-10-15', accn: '0000000001-26-000003', items: '5.02' }])
  assert.equal(verifySecEvents(late, [], [], '2025-10-14', '2026-10-14', '2026-10-15').ok, false, 'filing after window end')
  assert.equal(accessionFromUrl('https://www.sec.gov/Archives/edgar/data/1660280/000166028026000046/tenb-20261013.htm'), '0001660280-26-000046')
})

test('a late-filing notice in the window needs a late-filing event', async () => {
  const { verifySecEvents: verify } = await import('../scripts/sec-verify/independent.mjs')
  const index = subs([{ form: 'NT 10-Q', date: '2026-08-15', accn: '0000000001-26-000010' }])
  assert.equal(verify(index, [], [], '2025-10-15', '2026-10-15', '2026-10-15').ok, false)
  assert.equal(verify(index, [], [{ date: '2026-08-15', type: 'late-filing', accessions: [] }], '2025-10-15', '2026-10-15', '2026-10-15').ok, true)
})

test('debt events quote the opening of the filing’s own description, following incorporation by reference', async () => {
  const { debtExcerpt } = await import('../scripts/sec-verify/debt-excerpt.mjs')
  const html = `<p>Item 1.01 Entry into a Material Definitive Agreement</p><p>Credit Agreement</p>
    <p>On October 13, 2026, Example Security, Inc. (the &#8220;Company&#8221;) entered into a $400 million senior secured revolving credit facility with a group of lenders to fund general corporate purposes.</p>
    <p>Item 2.03 Creation of a Direct Financial Obligation</p><p>The information set forth in Item 1.01 of this Current Report is incorporated herein by reference.</p>
    <p>Item 9.01 Financial Statements and Exhibits</p>`
  const quote = debtExcerpt(html)
  assert.match(quote, /\$400 million senior secured revolving credit facility/)
  assert.doesNotMatch(quote, /Item 9\.01|incorporated herein/)
  assert.equal(debtExcerpt('<p>Item 2.03 Creation</p><p>short</p>'), null)
})

test('debt quotes skip wrapped item titles and do not follow references to other items', async () => {
  const { debtExcerpt } = await import('../scripts/sec-verify/debt-excerpt.mjs')
  const wrapped = `<p>Item 2.03 Creation of a Direct Financial Obligation</p>
    <p>or an Obligation under an Off-Balance Sheet Arrangement of a Registrant.</p>
    <p>On October 13, 2026, the Company issued $500 million aggregate principal amount of convertible senior notes due 2031.</p>`
  const quote = debtExcerpt(wrapped)
  assert.match(quote, /^On October 13, 2026/)
  const other = `<p>Item 8.01 Other Events</p><p>The Company issued a press release announcing a product launch and new partnerships today.</p>
    <p>Item 2.03 Creation of a Direct Financial Obligation</p><p>The information set forth in Item 8.01 of this Current Report is incorporated herein by reference.</p>`
  assert.equal(debtExcerpt(other), null)
})

test('debt quotes join hard-wrapped lines and follow a wrapped Item 1.01 reference', async () => {
  const { debtExcerpt } = await import('../scripts/sec-verify/debt-excerpt.mjs')
  const html = `<p>Item 1.01 Entry into a Material Definitive Agreement.</p><p>Indenture and Notes</p>
    <p>On October 16, 2026, Example, Inc.<br>(the &#8220;Company&#8221;) completed its offering of $500,000,000 aggregate<br>principal amount of convertible senior notes due 2031.</p>
    <p>Item 2.03 Creation of a Direct Financial Obligation or an</p><p>Obligation under an Off-Balance Sheet Arrangement of a Registrant.</p>
    <p>The information set forth in Item 1.01 of this</p><p>Current Report on Form 8-K is incorporated herein by reference.</p>
    <p>Item 9.01 Financial Statements and Exhibits.</p>`
  const quote = debtExcerpt(html)
  assert.match(quote, /^On October 16, 2026, Example, Inc\. \(the ‘Company’\) completed its offering of \$500,000,000/)
  assert.doesNotMatch(quote, /incorporated|Indenture and Notes/)
})

test('an Item 1.01 merger agreement becomes a quoted acquisition; other 1.01 agreements do not', async () => {
  const { mergerExcerpt, mergerParties } = await import('../scripts/sec-verify/debt-excerpt.mjs')
  const { eventTextProblems } = await import('../scripts/sec-verify/event-text.mjs')
  // Shape of CrowdStrike's 2026-11-23 8-K (accession 0001104659-26-130785): the item heading is a table row.
  const html = `<table><tr><td>Item 1.01.</td><td>Entry into a Material Definitive Agreement.</td></tr></table><p>Merger Agreement</p>
    <p>On November 22, 2026, CrowdStrike Holdings, Inc.,<br>a Delaware corporation (&#8220;Parent&#8221;), entered into an Agreement and Plan of Merger (the &#8220;Merger Agreement&#8221;) with Neon Speedway, Inc., a Delaware corporation and a wholly owned direct Subsidiary of Parent (&#8220;Merger Sub&#8221;), and Zscaler, Inc., a Delaware corporation (the &#8220;Company&#8221;), pursuant to which Merger Sub will merge with and into the Company, with the Company surviving as a wholly owned subsidiary of Parent.</p>
    <p>Item 7.01 Regulation FD Disclosure</p><p>On November 23, 2026, Parent and the Company issued a joint press release.</p>`
  const quote = mergerExcerpt(html)
  assert.match(quote, /^On November 22, 2026, CrowdStrike Holdings, Inc\., a Delaware corporation \(‘Parent’\), entered into an Agreement and Plan of Merger/)
  assert.doesNotMatch(quote, /Item 7\.01|joint press release/)
  assert.deepEqual(mergerParties(quote), { acquirer: 'CrowdStrike', target: 'Zscaler' })
  const body = quote.replace(/…$/, '')
  const text = `Form 8-K (Item 1.01) reporting a merger agreement for CrowdStrike to acquire Zscaler, filed 2026-11-23. The filing describes it as: “${body}”${quote.endsWith('…') ? ' …' : ''}`
  assert.deepEqual(eventTextProblems(text), [])
  // Zscaler's own 8-K (0001193125-26-471211) defines the target first and pads the defined terms.
  const padded = mergerExcerpt(`<p>Item 1.01 Entry into a Material Definitive Agreement.</p><p>On November 22, 2026, Zscaler, Inc., a Delaware corporation (the &#8220; Company &#8221;), entered into an Agreement and Plan of Merger (the &#8220; Merger Agreement &#8221;) among CrowdStrike Holdings, Inc., a Delaware corporation (&#8220; Parent &#8221;), Neon Speedway, Inc., a Delaware corporation and a wholly owned direct Subsidiary of Parent (&#8220; Merger Sub &#8221;), and the Company.</p>`)
  assert.match(padded, /\(the ‘Company’\)/)
  assert.deepEqual(mergerParties(padded), { acquirer: 'CrowdStrike', target: 'Zscaler' })
  const credit = `<p>Item 1.01 Entry into a Material Definitive Agreement</p><p>On October 13, 2026, Example Security, Inc. (the &#8220;Company&#8221;) entered into a $400 million senior secured revolving credit facility with a group of lenders.</p>`
  assert.equal(mergerExcerpt(credit), null)
})

test('every published filed-event text passes the accuracy gate', async () => {
  const { eventTextProblems } = await import('../scripts/sec-verify/event-text.mjs')
  const { readFileSync } = await import('node:fs')
  const events = JSON.parse(readFileSync(new URL('../src/data/generated/filingEvents.json', import.meta.url), 'utf8'))
  const bad = events.map(e => [e.id, eventTextProblems(e.text)]).filter(([, p]) => p.length)
  assert.deepEqual(bad, [])
})

test('the accuracy gate rejects the boilerplate quote that once went live', async () => {
  const { eventTextProblems, quoteProblems } = await import('../scripts/sec-verify/event-text.mjs')
  const shipped = 'Form 8-K (Item 2.03) reporting the creation of a direct financial obligation, filed 2026-10-16. The filing describes it as: “Current Report on Form 8-K is incorporated herein by reference.”'
  assert.ok(eventTextProblems(shipped).some(p => /boilerplate/.test(p)))
  assert.deepEqual(quoteProblems('On October 16, 2026, SentinelOne, Inc. (the ‘Company’) completed its previously announced private offering of $1,250,000,000 of notes.'), [])
  assert.deepEqual(eventTextProblems('Form 8-K (Item 5.02) reporting a change in directors or certain officers, filed 2026-10-15.'), [])
})

test('the accuracy gate accepts ordinary prose about obligations and quotes that open with an amount', async () => {
  const { quoteProblems } = await import('../scripts/sec-verify/event-text.mjs')
  assert.deepEqual(quoteProblems('$500,000,000 aggregate principal amount of notes was issued on October 1, 2026, creating a direct financial obligation of the Company.'), [])
})
