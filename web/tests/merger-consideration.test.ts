import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { mergerConsiderationQuote, mergerExcerpt, mergerParties, mergerValueQuote } from '../scripts/sec-verify/debt-excerpt.mjs'
import { considerationClause, considerationQuoteProblems, eventTextProblems } from '../scripts/sec-verify/event-text.mjs'
import { considerationDetail, eventFact } from '../src/data/tracker/eventFacts'
import { countedUnits } from '../src/data/tracker/presentation'

// IL-014: a merger agreement 8-K states its consideration in the filing's own words.
const fixture = (id: string) => readFileSync(new URL(`./fixtures/8k-merger/${id}.txt`, import.meta.url), 'utf8')
const oneLine = (s: string) => s.replace(/[“”]/g, (m) => (m === '“' ? '‘' : '’')).replace(/‘\s+/g, '‘').replace(/\s+’/g, '’').replace(/\s+/g, ' ')

/** The published text, built the way filing-events.ts builds it. */
function published(filing: string, date = '2026-11-23'): string {
  const quote = mergerExcerpt(filing)!
  const parties = mergerParties(quote)
  const label = parties ? `a merger agreement for ${parties.acquirer} to acquire ${parties.target}` : 'a merger agreement'
  const body = quote.replace(/…$/, '')
  return `Form 8-K (Item 1.01) reporting ${label}, filed ${date}. The filing describes it as: “${body}”${quote.endsWith('…') ? ' …' : ''}`
    + considerationClause(mergerConsiderationQuote(filing), mergerValueQuote(filing))
}

const CRWD = 'crwd-0001104659-26-130785'
const ZS = 'zscaler-0001193125-26-471211'

test('CrowdStrike and Zscaler: the exchange ratio is quoted verbatim from both filings', () => {
  for (const id of [CRWD, ZS]) {
    const filing = fixture(id)
    const quote = mergerConsiderationQuote(filing)
    assert.equal(quote, 'the right to receive 1.135 fully paid and non-assessable shares of Class A common stock of Parent')
    assert.ok(oneLine(filing).includes(quote!), 'not verbatim')
    assert.equal(mergerValueQuote(filing), null, 'neither filing states an equity or enterprise value')
    const text = published(filing)
    assert.deepEqual(eventTextProblems(text), [])
    const fact = eventFact({ type: 'acquisition', text })
    assert.equal(fact.line, 'CrowdStrike acquiring Zscaler')
    assert.equal(fact.status, 'Announced')
    assert.equal(fact.amount, null, 'no dollar value is inferred from the share ratio')
    assert.equal(fact.detail, 'Stock: 1.135 CrowdStrike shares per Zscaler share')
  }
})

test('the buyer’s and the target’s filings stay one deal in the feed', () => {
  const item = (id: string, supplierId: string) => ({ id: `EV-filing-${supplierId}-${id}`, supplierId, date: '2026-11-23', type: 'acquisition' as const, text: published(fixture(id)), evidenceIds: [], filings: [] })
  const units = countedUnits([item(CRWD, 'crwd'), item(ZS, 'zscaler')])
  assert.equal(units.length, 1)
  assert.equal(units[0].items.length, 2)
  assert.deepEqual(new Set(units[0].items.map((i) => eventFact(i).detail)), new Set(['Stock: 1.135 CrowdStrike shares per Zscaler share']))
})

const filed = (body: string) => `Item 1.01. Entry into a Material Definitive Agreement.\nMerger Agreement\nOn March 2, 2026, Buyer Corp., a Delaware corporation (“ Parent ”), entered into an Agreement and Plan of Merger (the “ Merger Agreement ”) among Parent, Sub, Inc., a Delaware corporation (“ Merger Sub ”), and Target, Inc., a Delaware corporation (the “ Company ”), pursuant to which Merger Sub will merge with and into the Company.\n${body}\nItem 9.01 Financial Statements and Exhibits.`
const each = 'At the Effective Time, each share of common stock of the Company, $0.0001 par value per share, outstanding immediately prior to the Effective Time will be converted into '

