/**
 * Agent access (D-139, 2026-11-06): the machine-readable files and Markdown
 * views built beside the HTML site. Pure builders, no file I/O. The writer is
 * scripts/generate-agent.ts; the human page that lists the same files is
 * src/components/DataForAgents.tsx. Everything here is read from the same
 * data the page renders, so the two cannot disagree. Do not add a number,
 * date or claim here that is not already in the site data.
 */
import { displayDomainIds } from './tracker/domains'

import type { EvidenceRecord } from './types'
import type { RunStatus } from './runStatus'
import type { TrackerDomain } from './tracker/domains'
import type { TrackerEvent } from './tracker/events'
import type { TrackerSupplier } from './tracker/suppliers'
import { trackerJsonPayload, type TrackerJsonPayload } from './tracker/jsonExport'
import { DATA_LICENSE, DATA_LICENSE_URL, PRODUCT_TITLE, SITE_DESCRIPTION, SITE_URL } from './meta'

export interface DataFile {
  path: string
  format: 'JSON' | 'CSV' | 'Markdown' | 'Text' | 'RSS'
  what: string
}

/** Every file an agent or program can read, in the order the data page lists them. */
export const dataFiles: DataFile[] = [
  { path: '/llms.txt', format: 'Text', what: 'A short guide to this site for language models and agents.' },
  { path: '/index.md', format: 'Markdown', what: 'The front page as Markdown: what the site covers, the market domains and an index of every supplier, linking the focused pages below.' },
  { path: '/suppliers.md', format: 'Markdown', what: 'Every supplier with each figure, its period, source and certified flag.' },
  { path: '/events.md', format: 'Markdown', what: 'Every dated event for the trailing 12 months as one table, with sources.' },
  { path: '/tracker.json', format: 'JSON', what: 'Suppliers, market domains and every tracker figure with its period, sources and certified flag.' },
  { path: '/tracker.csv', format: 'CSV', what: 'The same figures as tracker.json, one row per figure.' },
  { path: '/events.json', format: 'JSON', what: 'Dated events for the trailing 12 months: funding, acquisitions, layoffs, restructuring, debt, leadership changes and more.' },
  { path: '/events.csv', format: 'CSV', what: 'The same events as events.json, one row per event.' },
  { path: '/filings.csv', format: 'CSV', what: 'Activity ledger: every SEC quarterly and annual filing in the trailing 12 months, one row per filing, with the latest quarter it reports.' },
  { path: '/companies/<company>/data.json', format: 'JSON', what: 'One company: its figures and events. Also /companies/<company>/index.md as Markdown. Each page URL is pageUrl in tracker.json.' },
  { path: '/certified-coverage.json', format: 'JSON', what: 'The certification receipt: every SEC claim re-derived from filings, with its result.' },
  { path: '/corrections.json', format: 'JSON', what: 'Every correction, newest first.' },
  { path: '/issues/index.json', format: 'JSON', what: 'The weekly issue archive.' },
  { path: '/feed.xml', format: 'RSS', what: 'New issues and corrections.' },
]

export interface EventRow {
  id: string
  supplierId: string
  supplierName: string
  date: string
  type: TrackerEvent['type']
  text: string
  sourceUrls: string[]
  sourceDates: string[]
  certified: boolean
}

export interface EventsJsonPayload {
  about: string
  license: string
  licenseUrl: string
  documentation: string
  generatedAt: string
  window: { from: string; to: string }
  events: EventRow[]
}

function sources(ids: string[], evidence: Record<string, EvidenceRecord>): { urls: string[]; dates: string[] } {
  const urls: string[] = []
  const dates: string[] = []
  for (const id of ids) {
    const record = evidence[id]
    if (record?.canonicalUrl && !urls.includes(record.canonicalUrl)) {
      urls.push(record.canonicalUrl)
      dates.push(record.publicationDate)
    }
  }
  return { urls, dates }
}

