import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, it } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { parseCompanyRelease, yenBillions } from '../src/data/companyReleaseLogic.ts'
import { companyReleaseRegistry } from '../src/data/companyReleaseRegistry.ts'
import { FED_H10_JPY_URL } from '../src/data/fxRateLogic.ts'
import { buildCompanyRecord, refreshCompanyReleases, resultsLinks, type CompanyReleaseQuarter } from '../scripts/company-release-refresh.ts'

// SEC-080: Trend Micro's results releases, read from the PR Newswire copies the daily collector
// archived (source trend-micro:official:4, fetched 2026-12-11 to 2026-12-14; README.md lists the
// SHA-256 of each page). No network: fetch is replaced with these bytes.
const dir = new URL('./fixtures/prnewswire-trend-micro/', import.meta.url)
const page = (name: string) => gunzipSync(readFileSync(new URL(`${name}.html.gz`, dir)))
const html = (name: string) => page(name).toString('utf8')
const reg = companyReleaseRegistry.find(r => r.id === 'trend-micro')!
const PRN = 'https://www.prnewswire.com/news-releases/'
const URLS: Record<string, string> = {
  'q4-2025': `${PRN}trend-micro-reports-earnings-results-for-q4-2025-and-fy-2025-302691252.html`,
  'q1-2026': `${PRN}trend-micro-reports-earnings-results-for-q1-2026-302772200.html`,
  'q2-2026': `${PRN}trend-micro-reports-earnings-results-for-q2-2026-302850324.html`,
  'q3-2026': `${PRN}trend-micro-reports-q3-2026-results-with-9-net-sales-growth-and-an-18-operating-margin-302938200.html`,
}
const SHA: Record<string, string> = {
  index: '48c6bc5248468d601b350beb345aa8aae586fa5fabc8d204be6dbb2fd865ee5c',
  'q4-2025': '7dc5fed082a069328a9a5a39775bed00fd6daa021a7cd36934413cac20354105',
  'q1-2026': 'db0f1933cb89fd87b7f1bc3e106261b8ed0c768f707bd7348a1bdd7ca91b060a',
  'q2-2026': '73a33128481ac3782f2a57b87759dfffd62d7f588d9ad6b57b0ca3fbc747ba8a',
  'q3-2026': '2504c2862c63f35cc16ca26f41d36fd18757dea9b091a3e0552ccd1078f86276',
}

describe('PR Newswire results release parser', () => {
  it('the fixtures are the archived bytes', () => {
    for (const [name, sha] of Object.entries(SHA)) assert.equal(createHash('sha256').update(page(name)).digest('hex'), sha, name)
  })

  const expected: Record<string, [string, string, string, number, number, number | null, string | null]> = {
    'q4-2025': ['2025-12-31', 'Q4 2025', '2026-02-18', 73_230e6, 5, 474e6, null],
    'q1-2026': ['2026-03-31', 'Q1 2026', '2026-05-14', 73_856e6, 9, 470e6, '>$1.7 billion'],
    'q2-2026': ['2026-06-30', 'Q2 2026', '2026-08-13', 74_739e6, 13, 468e6, '>$1.7 billion'],
    'q3-2026': ['2026-09-30', 'Q3 2026', '2026-11-12', 75_300e6, 9, null, '$1.76 billion'],
  }
  for (const [name, [periodEnd, period, releaseDate, netSales, growth, usd, arr]] of Object.entries(expected)) {
    it(`reads ${period}`, () => {
      const r = parseCompanyRelease(html(name))
      assert.deepEqual([r.periodEnd, r.period, r.releaseDate, r.netSales, r.yoyGrowthPct, r.companyUsd?.usd ?? null, r.arr],
        [periodEnd, period, releaseDate, netSales, growth, usd, arr])
    })
  }

  it('agrees with the figures already on the site for Q2 and Q3', () => {
    const q2 = parseCompanyRelease(html('q2-2026'))
    assert.deepEqual(q2.companyUsd, { usd: 468e6, yenPerUsd: 159.47 })
    assert.equal(yenBillions(parseCompanyRelease(html('q3-2026')).netSales), '¥75.3 billion')
  })

  it('refuses a page with no article body, such as the index', () => {
    assert.throws(() => parseCompanyRelease(html('index')), /No PR Newswire article body/)
  })

  it('refuses a release that states two different net sales figures', () => {
    const doubled = html('q3-2026').replaceAll('Operating income was', 'Consolidated net sales were ¥80.1 billion. Operating income was')
    assert.throws(() => parseCompanyRelease(doubled), /Consolidated net sales: stated with different values/)
  })

  it('refuses a release with no growth sentence', () => {
    assert.throws(() => parseCompanyRelease(html('q3-2026').replaceAll('year-over-year increase in consolidated net sales', 'rise')), /Net sales growth: not stated/)
  })

  it('reads a decrease as negative growth', () => {
    assert.equal(parseCompanyRelease(html('q3-2026').replaceAll('9% year-over-year increase', '9% year-over-year decrease')).yoyGrowthPct, -9)
  })

  it('refuses a company dollar figure that does not match its own rate', () => {
    assert.throws(() => parseCompanyRelease(html('q2-2026').replaceAll('US $468&nbsp;million', 'US $568&nbsp;million')), /does not match/)
  })

  it('finds the results releases on the issuer index page', () => {
    const links = resultsLinks(html('index'), reg)
    for (const url of Object.values(URLS)) assert.ok(links.includes(url), url)
    assert.ok(links.every(l => /trend-micro-reports-.*results/.test(l)))
  })
})

