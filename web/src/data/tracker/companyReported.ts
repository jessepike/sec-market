import raw from './companyReported.json' with { type: 'json' }
import type { EvidenceRecord } from '../types'
import type { RevenuePeriod, SupplierRevenue, TrackerSupplier } from './suppliers'

/**
 * Company-reported quarters for public suppliers that are not SEC filers (IL-012, SEC-080): the
 * figure as the company states it in its reporting currency, with this site's dollar conversion in
 * parentheses at a cited public rate. The conversion never feeds a dollar total or median: the
 * value does not start with "$", so `parseUsd` reads none, and the growth rate stays the company's
 * own growth in its own currency. Advances a supplier only to a later quarter, never backwards.
 */
export interface CompanyReportedQuarter {
  supplierId: string
  period: string
  periodEnd: string
  releaseDate: string
  currency: string
  reportedValue: string
  reportedYoyGrowth: string
  usdConversion: { value: string; rate: string; rateBasis: string }
  /** The company's own ARR in US dollars, when the release states it. Feeds the ARR headline. */
  arr?: { value: string; basis: string }
  release: SourceRecord
  rate: SourceRecord
}
interface SourceRecord { evidenceId: string; title: string; url: string; sha256: string; fetchedAt: string; excerpt: string }

export const companyReportedQuarters = (raw as { quarters: CompanyReportedQuarter[] }).quarters

/** "¥75.3 billion (about $473 million at ¥159.25 per $1)" */
export const displayValue = (q: CompanyReportedQuarter) => `${q.reportedValue} (about ${q.usdConversion.value} at ${q.usdConversion.rate})`

export const growthBasis = (q: CompanyReportedQuarter) =>
  `${q.currency} consolidated net sales, as the company reports them. The dollar amount in parentheses is this site's conversion at ${q.usdConversion.rate} (${q.usdConversion.rateBasis}), not a company figure. Growth is the company's own, in ${q.currency}.`

export function withCompanyReportedRevenue(supplier: TrackerSupplier): TrackerSupplier {
  if (supplier.edgarId) return supplier
  const q = companyReportedQuarters.filter(x => x.supplierId === supplier.id).sort((a, b) => b.periodEnd.localeCompare(a.periodEnd))[0]
  if (!q || (supplier.revenue && q.periodEnd <= supplier.revenue.latest.periodEnd)) return supplier
  const latest = { value: displayValue(q), yoyGrowth: q.reportedYoyGrowth, growthBasis: growthBasis(q), period: q.period, periodEnd: q.periodEnd,
    releaseDate: q.releaseDate, evidenceIds: [q.release.evidenceId, q.rate.evidenceId] }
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
  return { headlineMetric: { label: 'ARR', value: q.arr.value, period: `${q.period}, ended ${q.periodEnd}`, evidenceIds: [q.release.evidenceId] } }
}

export const companyReportedEvidence: EvidenceRecord[] = companyReportedQuarters.flatMap(q => {
  const org = q.supplierId === 'trend-micro' ? 'Trend Micro Incorporated' : q.supplierId
  return [
    { id: q.release.evidenceId, title: q.release.title, organization: org, publicationDate: q.releaseDate,
      economicPeriod: `Quarter ended ${q.periodEnd}`, canonicalUrl: q.release.url, excerpt: q.release.excerpt,
      sourceClass: 'IR' as const, interpretation: '',
      limitations: `Company-reported figure in ${q.currency}, retained from the company's own release and checked by tests (IL-012). Not re-derived from SEC filings and not part of the certified figures. Added with the owner's approval on 2026-12-14.`,
      conflictingEvidenceIds: [], artifactLabel: 'SEC-MARKET / company-reported results release', tags: ['tracker', 'company-reported-revenue'],
      retrievedAt: q.release.fetchedAt.slice(0, 10),
      retrieval: { finalUrl: q.release.url, sha256: q.release.sha256, fetchedAt: q.release.fetchedAt, locator: `Consolidated net sales${q.arr ? ' and company-wide ARR' : ''}; quarter ended ${q.periodEnd}` } },
    { id: q.rate.evidenceId, title: q.rate.title, organization: 'Board of Governors of the Federal Reserve System (via FRED, Federal Reserve Bank of St. Louis)',
      publicationDate: q.rate.fetchedAt.slice(0, 10), economicPeriod: `Quarter ended ${q.periodEnd}`, canonicalUrl: q.rate.url, excerpt: q.rate.excerpt,
      sourceClass: 'OFFICIAL' as const, interpretation: '',
      limitations: `Used only for this site's dollar conversion of a ${q.currency} figure. The conversion is not a company-reported number.`,
      conflictingEvidenceIds: [], artifactLabel: 'SEC-MARKET / exchange rate for a conversion', tags: ['tracker', 'company-reported-revenue'],
      retrievedAt: q.rate.fetchedAt.slice(0, 10),
      retrieval: { finalUrl: q.rate.url, sha256: q.rate.sha256, fetchedAt: q.rate.fetchedAt, locator: 'DEXJPUS daily values, mean' } },
  ]
})