export function eventsJsonPayload(
  events: readonly TrackerEvent[],
  suppliers: readonly TrackerSupplier[],
  evidence: Record<string, EvidenceRecord>,
  status: RunStatus,
  isCertifiedEvent: (event: TrackerEvent) => boolean,
): EventsJsonPayload {
  const names = new Map(suppliers.map((s) => [s.id, s.name]))
  const to = status.lastChecked
  const from = new Date(Date.parse(to + 'T00:00:00Z') - 365 * 86_400_000).toISOString().slice(0, 10)
  const rows = [...events]
    .sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id))
    .map((event) => {
      const src = sources(event.evidenceIds, evidence)
      return {
        id: event.id,
        supplierId: event.supplierId,
        supplierName: names.get(event.supplierId) ?? event.supplierId,
        date: event.date,
        type: event.type,
        text: event.text,
        sourceUrls: src.urls,
        sourceDates: src.dates,
        certified: isCertifiedEvent(event),
      }
    })
  return {
    about: `${PRODUCT_TITLE}: dated events for tracked security suppliers. Each event carries its date and source. ` +
      'certified means the filing and date were re-derived from SEC filings; the event text is not part of that check.',
    license: DATA_LICENSE,
    licenseUrl: DATA_LICENSE_URL,
    documentation: `${SITE_URL}/data/`,
    generatedAt: status.lastChecked,
    window: { from, to },
    events: rows,
  }
}

/** RFC 4180 field: quoted when it holds a comma, quote or line break. */
function csvField(value: string | boolean): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function csv(header: string[], rows: (string | boolean)[][]): string {
  return [header, ...rows].map((row) => row.map(csvField).join(',')).join('\r\n') + '\r\n'
}

export function trackerCsv(payload: TrackerJsonPayload): string {
  const suppliers = new Map(payload.suppliers.map((s) => [s.id, s]))
  return csv(
    ['figure_id', 'supplier_id', 'supplier_name', 'supplier_kind', 'domain_ids', 'type', 'label', 'value', 'period', 'certified', 'source_urls', 'source_dates'],
    payload.figures.map((f) => {
      const s = suppliers.get(f.supplierId)
      return [f.id, f.supplierId, s?.name ?? '', s?.kind ?? '', (s ? displayDomainIds(s) : []).join(' '), f.type, f.label, f.value, f.period, f.certified, f.sourceUrls.join(' '), f.sourceDates.join(' ')]
    }),
  )
}

export interface FilingLedgerRow { supplierId: string; supplierName: string; form: string; periodEnd: string; filedDate: string; revenueUsd: number; sourceUrl: string }

/** Activity ledger: one row per SEC 10-Q or 10-K filing, newest first. Revenue is re-derived from SEC filings. */
export function filingsCsv(rows: FilingLedgerRow[]): string {
  return csv(
    ['supplier_id', 'supplier_name', 'form', 'quarter_ended', 'filed', 'revenue_usd', 'source_url'],
    rows.slice().sort((a, b) => b.filedDate.localeCompare(a.filedDate) || a.supplierId.localeCompare(b.supplierId))
      .map((r) => [r.supplierId, r.supplierName, r.form, r.periodEnd, r.filedDate, String(r.revenueUsd), r.sourceUrl]),
  )
}

export function eventsCsv(payload: EventsJsonPayload): string {
  return csv(
    ['event_id', 'supplier_id', 'supplier_name', 'date', 'type', 'text', 'certified', 'source_urls', 'source_dates'],
    payload.events.map((e) => [e.id, e.supplierId, e.supplierName, e.date, e.type, e.text, e.certified, e.sourceUrls.join(' '), e.sourceDates.join(' ')]),
  )
}

const RULES = [
  'Facts only. The site publishes no stances, rankings, forecasts or interpretation.',
  'Every figure keeps the reporting period or as-of date it is true for, and the source it is cited to. Quote the period with the figure.',
  '"certified" means re-derived from the company\'s own SEC filings by an automated check. Other figures keep their own source and date and are not re-checked automatically.',
  'Corrections are published, never silent. See /corrections.json.',
]

function absolute(path: string): string {
  return `${SITE_URL}${path}`
}

/** Kept under this many characters so an agent can read each Markdown page whole (about 25K tokens). */
export const MARKDOWN_PAGE_BUDGET = 100_000

