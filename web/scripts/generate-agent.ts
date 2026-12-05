/**
 * Agent access files (D-139). Called from generate-feed.ts after
 * dist/tracker.json is written. Writes, beside the HTML site:
 *   dist/llms.txt, dist/index.md, dist/suppliers.md, dist/events.md,
 *   dist/404.md, dist/data/index.md,
 *   dist/tracker.csv, dist/events.json, dist/events.csv, dist/filings.csv.
 * Every value comes from the builders in src/data/agentExport.ts, which read
 * the same data the page renders. verify-dist.ts checks each file.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  dataPageMarkdown,
  eventsCsv,
  eventsMarkdown,
  eventsJsonPayload,
  filingsCsv,
  llmsTxt,
  notFoundMarkdown,
  suppliersMarkdown,
  trackerCsv,
  trackerJsonPayload,
  trackerMarkdown,
} from '../src/data/agentExport.ts'
import { secFilingsInLastYear } from '../src/data/tracker/presentation.ts'
import { companyIds, companyJson, companyMarkdown, companyView } from '../src/data/companyPages.ts'
import type { EvidenceRecord } from '../src/data/types.ts'
import type { RunStatus } from '../src/data/runStatus.ts'
import type { TrackerDomain } from '../src/data/tracker/domains.ts'
import type { TrackerEvent } from '../src/data/tracker/events.ts'
import type { TrackerSupplier } from '../src/data/tracker/suppliers.ts'

export const AGENT_FILES = ['llms.txt', 'index.md', 'suppliers.md', 'events.md', '404.md', 'data/index.md', 'tracker.csv', 'events.json', 'events.csv', 'filings.csv'] as const

export function writeAgentFiles(
  suppliers: TrackerSupplier[],
  domains: TrackerDomain[],
  events: readonly TrackerEvent[],
  evidence: Record<string, EvidenceRecord>,
  status: RunStatus,
  isCertifiedEvent: (event: TrackerEvent) => boolean,
  distDir: string,
): string[] {
  const tracker = trackerJsonPayload(suppliers, domains, evidence, status)
  const eventsPayload = eventsJsonPayload(events, suppliers, evidence, status, isCertifiedEvent)
  mkdirSync(resolve(distDir, 'data'), { recursive: true })
  const files: Record<(typeof AGENT_FILES)[number], string> = {
    'llms.txt': llmsTxt(tracker, eventsPayload.events.length),
    'index.md': trackerMarkdown(tracker, eventsPayload),
    'suppliers.md': suppliersMarkdown(tracker),
    'events.md': eventsMarkdown(tracker, eventsPayload),
    '404.md': notFoundMarkdown(),
    'data/index.md': dataPageMarkdown(tracker),
    'tracker.csv': trackerCsv(tracker),
    'events.json': JSON.stringify(eventsPayload, null, 2) + '\n',
    'events.csv': eventsCsv(eventsPayload),
    'filings.csv': filingsCsv(secFilingsInLastYear().map((f) => ({ ...f, supplierName: suppliers.find((s) => s.id === f.supplierId)?.name ?? f.supplierId, revenueUsd: f.value }))),
  }
  for (const [name, body] of Object.entries(files)) writeFileSync(resolve(distDir, name), body, 'utf8')
  // Per-company Markdown and JSON copies, beside each prerendered company page.
  for (const id of companyIds) {
    const view = companyView(id)
    if (!view) throw new Error(`generate-agent: no company view for ${id}`)
    const dir = resolve(distDir, view.path.replace(/^\/|\/$/g, ''))
    mkdirSync(dir, { recursive: true })
    writeFileSync(resolve(dir, 'index.md'), companyMarkdown(view), 'utf8')
    writeFileSync(resolve(dir, 'data.json'), JSON.stringify(companyJson(view), null, 2) + '\n', 'utf8')
  }
  return [...Object.keys(files), `companies/<id>/index.md and data.json for ${companyIds.length} companies`]
}
