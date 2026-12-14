import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { filingText } from '../scripts/sec-verify/debt-excerpt.mjs'

// IL-012: the retained Trend Micro Q3 2026 release and the figures read from it.
const dir = new URL('./fixtures/trend-micro-release/', import.meta.url)
const raw = gunzipSync(readFileSync(new URL('2026-11-12-q3-2026.html.gz', dir)))
const body = readFileSync(new URL('2026-11-12-q3-2026.txt', dir), 'utf8')

test('the retained bytes are the page that was fetched', () => {
  assert.equal(raw.length, 398206)
  assert.equal(createHash('sha256').update(raw).digest('hex'), '94a6ae8c788e452c300bcf293ef20e3fe46e8a1ff1082690a594d61e528cd554')
  assert.ok(filingText(raw.toString('utf8')).includes(body), 'the text fixture is an unedited slice of the page')
})

test('period, currency, revenue and growth as the release states them', () => {
  const flat = body.replace(/\s+/g, ' ')
  assert.match(flat, /reported a 9% year-over-year increase in consolidated net sales for the third quarter ended September 30, 2026\./)
  assert.match(flat, /Consolidated net sales were ¥75\.3 billion\./)
  assert.match(flat, /TOKYO , Nov\. 12, 2026/)
  assert.doesNotMatch(flat, /net sales (?:were|of) US\$/i, 'net sales are stated in yen only')
  assert.match(flat, /ARR is reported at a constant exchange rate of ¥155\.95 per US\$1/)
})

// Owner's go, 2026-12-14: show Q3 in yen with this site's dollar conversion in parentheses.
test('the Q3 record matches the retained release and the retained exchange rates', async () => {
  const { companyReportedQuarters, rateFor, displayValue } = await import('../src/data/tracker/companyReported')
  const q = companyReportedQuarters.find(x => x.supplierId === 'trend-micro' && x.periodEnd === '2026-09-30')!
  assert.equal(q.release.sha256, createHash('sha256').update(raw).digest('hex'))
  assert.equal(q.netSales, 75.3e9)
  assert.equal(q.yoyGrowthPct, 9)
  const fx = rateFor(q)!
  const csv = readFileSync(new URL('./fixtures/fx/fred-dexjpus-2026q3.csv', import.meta.url))
  assert.equal(fx.sha256, createHash('sha256').update(csv).digest('hex'))
  const rows = csv.toString().trim().split('\n').slice(1).map(l => l.split(','))
  assert.equal(rows[0][0], '2026-07-01'); assert.equal(rows.at(-1)![0], '2026-09-30')
  const rates = rows.map(r => Number(r[1])).filter(n => Number.isFinite(n) && n > 0)
  assert.equal(rates.length, 64)
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length
  assert.equal(fx.perUsd, Number(mean.toFixed(3)))
  assert.equal(`¥${mean.toFixed(2)} per $1`, fx.rate)
  assert.equal(displayValue(q), `¥75.3 billion (about $${Math.round(75.3e9 / mean / 1e6)} million at ¥159.25 per $1)`)
})

test('Trend Micro shows Q3 in yen, converted in parentheses, and stays out of dollar sums', async () => {
  const { trackerSuppliers } = await import('../src/data/tracker/suppliers')
  const { parseUsd } = await import('../src/data/tracker/momentum')
  const { revenueGrowthRows } = await import('../src/data/tracker/presentation')
  const { evidenceById } = await import('../src/data/evidence')
  const tm = trackerSuppliers.find(s => s.id === 'trend-micro')!
  assert.equal(tm.revenue!.latest.value, '¥75.3 billion (about $473 million at ¥159.25 per $1)')
  assert.equal(tm.revenue!.latest.yoyGrowth, '+9%')
  assert.equal(tm.revenue!.latest.periodEnd, '2026-09-30')
  assert.match(tm.revenue!.latest.growthBasis!, /^JPY .*not a company figure/)
  assert.equal(tm.revenue!.prior!.periodEnd, '2026-06-30', 'Q2 becomes the prior quarter')
  assert.equal(parseUsd(tm.revenue!.latest.value), null, 'the conversion is never read as a dollar revenue')
  assert.equal(revenueGrowthRows().find(r => r.supplier.id === 'trend-micro')!.currency, 'JPY')
  const { reportedGrowth, shortReported } = await import('../src/data/tracker/momentum')
  assert.equal(shortReported(tm.revenue!.latest.value), '¥75.3B (about $473M)')
  assert.equal(shortReported('$468 million'), null)
  const row = reportedGrowth('endpoint-xdr').find(r => r.supplier.id === 'trend-micro')!
  assert.equal(row.revenue, null, 'kept out of any dollar total')
  assert.equal(row.reportedText, '¥75.3B (about $473M)')
  for (const id of tm.revenue!.latest.evidenceIds) assert.ok(evidenceById[id], id)
})

test('the ARR headline moves to Q3 from the same release', async () => {
  const flat = body.replace(/\s+/g, ' ')
  assert.match(flat, /Company-wide annual recurring revenue \(ARR\) reached US\$1\.76 billion\./)
  const { trackerSuppliers } = await import('../src/data/tracker/suppliers')
  const { evidenceById } = await import('../src/data/evidence')
  const tm = trackerSuppliers.find(s => s.id === 'trend-micro')!
  assert.deepEqual(tm.headlineMetric, { label: 'ARR', value: '$1.76 billion', period: 'Q3 2026, ended 2026-09-30', evidenceIds: ['TR-trend-q3-2026'] })
  assert.match(evidenceById['TR-trend-q3-2026'].excerpt, /ARR\) reached US\$1\.76 billion/)
})