/**
 * When an agent should reach for this site, and when it should not. Each line
 * names a job the data answers or does not answer; none of it is a claim about
 * the market.
 */
const WHEN_TO_USE = [
  'Reported revenue, ARR or quarterly revenue for a covered security supplier, with the period it is true for and the filing or release it comes from.',
  'Year-over-year revenue growth for public security companies, re-derived from their SEC filings.',
  'Funding rounds, acquisitions, layoffs and restructuring, debt and leadership changes at security suppliers in the trailing 12 months, each dated and sourced.',
  'Which covered suppliers sit in a market domain, such as cloud security, identity, or endpoint and XDR.',
  'A primary source to cite for one of these figures or events.',
]

const NOT_FOR = [
  'Stock prices, market capitalization or valuations beyond what a funding event reports.',
  'Forecasts, rankings, vendor recommendations or product comparisons. The site publishes none.',
  'Companies outside its coverage. Check /tracker.json for the covered suppliers first.',
  'News newer than the "data last checked" date given at the top of this guide.',
]

function howToCall(): string[] {
  return [
    `1. Find the company in [/tracker.json](${absolute('/tracker.json')}) (\`suppliers[].name\`, \`id\`, \`pageUrl\`), or in the supplier index in [/index.md](${absolute('/index.md')}).`,
    `2. Read that company: \`GET ${SITE_URL}/companies/<company>/data.json\` for JSON, or \`index.md\` in the same folder for Markdown.`,
    `3. For events across all suppliers, read [/events.json](${absolute('/events.json')}) and filter by \`supplierId\`, \`type\` or \`date\`.`,
    '4. Any page that has a Markdown copy returns it when the request sends `Accept: text/markdown`.',
    '5. Quote each figure with its period and source, and say "certified" only when the file marks it so.',
  ]
}

/** `/llms.txt`, in the llmstxt.org shape: title, summary, notes, then link sections. */
export function llmsTxt(payload: TrackerJsonPayload, eventCount: number): string {
  const lines = [
    `# ${PRODUCT_TITLE}`,
    '',
    `> ${SITE_DESCRIPTION}`,
    '',
    `It tracks ${payload.suppliers.length} security suppliers across ${payload.domains.length} market domains. ` +
      `It holds ${payload.figures.length} figures and ${eventCount} dated events from the trailing 12 months. ` +
      `Data last checked ${payload.runStatus.lastChecked}. License: ${DATA_LICENSE} (${DATA_LICENSE_URL}). Credit "${PRODUCT_TITLE}" with a link.`,
    '',
    'Everything is static files over HTTPS GET. No API key, account or rate plan is needed.',
    '',
    'Rules for using this data:',
    '',
    ...RULES.map((rule) => `- ${rule}`),
    '',
    '## When to use this site',
    '',
    'Use it when a task needs:',
    '',
    ...WHEN_TO_USE.map((line) => `- ${line}`),
    '',
    'Do not use it for:',
    '',
    ...NOT_FOR.map((line) => `- ${line}`),
    '',
    '## How to call it',
    '',
    ...howToCall(),
    '',
    '## Data',
    '',
    ...dataFiles.filter((f) => f.path !== '/llms.txt').map((f) => `- ${f.path.includes('<') ? `${absolute(f.path)}` : `[${f.path}](${absolute(f.path)})`}: ${f.format}. ${f.what}`),
    '',
    '## Pages',
    '',
    `- [Tracker](${SITE_URL}/): the front page. Its Markdown copy is ${SITE_URL}/index.md.`,
    `- [Supplier coverage](${SITE_URL}/coverage/): every supplier and how much is covered for it.`,
    `- [Data for agents](${SITE_URL}/data/): these files, their fields and the license.`,
    `- One page per company, e.g. [CrowdStrike](${SITE_URL}/companies/crowdstrike/). Add index.md for Markdown or data.json for JSON. Every company's page URL is pageUrl in /tracker.json.`,
    `- [Corrections](${SITE_URL}/corrections/)`,
    `- [Issue archive](${SITE_URL}/issues/)`,
    '',
  ]
  return lines.join('\n')
}

function mdCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')
}

