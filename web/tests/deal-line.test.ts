import assert from 'node:assert/strict'
import { test } from 'node:test'
import { eventFact } from '../src/data/tracker/eventFacts'

// IL-021: a press release that says one company "will acquire" another names both and reads as announced.
test('"will acquire" reads as an announced deal with both names and the stated value', () => {
  const fact = eventFact({
    type: 'acquisition',
    text: 'F5 will acquire Zenity for approximately $700 million in purchase consideration subject to customary adjustments on a cash-free debt-free basis, plus additional equity for the retention of employees.',
  })
  assert.equal(fact.line, 'F5 acquiring Zenity')
  assert.equal(fact.status, 'Announced')
  assert.equal(fact.amount?.text, '$700M')
})

test('a headline with a capitalised verb still reads as written', () => {
  const fact = eventFact({ type: 'acquisition', text: 'Presidio Acquires EverSec' })
  assert.equal(fact.line, 'Presidio Acquires EverSec')
  assert.equal(fact.status, null)
})