const quarter = (name: string): CompanyReleaseQuarter => {
  const { quotes, ...p } = parseCompanyRelease(html(name))
  return { ...p, excerpt: quotes.join(' ... '), sourceUrl: URLS[name], sha256: SHA[name], checkedAt: '2026-12-14T01:54:29Z' }
}

describe('PR Newswire release record', () => {
  it('orders the quarters, latest first', () => {
    const r = buildCompanyRecord(reg, [quarter('q1-2026')], [quarter('q3-2026'), quarter('q2-2026')])
    assert.deepEqual(r.quarters.map(q => q.periodEnd), ['2026-09-30', '2026-06-30', '2026-03-31'])
    assert.equal(r.latest?.periodEnd, '2026-09-30')
  })

  it('refuses two releases that disagree on one quarter', () => {
    assert.throws(() => buildCompanyRecord(reg, [quarter('q3-2026')], [{ ...quarter('q3-2026'), netSales: 80e9, sourceUrl: 'x' }]), /Conflicting/)
  })

  it('refuses stated growth that a year-earlier quarter contradicts', () => {
    const yearAgo = { ...quarter('q3-2026'), periodEnd: '2025-09-30', netSales: 60e9, releaseDate: '2025-11-13', sourceUrl: 'y' }
    assert.throws(() => buildCompanyRecord(reg, [yearAgo], [quarter('q3-2026')]), /does not match/)
  })
})

