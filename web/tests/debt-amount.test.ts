import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { debtAmountQuotes, debtExcerpt } from '../scripts/sec-verify/debt-excerpt.mjs'
import { amountClause, amountQuoteProblems, eventTextProblems } from '../scripts/sec-verify/event-text.mjs'
import { eventFact } from '../src/data/tracker/eventFacts'

// IL-007: the opening of an 8-K Item 2.03 description often stops before the amount.
const fixture = (id: string) => readFileSync(new URL(`./fixtures/8k-debt/${id}.txt`, import.meta.url), 'utf8')
const oneLine = (s: string) => s.replace(/[“”]/g, (m) => (m === '“' ? '‘' : '’')).replace(/\s+/g, ' ')

/** The published text, built the way filing-events.ts builds it. */
function published(filing: string): string {
  const quote = debtExcerpt(filing)!
  const amounts = debtAmountQuotes(filing)
  return 'Form 8-K (Item 2.03) reporting the creation of a direct financial obligation, filed 2026-11-12. The filing describes it as: '
    + `“${quote.replace(/…$/, '')}”${quote.endsWith('…') ? ' …' : ''}${amounts.length ? amountClause(amounts) : ''}`
}

function check(id: string) {
  const filing = fixture(id)
  for (const q of debtAmountQuotes(filing)) assert.ok(oneLine(filing).includes(q), `not verbatim: ${q}`)
  const text = published(filing)
  assert.deepEqual(eventTextProblems(text), [])
  return eventFact({ type: 'debt', text })
}

test('Akamai convertible notes: both series are quoted and added up', () => {
  const fact = check('akamai-0001193125-26-458699')
  assert.equal(fact.line, 'Convertible notes')
  assert.deepEqual(fact.amount, { value: 2.5e9, text: '$2.5B', label: 'principal' })
  assert.deepEqual(debtAmountQuotes(fixture('akamai-0001193125-26-458699')), [
    'The aggregate principal amount of the 2028 Notes sold in the offering was $1.25 billion',
    'the aggregate principal amount of the 2031 Notes sold in the offering was $1.25 billion',
  ])
})

test('SentinelOne credit agreement: the facility size is read, not the letter of credit sublimit or thresholds', () => {
  const fact = check('s1-0001104659-26-126231')
  assert.equal(fact.line, 'Revolving credit line')
  assert.deepEqual(fact.amount, { value: 400e6, text: '$400M', label: 'available' })
})

test('Akamai Amendment No. 4 changes covenants and states no amount, so none is shown', () => {
  // The same 8-K announces a planned $1.1 billion offering under Item 8.01. It is another event.
  assert.match(fixture('akamai-0001193125-26-452631'), /\$1\.1 billion/)
  const fact = check('akamai-0001193125-26-452631')
  assert.equal(fact.amount, null)
  assert.deepEqual(debtAmountQuotes(fixture('akamai-0001193125-26-452631')), [])
})

const filed = (body: string) => `<p>Item 2.03 Creation of a Direct Financial Obligation</p><p>${body}</p><p>Item 9.01 Financial Statements and Exhibits</p>`
const opening = 'On November 12, 2026, Example, Inc. (the &#8220;Company&#8221;) entered into a credit agreement by and among the Company, as borrower, Example Bank, N.A., as administrative agent (in such capacity, the &#8220;Agent&#8221;), and the lenders from time to time party thereto, the terms of which are described below and which replaces no earlier agreement of the Company or of any of its domestic or foreign subsidiaries that are guarantors. '

test('nothing is added when the opening already states the size', () => {
  assert.deepEqual(debtAmountQuotes(filed('On October 13, 2026, the Company issued $500 million aggregate principal amount of convertible senior notes due 2031. It also has $90 million in commitments.')), [])
})

test('older debt, optional increases, thresholds and fees are not read as the size', () => {
  for (const other of [
    'The Company intends to use the proceeds to repay $1.15 billion aggregate principal amount of notes due 2027.',
    'The Company may request additional commitments of $100 million.',
    'A default applies to indebtedness with a principal amount in excess of $80,000,000.',
    'The Amendment increases the revolving commitments from $200 million to $300 million.',
    'The Company paid the Agent a fee of $2.0 million for a facility of $300 million.',
    'The notes convert at 31.2 shares per $1,000 principal amount.',
  ]) assert.deepEqual(debtAmountQuotes(filed(opening + other)), [], other)
  const good = 'The agreement provides for a revolving credit facility of up to $300 million.'
  assert.deepEqual(debtAmountQuotes(filed(opening + 'The Company may request additional commitments of $100 million. ' + good)), [good])
})

test('the accuracy gate checks the amount quote', () => {
  assert.deepEqual(amountQuoteProblems('a facility of $300 million'), [])
  assert.ok(amountQuoteProblems('a facility of undisclosed size').length)
  const text = published(fixture('s1-0001104659-26-126231'))
  assert.ok(eventTextProblems(text.replace('$400.0 million', 'a sum').replace('$60.0 million', 'a sum')).some((p: string) => /states no amount/.test(p)))
})
