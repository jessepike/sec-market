// Synthetic submissions exercise the production bridge with the registered notice.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'

function collect({ supplierId = 'varonis', cik = 1361113, tickers = ['VRNS'], windowEnd = '2026-12-31',
  form = '25-NSE', date = '2026-12-28', accession = '0001354457-26-001222', document = 'notice.htm' } = {}) {
  const recent = { accessionNumber: [accession, '0001361113-26-000001'], form: [form, '8-K'],
    filingDate: [date, '2026-12-20'], items: ['', '5.02'], primaryDocument: [document, 'report.htm'] }
  const input = { kind: 'sec_submissions', supplierId, windowEnd, documents: [{ cik, tickers, name: 'Fixture', filings: { recent } }] }
  return JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'scripts/pipeline/sec-adapter.mjs'],
    { input: JSON.stringify(input), encoding: 'utf8', stdio: 'pipe' }))
}

test('the registered delisting retains verified filings without a public identity claim', () => {
  for (const tickers of [['VRNS'], []]) {
    const { facts, checks } = collect({ tickers })
    assert.deepEqual(facts.map(f => f.predicate), ['sec_events_snapshot'])
    assert.deepEqual(facts[0].value.map(e => e.form), ['25-NSE', '8-K'])
    assert.equal(checks.length, 2)
    assert.ok(checks.every(check => check.ok))
  }
})

test('historical collection requires the exact notice, correct filer and valid event evidence', () => {
  assert.throws(() => collect({ cik: 1477333 }), /CIK differs/)
  for (const change of [{ form: '25' }, { date: '2026-12-27' }, { accession: '0001354457-26-001223' }, { windowEnd: '2026-12-27' }]) {
    assert.throws(() => collect(change), /SEC delisting notice/)
  }
  assert.throws(() => collect({ document: '../unsafe' }), /Invalid SEC filing path/)
  assert.throws(() => collect({ supplierId: 'cloudflare', cik: 1477333, tickers: ['NET'] }), /no longer an independent public filer/)
})
