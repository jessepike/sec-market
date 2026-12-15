import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { FED_H10_JPY_SOURCE_ID, FED_H10_JPY_URL, parseH10Table, quarterAverage } from '../src/data/fxRateLogic.ts'
import { h10Rate, refreshCompanyReleases } from '../scripts/company-release-refresh.ts'
import { companyReportedQuarters, fxRates, rateFor } from '../src/data/tracker/companyReported.ts'
import market from '../../contracts/market.json' with { type: 'json' }

// D-168: the Federal Reserve's H.10 historical table for the yen, as fetched on 2026-12-14 with the
// collector's request headers (release of 2026-12-07). SHA-256 of the page:
const SHA = 'a5d32d4f81d30fb5d6b735acb1052570985feb53c7b3ce02d42b831412924cca'
const bytes = gunzipSync(readFileSync(new URL('./fixtures/fx/fed-h10-ja-2026-12-07.htm.gz', import.meta.url)))
const html = bytes.toString('utf8')
const rows = parseH10Table(html)

describe('Federal Reserve H.10 yen table', () => {
  it('the fixture is the fetched page', () => {
    assert.equal(createHash('sha256').update(bytes).digest('hex'), SHA)
  })

  it('reads every daily row, oldest first', () => {
    assert.equal(rows.length, 7025)
    assert.deepEqual(rows[0], { date: '2000-01-03', value: 101.7 })
    assert.deepEqual(rows.at(-1), { date: '2026-12-04', value: 160.55 })
    assert.equal(rows.find(r => r.date === '2026-07-03')?.value, null, 'a holiday has no rate')
  })

  it('averages Q3 2026 to the hand-entered FRED rate already on the site', () => {
    const q3 = quarterAverage(rows, '2026-09-30')
    assert.deepEqual([q3.perUsd, q3.days, q3.missing], [159.247, 64, 2])
    assert.equal(fxRates.find(r => r.id === 'TR-fx-jpy-usd-2026q3')?.perUsd, q3.perUsd)
  })

  it('averages the earlier quarters', () => {
    assert.deepEqual(['2025-12-31', '2026-03-31', '2026-06-30'].map(e => quarterAverage(rows, e).perUsd), [154.072, 156.901, 159.362])
  })

  it('never averages a quarter the table has not yet run past', () => {
    assert.throws(() => quarterAverage(rows, '2026-12-31'), /does not yet run past/)
    assert.throws(() => quarterAverage(rows, '2026-11-30'), /Not a calendar quarter end/)
  })

  it('refuses another page, and a row it cannot read', () => {
    assert.throws(() => parseH10Table(html.replaceAll('Historical Rates for the Japanese Yen', 'Historical Rates for the Euro')), /Not the H.10 Japanese yen table/)
    assert.throws(() => parseH10Table(html.replace('160.5500', '160,55')), /Unreadable H.10 rate/)
    assert.throws(() => parseH10Table(html.replace('4-DEC-26', '4-DEX-26')), /Unreadable H.10 date/)
  })

  it('writes a cited rate record in the shape of the hand-entered ones', () => {
    const rate = h10Rate(rows, '2026-09-30', SHA, '2026-12-14T02:15:05Z')
    assert.equal(rate.id, 'TR-h10-jpy-usd-2026-09-30')
    assert.equal(rate.rate, '¥159.25 per $1')
    assert.equal(rate.url, FED_H10_JPY_URL)
    assert.equal(rate.excerpt, '64 daily rates from 2026-07-01 (162.41) to 2026-09-30 (157.25); 2 days have no rate. Average 159.247 yen per US dollar.')
  })

  it('is a registered citation source of Trend Micro, collected daily', t => {
    const source = market.sources.find(s => s.id === FED_H10_JPY_SOURCE_ID)
    // A gate rehearsal swaps in the archived contract, which predates this source until main
    // collects with it (Dec 14: the rehearsal of 0f4ab6a went red here, so preview could not
    // reach main to collect it). The release gate never sets the flag and keeps this check.
    if (!source && process.env.SMP_REHEARSAL_CONTRACT_SUBSTITUTED === '1') return t.skip('archived contract predates D-168')
    assert.ok(source, `${FED_H10_JPY_SOURCE_ID} is not in the contract`)
    assert.equal(source.url, FED_H10_JPY_URL)
    assert.deepEqual([source.kind, source.family, source.registration, source.supplierId], ['citation', 'citation_integrity', 'verified', 'trend-micro'])
  })

  it('a hand-entered rate wins over a computed one for the same quarter', () => {
    const q3 = companyReportedQuarters.find(q => q.supplierId === 'trend-micro' && q.periodEnd === '2026-09-30')!
    assert.equal(rateFor(q3)?.id, 'TR-fx-jpy-usd-2026q3')
  })
})

