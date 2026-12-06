import assert from 'node:assert/strict'
import { test } from 'node:test'
import { domainMomentum, stripAsides } from '../src/data/tracker/momentum'

test('asides leave the round text, nested ones included', () => {
  assert.equal(stripAsides('Series E (expanded round)'), 'Series E')
  assert.equal(stripAsides('$171.3M (total; initial (first close) $140.3M)'), '$171.3M')
  assert.equal(stripAsides('Series B'), 'Series B')
})

test('domain cards show round, amount and date; the full text stays in the tooltip', () => {
  for (const d of domainMomentum()) for (const g of d.otherGroups) for (const o of g.companies) {
    if (!o.supplier.lastRound) { assert.equal(o.detail, null, o.supplier.id); continue }
    assert.ok(!/\(/.test(o.fact.split(' · ')[0]), `${o.supplier.id}: ${o.fact}`)
    if (o.detail) assert.ok(o.detail.length > o.fact.length, o.supplier.id)
  }
})

test('company-stated amounts in the domain cards read in the site unit ("$415M", not "$415 million")', () => {
  for (const d of domainMomentum()) for (const g of d.otherGroups) for (const o of g.companies) {
    assert.ok(!/\$[\d.,]+\s*(million|billion)\b/i.test(o.fact), `${o.supplier.id}: ${o.fact}`)
  }
})