describe('PR Newswire refresh', () => {
  const realFetch = globalThis.fetch
  const stub = (missing = new Set<string>()) => {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input instanceof Request ? input.url : input)
      if (missing.has(url)) throw new Error('Unarchived SEC request held by release gate')
      if (url === reg.indexUrl) return new Response(page('index'))
      if (url === FED_H10_JPY_URL) return new Response(gunzipSync(readFileSync(new URL('./fixtures/fx/fed-h10-ja-2026-12-07.htm.gz', import.meta.url))))
      const name = Object.entries(URLS).find(([, u]) => u === url)?.[0]
      if (name) return new Response(page(name))
      throw new Error('Unarchived SEC request held by release gate')
    }) as typeof fetch
  }
  const now = new Date('2026-12-14T02:15:05Z')

  it('builds Trend Micro through the quarter ended 2026-09-30 from archived pages only', async () => {
    stub()
    try {
      const out = join(mkdtempSync(join(tmpdir(), 'prn-')), 'out.json')
      const result = await refreshCompanyReleases(now, out)
      const tm = result.suppliers.find(s => s.id === 'trend-micro')!
      assert.equal(result.failures.length, 0)
      assert.deepEqual(tm.quarters.map(q => q.periodEnd), ['2026-09-30', '2026-06-30', '2026-03-31', '2025-12-31'])
      assert.equal(tm.latest?.sha256, SHA['q3-2026'])
      assert.ok(result.checks.some(c => c.status === 'unavailable'), 'an unarchived link is skipped, not a failure')
    } finally { globalThis.fetch = realFetch }
  })

  it('keeps the last good record when the index is unavailable', async () => {
    stub(new Set([reg.indexUrl]))
    try {
      const out = join(mkdtempSync(join(tmpdir(), 'prn-')), 'out.json')
      writeFileSync(out, JSON.stringify({ generatedAt: '', failures: [], checks: [], suppliers: [buildCompanyRecord(reg, [quarter('q2-2026')], [])] }))
      const result = await refreshCompanyReleases(now, out)
      assert.equal(result.failures.length, 1)
      assert.equal(result.suppliers[0].latest?.periodEnd, '2026-06-30')
    } finally { globalThis.fetch = realFetch }
  })

  it('keeps the last good record when a new release contradicts it', async () => {
    stub()
    try {
      const out = join(mkdtempSync(join(tmpdir(), 'prn-')), 'out.json')
      const wrong = { ...quarter('q2-2026'), netSales: 1e9, sourceUrl: 'https://example.invalid/old' }
      writeFileSync(out, JSON.stringify({ generatedAt: '', failures: [], checks: [], suppliers: [buildCompanyRecord(reg, [wrong], [])] }))
      const result = await refreshCompanyReleases(now, out)
      assert.match(result.failures[0].reason, /Conflicting/)
      assert.equal(result.suppliers[0].latest?.netSales, 1e9)
    } finally { globalThis.fetch = realFetch }
  })
})

describe('release gate replay of archived release pages', () => {
  const shim = fileURLToPath(new URL('../scripts/pipeline/sec-cache-fetch.mjs', import.meta.url))
  const tmp = mkdtempSync(join(tmpdir(), 'prn-gate-'))
  const write = (name: string) => { const p = join(tmp, name); writeFileSync(p, page(name)); return p }
  const manifest = (pages: object) => { const p = join(tmp, `m-${Math.random()}.json`); writeFileSync(p, JSON.stringify({ overdueHours: 30, sources: {}, releasePages: pages, replayAt: '2026-12-14T02:15:05Z' })); return p }
  const run = (m: string, url: string) => execFileSync(process.execPath, ['--import', shim, '-e',
    `fetch(${JSON.stringify(url)}).then(r => r.text()).then(t => console.log(t.length), e => console.log('HELD ' + e.message))`],
    { env: { ...process.env, SMP_SEC_CACHE_MANIFEST: m, NODE_OPTIONS: '' } }).toString().trim()
  const entry = (name: string, checkedAt: string, document: boolean, sha = SHA[name]) => ({ path: write(name), sha256: sha, checkedAt, contentType: 'text/html', document })

  it('serves an archived article by its hash, however old', () => {
    const m = manifest({ [URLS['q3-2026']]: entry('q3-2026', '2026-12-11T03:14:59Z', true) })
    assert.equal(run(m, URLS['q3-2026']), String(page('q3-2026').toString('utf8').length))
  })

  it('holds a stale index page, a changed article and anything unarchived', () => {
    const m = manifest({ [reg.indexUrl]: entry('index', '2026-12-11T03:14:59Z', false), [URLS['q2-2026']]: entry('q2-2026', '2026-12-14T01:00:00Z', true, '0'.repeat(64)) })
    assert.match(run(m, reg.indexUrl), /^HELD .*stale/)
    assert.match(run(m, URLS['q2-2026']), /^HELD .*hash mismatch/)
    assert.match(run(m, URLS['q1-2026']), /^HELD Unarchived/)
    assert.match(run(m, 'https://newsroom.trendmicro.com/'), /^HELD Unarchived/)
  })
})