test('cash consideration: the price per share, never a deal value', () => {
  const filing = filed(`${each}the right to receive $42.50 in cash, without interest (the “ Merger Consideration ”). The transaction implies an equity value of approximately $5.1 billion.`)
  assert.equal(mergerConsiderationQuote(filing), 'the right to receive $42.50 in cash, without interest')
  assert.equal(mergerValueQuote(filing), 'an equity value of approximately $5.1 billion')
  const text = published(filing, '2026-03-03')
  assert.deepEqual(eventTextProblems(text), [])
  const fact = eventFact({ type: 'acquisition', text })
  assert.equal(fact.line, 'Buyer acquiring Target')
  assert.equal(fact.detail, 'Cash: $42.50 per Target share')
  assert.deepEqual(fact.amount, { value: 5.1e9, text: '$5.1B', label: 'equity value' })
})

test('mixed consideration: cash and shares from one clause', () => {
  const filing = filed(`${each}the right to receive (i) $10.00 in cash, without interest, and (ii) 0.4250 shares of common stock of Parent, $0.001 par value per share (together, the “ Merger Consideration ”).`)
  assert.equal(mergerConsiderationQuote(filing), 'the right to receive (i) $10.00 in cash, without interest, and (ii) 0.4250 shares of common stock of Parent')
  const fact = eventFact({ type: 'acquisition', text: published(filing, '2026-03-03') })
  assert.equal(fact.detail, 'Cash and stock: $10.00 and 0.4250 Buyer shares per Target share')
  assert.equal(fact.amount, null)
})

test('undisclosed or unreadable terms add nothing, and nothing is inferred', () => {
  for (const body of [
    'The Merger Agreement contains customary representations, warranties and covenants.',
    `${each}the right to receive the Merger Consideration described in the Merger Agreement.`,
    'The aggregate consideration is subject to adjustment as described in the Merger Agreement.',
  ]) {
    const filing = filed(body)
    assert.equal(mergerConsiderationQuote(filing), null, body)
    assert.equal(mergerValueQuote(filing), null, body)
    const text = published(filing, '2026-03-03')
    assert.doesNotMatch(text, /It states the/)
    const fact = eventFact({ type: 'acquisition', text })
    assert.equal(fact.detail, undefined)
    assert.equal(fact.amount, null)
  }
})

test('a figure of another kind is not read as an equity value', () => {
  assert.equal(mergerValueQuote(filed('The Company may be required to pay a termination fee of $150 million.')), null)
})

test('the accuracy gate checks the consideration and value quotes', () => {
  assert.deepEqual(considerationQuoteProblems('the right to receive $42.50 in cash'), [])
  assert.ok(considerationQuoteProblems('the right to receive the Merger Consideration').some((p: string) => /no figure/.test(p)))
  assert.ok(considerationQuoteProblems('a termination fee of $150 million', 'value').length)
  const text = published(fixture(CRWD))
  assert.ok(eventTextProblems(text.replace('1.135', 'some')).some((p: string) => /no figure/.test(p)))
})

test('older event text without a consideration clause reads as before (historical replay)', () => {
  const legacy = 'Form 8-K (Item 1.01) reporting a merger agreement for CrowdStrike to acquire Zscaler, filed 2026-11-23. The filing describes it as: “On November 22, 2026, CrowdStrike Holdings, Inc., a Delaware corporation (‘Parent’), entered into an Agreement and Plan of Merger.”'
  assert.deepEqual(eventTextProblems(legacy), [])
  assert.deepEqual(eventFact({ type: 'acquisition', text: legacy }), { line: 'CrowdStrike acquiring Zscaler', status: 'Announced', amount: null })
  assert.equal(considerationDetail('the right to receive the Merger Consideration', null), null)
})