describe('rates in the release refresh', () => {
  const realFetch = globalThis.fetch
  const now = new Date('2026-12-14T02:15:05Z')
  const prn = gunzipSync(readFileSync(new URL('./fixtures/prnewswire-trend-micro/index.html.gz', import.meta.url)))
  const stub = (fed: boolean) => {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input instanceof Request ? input.url : input)
      if (url === FED_H10_JPY_URL && fed) return new Response(bytes)
      if (url === 'https://www.prnewswire.com/news/trend-micro-incorporated/') return new Response(prn)
      throw new Error('Unarchived SEC request held by release gate')
    }) as typeof fetch
  }
  const retained = (rates: object[]) => {
    const out = join(mkdtempSync(join(tmpdir(), 'fx-')), 'out.json')
    const generated = JSON.parse(readFileSync(new URL('../src/data/generated/companyReportedReleases.json', import.meta.url), 'utf8'))
    writeFileSync(out, JSON.stringify({ ...generated, rates }))
    return out
  }

  it('computes a rate for every yen quarter on record', async () => {
    stub(true)
    try {
      const result = await refreshCompanyReleases(now, retained([]))
      assert.deepEqual(result.rates.map(r => [r.periodEnd, r.perUsd]), [['2026-09-30', 159.247], ['2026-06-30', 159.362], ['2026-03-31', 156.901], ['2025-12-31', 154.072]])
      assert.ok(result.rates.every(r => r.sha256 === SHA))
    } finally { globalThis.fetch = realFetch }
  })

  it('keeps the rates it has when the table is unavailable, and never changes a kept rate', async () => {
    stub(false)
    try {
      const kept = { ...h10Rate(rows, '2026-06-30', SHA, '2026-12-08T05:00:00Z'), perUsd: 150 }
      const result = await refreshCompanyReleases(now, retained([kept]))
      assert.ok(result.failures.some(f => f.id === 'fed-h10-jpy'))
      assert.deepEqual(result.rates, [kept])
    } finally { globalThis.fetch = realFetch }
    stub(true)
    try {
      const kept = { ...h10Rate(rows, '2026-06-30', SHA, '2026-12-08T05:00:00Z'), perUsd: 150 }
      const result = await refreshCompanyReleases(now, retained([kept]))
      assert.equal(result.rates.find(r => r.periodEnd === '2026-06-30')?.perUsd, 150)
    } finally { globalThis.fetch = realFetch }
  })
})

describe('release gate replay of the archived rate table', () => {
  const shim = fileURLToPath(new URL('../scripts/pipeline/sec-cache-fetch.mjs', import.meta.url))
  const tmp = mkdtempSync(join(tmpdir(), 'fx-gate-'))
  const path = join(tmp, 'ja.htm'); writeFileSync(path, bytes)
  const run = (entry: object) => {
    const m = join(tmp, `m-${Math.random()}.json`)
    writeFileSync(m, JSON.stringify({ overdueHours: 30, sources: {}, releasePages: { [FED_H10_JPY_URL]: entry }, replayAt: '2026-12-20T02:15:05Z' }))
    return execFileSync(process.execPath, ['--import', shim, '-e',
      `fetch(${JSON.stringify(FED_H10_JPY_URL)}).then(r => r.text()).then(t => console.log(t.length), e => console.log('HELD ' + e.message))`],
      { env: { ...process.env, SMP_SEC_CACHE_MANIFEST: m, NODE_OPTIONS: '' } }).toString().trim()
  }

  it('serves the archived table by its hash, whatever its age', () => {
    assert.equal(run({ path, sha256: SHA, checkedAt: '2026-12-14T02:15:05Z', contentType: 'text/html', document: false, rates: true }), String(html.length))
  })

  it('holds a changed table, and an old one not marked as the rate table', () => {
    assert.match(run({ path, sha256: '0'.repeat(64), checkedAt: '2026-12-20T01:00:00Z', contentType: 'text/html', document: false, rates: true }), /^HELD .*hash mismatch/)
    assert.match(run({ path, sha256: SHA, checkedAt: '2026-12-14T02:15:05Z', contentType: 'text/html', document: false }), /^HELD .*stale/)
  })
})
