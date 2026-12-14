import raw from './companyReported.json' with { type: 'json' }
import rawReleases from '../generated/companyReportedReleases.json' with { type: 'json' }
import { yenBillions } from '../companyReleaseLogic'
import { companyReleaseRegistry } from '../companyReleaseRegistry'
import type { EvidenceRecord } from '../types'
import type { RevenuePeriod, SupplierRevenue, TrackerSupplier } from './suppliers'

/**
 * Company-reported quarters for public suppliers that are not SEC filers (IL-012, SEC-080): the
 * figure as the company states it in its reporting currency, with a dollar conversion in
 * parentheses. The conversion is this site's, at a cited quarter-average public rate: entered by
 * hand (`rates`), or computed from the archived Federal Reserve H.10 yen table (D-168, generated
 * `rates`), the hand rate winning for the same quarter;
 * without one, it is the company's own stated equivalent; without either, there is none. The
 * conversion never feeds a dollar total or median: the value does not start with "$", so
 * `parseUsd` reads none, and the growth rate stays the company's own growth in its own currency.
 *
 * Quarters come from two places: entered by hand from a retained release (companyReported.json),
 * and read automatically from archived PR Newswire copies (generated/companyReportedReleases.json,
 * web/scripts/company-release-refresh.ts). A supplier only ever moves to a later quarter; for the
 * same quarter the hand entry wins.
 */
interface SourceRecord { evidenceId: string; title: string; url: string; sha256: string; fetchedAt: string; excerpt: string }
export interface FxRate { id: string; currency: string; periodEnd: string; perUsd: number; rate: string; basis: string; title: string; url: string; sha256: string; fetchedAt: string; excerpt: string }
export interface CompanyReportedQuarter {
  supplierId: string
  period: string
  periodEnd: string
  releaseDate: string
  currency: 'JPY'
  netSales: number
  yoyGrowthPct: number
  /** The company's own dollar equivalent, when its release states one. */
  companyUsd?: { usd: number; yenPerUsd: number } | null
  /** The company's own ARR in US dollars, when the release states it. Feeds an ARR headline. */
  arr?: string | null
  release: SourceRecord
}
interface GeneratedQuarter { periodEnd: string; period: string; releaseDate: string; currency: 'JPY'; netSales: number; yoyGrowthPct: number;
  companyUsd: { usd: number; yenPerUsd: number } | null; arr: string | null; excerpt: string; sourceUrl: string; sha256: string; checkedAt: string }

const hand = raw as unknown as { rates: FxRate[]; quarters: CompanyReportedQuarter[] }
const generated = rawReleases as unknown as { suppliers: { id: string; supplierId: string; quarters: GeneratedQuarter[] }[]; rates?: FxRate[] }
const rateKey = (r: { currency: string; periodEnd: string }) => `${r.currency}|${r.periodEnd}`
const handRateKeys = new Set(hand.rates.map(rateKey))
export const fxRates = [...hand.rates, ...(generated.rates ?? []).filter(r => !handRateKeys.has(rateKey(r)))]

const ORG: Record<string, string> = Object.fromEntries(companyReleaseRegistry.map(r => [r.supplierId, r.issuer]))

const fromRelease = (supplierId: string, q: GeneratedQuarter): CompanyReportedQuarter => ({
  supplierId, period: q.period, periodEnd: q.periodEnd, releaseDate: q.releaseDate, currency: q.currency, netSales: q.netSales,
  yoyGrowthPct: q.yoyGrowthPct, companyUsd: q.companyUsd, arr: q.arr,
  release: { evidenceId: `TR-prn-${supplierId}-${q.periodEnd}`, title: `${ORG[supplierId] ?? supplierId} results release for ${q.period} (PR Newswire)`,
    url: q.sourceUrl, sha256: q.sha256, fetchedAt: q.checkedAt, excerpt: q.excerpt },
})

const key = (q: { supplierId: string; periodEnd: string }) => `${q.supplierId}|${q.periodEnd}`
const handKeys = new Set(hand.quarters.map(key))
/** Generated quarters later than every hand entry of their supplier; older ones would never be shown. */
const handLatest = (supplierId: string) => hand.quarters.filter(q => q.supplierId === supplierId).reduce((m, q) => q.periodEnd > m ? q.periodEnd : m, '')
export const companyReportedQuarters: CompanyReportedQuarter[] = [
  ...hand.quarters,
  ...generated.suppliers.flatMap(s => s.quarters.map(q => fromRelease(s.supplierId, q)))
    .filter(q => !handKeys.has(key(q)) && q.periodEnd > handLatest(q.supplierId)),
]

export const rateFor = (q: CompanyReportedQuarter) => fxRates.find(r => r.currency === q.currency && r.periodEnd === q.periodEnd)
const usdMillions = (usd: number) => `$${Math.round(usd / 1e6).toLocaleString('en-US')} million`

/** "¥75.3 billion (about $473 million at ¥159.25 per $1)" */
export function displayValue(q: CompanyReportedQuarter) {
  const fx = rateFor(q)
  if (fx) return `${yenBillions(q.netSales)} (about ${usdMillions(q.netSales / fx.perUsd)} at ${fx.rate})`
  if (q.companyUsd) return `${yenBillions(q.netSales)} (${usdMillions(q.companyUsd.usd)} at ¥${q.companyUsd.yenPerUsd} per $1, the company's conversion)`
  return yenBillions(q.netSales)
}