function sourceLinks(urls: string[], dates: string[]): string {
  return urls.map((url, i) => `[${dates[i] || 'source'}](${url})`).join(', ')
}

function frontMatter(title: string, path: string, payload: TrackerJsonPayload): string[] {
  return ['---', `title: ${title}`, `url: ${SITE_URL}${path}`, `data_checked: ${payload.runStatus.lastChecked}`, `license: ${DATA_LICENSE}`, '---', '']
}

function supplierMarkdownPath(pageUrl: string): string {
  return `${pageUrl.replace(/\/?$/, '/')}index.md`
}

/**
 * `/index.md`: the front page as Markdown, and the answer to `Accept:
 * text/markdown` on `/`. It is an index, not the whole dataset: each supplier's
 * figures are on /suppliers.md and its own page, and the events on /events.md,
 * so every page stays under MARKDOWN_PAGE_BUDGET as coverage grows.
 */
export function trackerMarkdown(payload: TrackerJsonPayload, events: EventsJsonPayload): string {
  const domainNames = new Map(payload.domains.map((d) => [d.id, d.name]))
  const out: string[] = [
    ...frontMatter(PRODUCT_TITLE, '/', payload),
    `# ${PRODUCT_TITLE}`,
    '',
    SITE_DESCRIPTION,
    '',
    ...RULES.map((rule) => `- ${rule}`),
    '',
    '## Read next',
    '',
    `- [Every supplier with its figures](${absolute('/suppliers.md')}): each figure, its period, source and certified flag.`,
    `- [Events, ${events.window.from} to ${events.window.to}](${absolute('/events.md')}): ${events.events.length} dated events with sources.`,
    `- [Guide for agents](${absolute('/llms.txt')}): when to use this site and how to read it.`,
    `- Machine-readable copies: [tracker.json](${absolute('/tracker.json')}), [tracker.csv](${absolute('/tracker.csv')}), ` +
      `[events.json](${absolute('/events.json')}), [events.csv](${absolute('/events.csv')}). Field guide: [/data/](${absolute('/data/')}).`,
    '',
    '## Market domains',
    '',
    ...payload.domains.map((d) => `- **${d.name}** (\`${d.id}\`): ${d.scope}`),
    '',
    '## Suppliers',
    '',
    'Each supplier links its own page as Markdown, with its figures, quarterly revenue and events.',
    '',
    '| Supplier | Type | Market domains | Figures |',
    '|---|---|---|---|',
  ]
  const figureCount = new Map<string, number>()
  for (const f of payload.figures) figureCount.set(f.supplierId, (figureCount.get(f.supplierId) ?? 0) + 1)
  for (const s of [...payload.suppliers].sort((a, b) => a.name.localeCompare(b.name))) {
    const domains = displayDomainIds(s).map((id) => domainNames.get(id) ?? id).join(', ')
    out.push(`| [${mdCell(s.name)}](${supplierMarkdownPath(s.pageUrl)}) | ${s.kind} | ${mdCell(domains)} | ${figureCount.get(s.id) ?? 0} |`)
  }
  out.push('')
  return out.join('\n')
}

/** `/suppliers.md`: every supplier with each of its figures, period and source. */
export function suppliersMarkdown(payload: TrackerJsonPayload): string {
  const domainNames = new Map(payload.domains.map((d) => [d.id, d.name]))
  const figuresBySupplier = new Map<string, TrackerJsonPayload['figures']>()
  for (const f of payload.figures) {
    const list = figuresBySupplier.get(f.supplierId) ?? []
    list.push(f)
    figuresBySupplier.set(f.supplierId, list)
  }
  const out: string[] = [
    ...frontMatter(`Suppliers · ${PRODUCT_TITLE}`, '/suppliers.md', payload),
    `# Suppliers and their figures`,
    '',
    `Part of ${PRODUCT_TITLE}. Index: [${SITE_URL}/index.md](${absolute('/index.md')}). Events: [${SITE_URL}/events.md](${absolute('/events.md')}).`,
    '',
    ...RULES.map((rule) => `- ${rule}`),
    '',
  ]
  for (const s of [...payload.suppliers].sort((a, b) => a.name.localeCompare(b.name))) {
    out.push(`## ${s.name}`, '')
    out.push(`- id: \`${s.id}\` · type: ${s.kind} · domains: ${displayDomainIds(s).map((id) => domainNames.get(id) ?? id).join(', ')} · page: ${s.pageUrl}`)
    for (const f of figuresBySupplier.get(s.id) ?? []) {
      const period = f.period ? ` (${f.period})` : ''
      const cert = f.certified ? ' · certified, re-derived from SEC filings' : ''
      out.push(`- ${f.label}: ${f.value}${period}${cert}. Source: ${sourceLinks(f.sourceUrls, f.sourceDates) || 'none listed'}`)
    }
    out.push('')
  }
  return out.join('\n')
}

