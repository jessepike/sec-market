import { dailyCoverage, dailySnapshot, onboardingSupplierIds } from './daily'

/**
 * The front page's "Sources and freshness" strip (Doomsday Desk review, 2026-12-08): one row per
 * kind of source, saying how many of the registered sources the last daily check read and, in
 * plain words, why the rest were not read. Built only from the daily coverage receipt that the
 * release gate already publishes as /daily-coverage.json, so it adds no new data and no new claim.
 *
 * Counted: registered sources of published suppliers. A slot with no registered source
 * (method `missing_binding`) is a coverage gap, not a failed read, and is left out. Suppliers still
 * onboarding (D-138) are left out because nothing of theirs is published yet.
 */
interface CoverageSource {
  supplierId: string
  family: string
  method: string
  registration?: string
  lastCheckedAt?: string | null
  intakeOutcome?: string
  intakeErrorCode?: string | null
  outcome?: string
  errorCode?: string | null
}

export interface FreshnessGroup {
  id: string
  label: string
  /** What the group covers, in a few plain words. */
  scope: string
  registered: number
  read: number
  /** Latest successful read in the group, ISO time, or null if none was read. */
  lastReadAt: string | null
  /** Plain-language reasons for the sources not read, largest first. */
  reasons: Array<{ text: string; count: number }>
}

const GROUPS: Array<{ id: string; label: string; scope: string; families: string[] }> = [
  { id: 'sec', label: 'SEC filings', scope: 'Quarterly reports, current reports and structured financial data', families: ['regulatory_filings', 'filing_documents'] },
  { id: 'company', label: 'Company newsrooms', scope: 'Press releases, wire copies and investor pages', families: ['official_announcements', 'release_distribution', 'investor_acquirer'] },
  { id: 'reporting', label: 'Independent reporting', scope: 'News coverage registered for a company', families: ['independent_reporting'] },
  { id: 'citations', label: 'Pages behind published facts', scope: 'Each cited page re-read to confirm it still loads', families: ['citation_integrity'] },
]

/** A small fixed vocabulary: never a URL, a status code or a file name on the page. */
export function reasonText(code: string | null | undefined, outcome: string | undefined): string {
  const c = code ?? ''
  if (c === 'HTTP_403' || outcome === 'blocked') return 'the site blocked automated reading'
  if (c === 'HTTP_429') return 'the site asked us to slow down'
  if (c === 'HTTP_404' || c === 'HTTP_410') return 'the page was not found'
  if (c === 'POLICY_CHANGED_RECHECK_REQUIRED') return 'the source list changed and it waits for its first check'
  if (c === 'SOURCE_BINDING_UNVERIFIED') return 'the source address is not yet confirmed'
  if (/^HTTP_30\d$/.test(c) || c.startsWith('Unapproved source')) return 'the page moved to an address not yet approved'
  if (/^HTTP_5\d\d$/.test(c)) return 'the site had a server error'
  return 'the page could not be read'
}

export function freshnessGroups(sources: readonly CoverageSource[], held: ReadonlySet<string> = onboardingSupplierIds): FreshnessGroup[] {
  const live = sources.filter(s => s.method !== 'missing_binding' && s.registration !== 'missing' && !held.has(s.supplierId))
  return GROUPS.map(group => {
    const own = live.filter(s => group.families.includes(s.family))
    const read = own.filter(s => (s.intakeOutcome ?? s.outcome) === 'checked')
    const counts = new Map<string, number>()
    for (const s of own) {
      if ((s.intakeOutcome ?? s.outcome) === 'checked') continue
      const text = reasonText(s.intakeErrorCode ?? s.errorCode, s.intakeOutcome ?? s.outcome)
      counts.set(text, (counts.get(text) ?? 0) + 1)
    }
    const times = read.map(s => s.lastCheckedAt ?? '').filter(Boolean).sort()
    return {
      id: group.id, label: group.label, scope: group.scope,
      registered: own.length, read: read.length,
      lastReadAt: times.at(-1) ?? null,
      reasons: [...counts].map(([text, count]) => ({ text, count })).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text)),
    }
  }).filter(g => g.registered > 0)
}

const coverageSources = (() => {
  const raw = dailySnapshot.enabled ? (dailySnapshot.coverage as { sources?: unknown } | null)?.sources : null
  return Array.isArray(raw) ? raw as CoverageSource[] : []
})()

export const sourceFreshness: FreshnessGroup[] = dailyCoverage && dailyCoverage.schemaVersion === 2 ? freshnessGroups(coverageSources) : []

/** "2026-12-08 06:16 UTC" — the same form the masthead uses. */
export function utcStamp(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`
}
