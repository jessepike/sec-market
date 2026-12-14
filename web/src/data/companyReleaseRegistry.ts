/**
 * Public suppliers that are not SEC filers, whose quarterly results are read from the PR Newswire
 * copy of their own results release (SEC-080). The index page is an already-registered collector
 * source, so the collector archives the index and the articles it links, and the release gate
 * replays those archived bytes (web/scripts/pipeline/gate.py, sec-cache-fetch.mjs).
 * `web/scripts/company-release-refresh.ts` reads them with the fixed parser in
 * `companyReleaseLogic.ts`. No model is involved.
 */
export interface CompanyReleaseSupplier {
  id: string
  supplierId: string
  /** The issuer name exactly as PR Newswire prints it after "News provided by". */
  issuer: string
  /** The registered collector source whose index page lists the releases. */
  sourceId: string
  indexUrl: string
  /** Article paths that are results releases. */
  resultsPath: RegExp
}

export const companyReleaseRegistry: CompanyReleaseSupplier[] = [
  { id: 'trend-micro', supplierId: 'trend-micro', issuer: 'Trend Micro Incorporated', sourceId: 'trend-micro:official:4',
    indexUrl: 'https://www.prnewswire.com/news/trend-micro-incorporated/',
    resultsPath: /^\/news-releases\/trend-micro-reports-[a-z0-9-]*?(?:earnings-)?results[a-z0-9-]*-\d{9}\.html$/ },
]