/** `/events.md`: the trailing 12 months of events as one table. */
export function eventsMarkdown(payload: TrackerJsonPayload, events: EventsJsonPayload): string {
  const out: string[] = [
    ...frontMatter(`Events · ${PRODUCT_TITLE}`, '/events.md', payload),
    `# Events, ${events.window.from} to ${events.window.to}`,
    '',
    `Part of ${PRODUCT_TITLE}. Index: [${SITE_URL}/index.md](${absolute('/index.md')}). The same events as JSON: [events.json](${absolute('/events.json')}).`,
    '',
    '| Date | Supplier | Type | Event | Source |',
    '|---|---|---|---|---|',
  ]
  for (const e of events.events) {
    out.push(`| ${e.date} | ${mdCell(e.supplierName)} | ${e.type} | ${mdCell(e.text)} | ${sourceLinks(e.sourceUrls, e.sourceDates)} |`)
  }
  out.push('')
  return out.join('\n')
}

/** `/404.md`: the body served with HTTP 404 when a missing path is requested with `Accept: text/markdown`. */
export function notFoundMarkdown(): string {
  return [
    '# Page not found',
    '',
    `There is no page at this address on ${PRODUCT_TITLE}. The HTTP status is 404.`,
    '',
    `- Start with the guide for agents: [${SITE_URL}/llms.txt](${absolute('/llms.txt')})`,
    `- The front page as Markdown: [${SITE_URL}/index.md](${absolute('/index.md')})`,
    `- Every page: [${SITE_URL}/sitemap.xml](${absolute('/sitemap.xml')})`,
    `- Company pages are at ${SITE_URL}/companies/<company>/. Each company's address is pageUrl in [/tracker.json](${absolute('/tracker.json')}).`,
    '',
  ].join('\n')
}

/** `/data/index.md`: the data page as Markdown. */
export function dataPageMarkdown(payload: TrackerJsonPayload): string {
  return [
    '---',
    `title: Data for agents · ${PRODUCT_TITLE}`,
    `url: ${SITE_URL}/data/`,
    `license: ${DATA_LICENSE}`,
    '---',
    '',
    '# Data for agents',
    '',
    `Everything on ${PRODUCT_TITLE} is also published as files that programs and AI agents can read. ` +
      `The files are rebuilt with the site. Data last checked ${payload.runStatus.lastChecked}.`,
    '',
    '## Rules',
    '',
    ...RULES.map((rule) => `- ${rule}`),
    '',
    '## Files',
    '',
    '| File | Format | What it holds |',
    '|---|---|---|',
    ...dataFiles.map((f) => `| ${f.path.includes('<') ? `\`${f.path}\`` : `[${f.path}](${absolute(f.path)})`} | ${f.format} | ${f.what} |`),
    '',
    '## Markdown',
    '',
    `The front page as Markdown is ${SITE_URL}/index.md, and this page is ${SITE_URL}/data/index.md. Each HTML page links its Markdown copy in its head and in an HTTP Link header. The front page, this page and each company page also return their Markdown copy at the same address when the request sends \`Accept: text/markdown\`. Each Markdown page stays under about 25,000 tokens.`,
    '',
    '## License',
    '',
    `${DATA_LICENSE} (${DATA_LICENSE_URL}). Reuse is allowed with credit to "${PRODUCT_TITLE}" and a link to ${SITE_URL}/.`,
    '',
  ].join('\n')
}

export { trackerJsonPayload }
export type { TrackerDomain }