export function growthBasis(q: CompanyReportedQuarter) {
  const fx = rateFor(q)
  const conversion = fx ? ` The dollar amount in parentheses is this site's conversion at ${fx.rate} (${fx.basis}), not a company figure.`
    : q.companyUsd ? ' The dollar amount in parentheses is the company\'s own conversion, as its release states it.' : ''
  return `${q.currency} consolidated net sales, as the company reports them.${conversion} Growth is the company's own, in ${q.currency}.`
}

const growthText = (pct: number) => `${pct >= 0 ? '+' : ''}${pct}%`

export function withCompanyReportedRevenue(supplier: TrackerSupplier): TrackerSupplier {
  if (supplier.edgarId) return supplier
  const q = companyReportedQuarters.filter(x => x.supplierId === supplier.id).sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0]
  if (!q || (supplier.revenue && q.periodEnd <= supplier.revenue.latest.periodEnd)) return supplier
  const fx = rateFor(q)
  const latest = { value: displayValue(q), yoyGrowth: growthText(q.yoyGrowthPct), growthBasis: growthBasis(q), period: q.period, periodEnd: q.periodEnd,
    releaseDate: q.releaseDate, evidenceIds: [q.release.evidenceId, ...(fx ? [fx.id] : [])] }
  const prior: RevenuePeriod | undefined = supplier.revenue
    ? (({ releaseDate: _released, ...rest }) => rest)(supplier.revenue.latest)
    : undefined
  const revenue: SupplierRevenue = { ...(supplier.revenue ?? { scope: 'company' }), latest, prior }
  return { ...supplier, revenue, ...arrHeadline(supplier, q) }
}

/** Moves an ARR headline forward to the quarter's own ARR; never backwards, never another metric. */
function arrHeadline(supplier: TrackerSupplier, q: CompanyReportedQuarter): Pick<TrackerSupplier, 'headlineMetric'> | Record<string, never> {
  const metric = supplier.headlineMetric
  const shown = metric?.period.match(/\d{4}-\d{2}-\d{2}/)?.[0]
  if (!q.arr || metric?.label !== 'ARR' || !shown || shown >= q.periodEnd) return {}
  return { headlineMetric: { label: 'ARR', value: q.arr, period: `${q.period}, ended ${q.periodEnd}`, evidenceIds: [q.release.evidenceId] } }
}

const fred = (r: FxRate) => r.url.startsWith('https://fred.stlouisfed.org/')
const usedRates = new Set(companyReportedQuarters.map(q => rateFor(q)?.id).filter(Boolean))

export const companyReportedEvidence: EvidenceRecord[] = [
  ...companyReportedQuarters.map(q => ({ id: q.release.evidenceId, title: q.release.title, organization: ORG[q.supplierId] ?? q.supplierId,
    publicationDate: q.releaseDate, economicPeriod: `Quarter ended ${q.periodEnd}`, canonicalUrl: q.release.url, excerpt: q.release.excerpt,
    sourceClass: 'IR' as const, interpretation: '',
    limitations: handKeys.has(key(q))
      ? `Company-reported figure in ${q.currency}, retained from the company's own release and checked by tests (IL-012). Not re-derived from SEC filings and not part of the certified figures. Added with the owner's approval on 2026-12-14.`
      : `Company-reported figure in ${q.currency}, read by a fixed parser from the PR Newswire copy of the company's release, archived by the daily collector (SEC-080). Not re-derived from SEC filings and not part of the certified figures.`,
    conflictingEvidenceIds: [], artifactLabel: 'SEC-MARKET / company-reported results release', tags: ['tracker', 'company-reported-revenue'],
    retrievedAt: q.release.fetchedAt.slice(0, 10),
    retrieval: { finalUrl: q.release.url, sha256: q.release.sha256, fetchedAt: q.release.fetchedAt, locator: `Consolidated net sales${q.arr ? ' and company-wide ARR' : ''}; quarter ended ${q.periodEnd}` } })),
  ...fxRates.filter(r => usedRates.has(r.id)).map(r => ({ id: r.id, title: r.title,
    organization: fred(r) ? 'Board of Governors of the Federal Reserve System (via FRED, Federal Reserve Bank of St. Louis)' : 'Board of Governors of the Federal Reserve System',
    publicationDate: r.fetchedAt.slice(0, 10), economicPeriod: `Quarter ended ${r.periodEnd}`, canonicalUrl: r.url, excerpt: r.excerpt,
    sourceClass: 'OFFICIAL' as const, interpretation: '',
    limitations: `Used only for this site's dollar conversion of a ${r.currency} figure. The conversion is not a company-reported number.`,
    conflictingEvidenceIds: [], artifactLabel: 'SEC-MARKET / exchange rate for a conversion', tags: ['tracker', 'company-reported-revenue'],
    retrievedAt: r.fetchedAt.slice(0, 10),
    retrieval: { finalUrl: r.url, sha256: r.sha256, fetchedAt: r.fetchedAt,
      locator: fred(r) ? 'DEXJPUS daily values, mean' : `H.10 historical yen table, daily rates for the quarter ended ${r.periodEnd}, mean` } })),
]
