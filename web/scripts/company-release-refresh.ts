import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { companyReleaseRegistry, type CompanyReleaseSupplier } from '../src/data/companyReleaseRegistry.ts'
import { parseCompanyRelease, type ParsedCompanyRelease } from '../src/data/companyReleaseLogic.ts'

// Reads quarterly results of public suppliers that are not SEC filers from the PR Newswire copies
// of their releases (SEC-080) and writes web/src/data/generated/companyReportedReleases.json.
// Runs at the end of `npm run refresh:edgar`, so the release gate runs it against the collector's
// archived responses only (gate.py adds the archived release pages to the replay manifest).
// A fetch or parse failure keeps the last good record and never fails the gate. No model.

const OUTPUT_PATH = new URL('../src/data/generated/companyReportedReleases.json', import.meta.url)
const USER_AGENT = 'SecurityMarketPulse research'
const LOOKBACK_DAYS = 400

export interface CompanyReleaseQuarter extends Omit<ParsedCompanyRelease, 'quotes'> {
  excerpt: string
  sourceUrl: string
  sha256: string
  checkedAt: string
}
export interface CompanyReleaseRecord { id: string; supplierId: string; quarters: CompanyReleaseQuarter[]; latest: CompanyReleaseQuarter | null }
interface Output { generatedAt: string; suppliers: CompanyReleaseRecord[]; failures: { id: string; reason: string }[]; checks: { id: string; url: string; status: string; reason?: string }[] }

async function get(url: string) {
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${url}`)
  const bytes = Buffer.from(await response.arrayBuffer())
  return { text: bytes.toString('utf8'), sha256: createHash('sha256').update(bytes).digest('hex'),
    checkedAt: response.headers.get('x-smp-source-checked-at') ?? new Date().toISOString() }
}

/** Results-release links on the issuer's PR Newswire index page, in page order, absolute. */
export function resultsLinks(indexHtml: string, reg: CompanyReleaseSupplier): string[] {
  const paths = [...indexHtml.matchAll(/href="([^"#?]+)"/g)].map(m => m[1].replace(/^https:\/\/www\.prnewswire\.com/, ''))
  return [...new Set(paths.filter(p => reg.resultsPath.test(p)))].map(p => `https://www.prnewswire.com${p}`)
}

const yearBefore = (periodEnd: string) => `${Number(periodEnd.slice(0, 4)) - 1}${periodEnd.slice(4)}`

/**
 * Merge fresh quarters into the retained ones. One quarter must carry one figure; a year-ago
 * quarter, when known, must agree with the stated growth to within rounding. Any difference
 * refuses the whole record, and the caller keeps the last good one.
 */
export function buildCompanyRecord(reg: CompanyReleaseSupplier, retained: CompanyReleaseQuarter[], fresh: CompanyReleaseQuarter[]): CompanyReleaseRecord {
  const byEnd = new Map<string, CompanyReleaseQuarter>()
  for (const q of [...retained, ...fresh]) {
    const old = byEnd.get(q.periodEnd)
    if (old && (old.netSales !== q.netSales || old.yoyGrowthPct !== q.yoyGrowthPct)) throw new Error(`Conflicting figures for ${q.periodEnd}`)
    if (!old || q.releaseDate > old.releaseDate) byEnd.set(q.periodEnd, q)
  }
  const quarters = [...byEnd.values()].sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))
  for (const q of quarters) {
    const ago = byEnd.get(yearBefore(q.periodEnd))
    if (ago && Math.abs((q.netSales / ago.netSales - 1) * 100 - q.yoyGrowthPct) > 3) throw new Error(`Stated growth for ${q.periodEnd} does not match ${ago.periodEnd}`)
  }
  return { id: reg.id, supplierId: reg.supplierId, quarters, latest: quarters[0] ?? null }
}

export async function refreshCompanyReleases(now = new Date(), outputPath: URL | string = OUTPUT_PATH): Promise<Output> {
  let previous: Output = { generatedAt: '', suppliers: [], failures: [], checks: [] }
  try { previous = JSON.parse(await readFile(outputPath, 'utf8')) as Output } catch { /* first run */ }
  const out: Output = { generatedAt: now.toISOString(), suppliers: [], failures: [], checks: [] }
  const since = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10)
  for (const reg of companyReleaseRegistry) {
    const retained = previous.suppliers.find(s => s.id === reg.id)
    try {
      const index = await get(reg.indexUrl)
      out.checks.push({ id: reg.id, url: reg.indexUrl, status: 'checked' })
      const known = new Set(retained?.quarters.map(q => q.sourceUrl))
      const fresh: CompanyReleaseQuarter[] = []
      for (const url of resultsLinks(index.text, reg)) {
        if (known.has(url)) continue
        let doc
        try { doc = await get(url) } catch (error) {
          // The gate holds any page the collector did not archive; that is not a failure.
          out.checks.push({ id: reg.id, url, status: 'unavailable', reason: error instanceof Error ? error.message : String(error) }); continue
        }
        try {
          const { quotes, ...parsed } = parseCompanyRelease(doc.text, reg.issuer)
          if (parsed.releaseDate < since) { out.checks.push({ id: reg.id, url, status: 'too-old' }); continue }
          fresh.push({ ...parsed, excerpt: quotes.join(' ... '), sourceUrl: url, sha256: doc.sha256, checkedAt: doc.checkedAt })
          out.checks.push({ id: reg.id, url, status: 'parsed' })
        } catch (error) {
          out.checks.push({ id: reg.id, url, status: 'not-parsed', reason: error instanceof Error ? error.message : String(error) })
        }
      }
      out.suppliers.push(buildCompanyRecord(reg, retained?.quarters ?? [], fresh))
    } catch (error) {
      out.failures.push({ id: reg.id, reason: error instanceof Error ? error.message : String(error) })
      if (retained) out.suppliers.push(retained)
    }
  }
  await writeFile(outputPath, `${JSON.stringify(out, null, 2)}\n`, 'utf8')
  for (const s of out.suppliers) console.log(`PRN   ${s.id.padEnd(12)} latest ${s.latest?.periodEnd ?? 'none'} (${s.quarters.length} quarters)`)
  for (const f of out.failures) console.error(`PRN   ${f.id.padEnd(12)} retained: ${f.reason}`)
  return out
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  refreshCompanyReleases().catch(error => { console.error(error); process.exit(1) })
}
