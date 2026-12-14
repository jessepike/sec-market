/** Bind the application's actual exports to the immutable inventories and admitted overlays. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { handWrittenEvidenceRecords, evidenceRecords, evidenceById } from '../src/data/evidence.ts'
import { runStatus } from '../src/data/runStatus.ts'
import { handCollectedEvents, retainedTrackerEvents, trackerEvents } from '../src/data/tracker/events.ts'
import { manualTrackerSuppliers, trackerSuppliers } from '../src/data/tracker/suppliers.ts'
import { edgarRevenueEvidence, withEdgarRevenue } from '../src/data/tracker/edgarRevenue.ts'
import { releaseRevenueEvidence, withReleaseRevenue } from '../src/data/tracker/releaseRevenue.ts'
import { companyReportedEvidence, withCompanyReportedRevenue } from '../src/data/tracker/companyReported.ts'
import { projectEvents, projectSuppliers, projectEvidence } from '../src/data/tracker/factualCorrections.ts'
import type { FactualCorrectionInventories, FactualCorrectionReviewPolicyMap } from '../src/data/tracker/factualCorrections.ts'
import type { TrackerEvent } from '../src/data/tracker/events.ts'
import type { TrackerSupplier } from '../src/data/tracker/suppliers.ts'
import type { EvidenceRecord } from '../src/data/types.ts'
import { splitOnboarding } from '../src/data/tracker/graduation.ts'

function onboardingInputs(file: { suppliers: TrackerSupplier[]; evidence: EvidenceRecord[]; events: TrackerEvent[]; graduated?: Record<string, unknown> }) {
  const split = splitOnboarding(file)
  return { onboardingSupplierIds: split.heldIds, graduated: { suppliers: split.suppliers, evidence: split.evidence, events: split.events } }
}

export interface CurrentFactViews {
  handCollectedEvents: readonly TrackerEvent[]
  retainedTrackerEvents: readonly TrackerEvent[]
  trackerEvents: readonly TrackerEvent[]
  manualTrackerSuppliers: readonly TrackerSupplier[]
  trackerSuppliers: readonly TrackerSupplier[]
  handWrittenEvidenceRecords: readonly EvidenceRecord[]
  evidenceRecords: readonly EvidenceRecord[]
  evidenceById: Readonly<Record<string, EvidenceRecord>>
}

export interface DailyFactInput {
  enabled: boolean
  supplierUpdates: Record<string, Pick<Partial<TrackerSupplier>, 'headlineMetric' | 'lastRound'>>
  events: readonly TrackerEvent[]
  evidence: readonly EvidenceRecord[]
}

export interface CurrentFactInputs {
  originals: FactualCorrectionInventories
  corrections: unknown
  expectedPolicySha256: string | null
  expectedReviewPolicySha256ByGroup?: FactualCorrectionReviewPolicyMap
  daily: DailyFactInput
  filingEvents: readonly TrackerEvent[]
  filingEvidence: readonly EvidenceRecord[]
  edgarEvidence: readonly EvidenceRecord[]
  applySecRevenue: (supplier: TrackerSupplier) => TrackerSupplier
  lastChecked: string
  /** Suppliers still onboarding (D-138): collected, but nothing of theirs publishes yet. */
  onboardingSupplierIds?: readonly string[]
  /** Graduated onboarding records (D-138), appended after the reviewed originals. */
  graduated?: { suppliers: TrackerSupplier[]; evidence: EvidenceRecord[]; events: TrackerEvent[] }
}

const copy = <T>(value: T): T => structuredClone(value)

/**
 * Reconstruct the expected values independently of correctionData and daily.ts.
 * The separate SEC certification gate verifies applySecRevenue's filed values.
 */
export function expectedCurrentFacts(inputs: CurrentFactInputs): CurrentFactViews {
  const { originals, corrections, expectedPolicySha256, expectedReviewPolicySha256ByGroup, daily } = inputs
  const correctedEvents = projectEvents(originals, corrections, expectedPolicySha256, expectedReviewPolicySha256ByGroup)
  const correctedSuppliers = projectSuppliers(originals, corrections, expectedPolicySha256, expectedReviewPolicySha256ByGroup)
  const correctedEvidence = projectEvidence(originals, corrections, expectedPolicySha256, expectedReviewPolicySha256ByGroup)
  const grad = inputs.graduated ?? { suppliers: [], evidence: [], events: [] }
  const expectedSuppliers = [...correctedSuppliers, ...copy(grad.suppliers)].map((supplier) => {
    const current = copy(supplier)
    if (daily.enabled) {
      const update = daily.supplierUpdates[supplier.id]
      if (update) {
        assert.ok(Object.keys(update).every((key) => key === 'headlineMetric' || key === 'lastRound'), 'Current facts refused: unsupported daily supplier field')
        if (!supplier.edgarId && update.headlineMetric) current.headlineMetric = copy(update.headlineMetric)
        if (update.lastRound && (!supplier.lastRound || update.lastRound.date > supplier.lastRound.date)) current.lastRound = copy(update.lastRound)
      }
    }
    return inputs.applySecRevenue(current)
  })
  const held = new Set(inputs.onboardingSupplierIds ?? [])
  const dailyEventsAll = daily.enabled ? daily.events : []
  const dailyUpdatesAll = Object.entries(daily.enabled ? daily.supplierUpdates : {})
  const evidenceOf = (u: DailyFactInput['supplierUpdates'][string]) => [...(u.headlineMetric?.evidenceIds ?? []), ...(u.lastRound?.evidenceIds ?? [])]
  const keptEvidence = new Set([...dailyEventsAll.filter((e) => !held.has(e.supplierId)).flatMap((e) => e.evidenceIds),
    ...dailyUpdatesAll.filter(([sid]) => !held.has(sid)).flatMap(([, u]) => evidenceOf(u))])
  const heldEvidence = new Set([...dailyEventsAll.filter((e) => held.has(e.supplierId)).flatMap((e) => e.evidenceIds),
    ...dailyUpdatesAll.filter(([sid]) => held.has(sid)).flatMap(([, u]) => evidenceOf(u))].filter((id) => !keptEvidence.has(id)))
  const retained = [...correctedEvents, ...copy(grad.events), ...copy(inputs.filingEvents), ...copy(dailyEventsAll.filter((e) => !held.has(e.supplierId)))]
  const end = Date.parse(`${inputs.lastChecked}T00:00:00Z`)
  assert.ok(Number.isFinite(end), 'Current facts refused: invalid event window')
  const evidence = [...correctedEvidence, ...copy(grad.evidence), ...copy(inputs.edgarEvidence), ...copy(inputs.filingEvidence), ...copy(daily.enabled ? daily.evidence.filter((record) => !heldEvidence.has(record.id)) : [])]
  return {
    handCollectedEvents: copy(originals.events),
    retainedTrackerEvents: retained,
    trackerEvents: retained.filter((event) => {
      const date = Date.parse(`${event.date}T00:00:00Z`)
      return date >= end - 365 * 86400000 && date <= end
    }),
    manualTrackerSuppliers: copy(originals.suppliers),
    trackerSuppliers: expectedSuppliers,
    handWrittenEvidenceRecords: copy(originals.evidence),
    evidenceRecords: evidence,
    evidenceById: Object.fromEntries(evidence.map((record) => [record.id, record])),
  }
}

/** Exact array order and every exported record must match; original objects are checked too. */
export function assertCurrentFacts(actual: CurrentFactViews, expected: CurrentFactViews): void {
  for (const key of Object.keys(expected) as Array<keyof CurrentFactViews>) {
    assert.deepStrictEqual(actual[key], expected[key], `Current facts refused: ${key} differs from the admitted projection and generated overlays`)
  }
}

/** Parse fresh bytes rather than sharing the JSON module objects used by application imports. */
export function loadCurrentFactInputs(web = resolve(dirname(fileURLToPath(import.meta.url)), '..')): CurrentFactInputs {
  const read = <T>(path: string): T => JSON.parse(readFileSync(resolve(web, path), 'utf8')) as T
  const policy = read<{ policySha256: string; reviewPolicySha256ByGroup: FactualCorrectionReviewPolicyMap }>('src/data/tracker/factualCorrectionPolicy.json')
  return {
    originals: read<FactualCorrectionInventories>('src/data/tracker/originals.json'),
    corrections: read<unknown>('src/data/generated/factualCorrections.json'),
    expectedPolicySha256: policy.policySha256,
    expectedReviewPolicySha256ByGroup: policy.reviewPolicySha256ByGroup,
    daily: read<DailyFactInput>('src/data/generated/dailyMarket.json'),
    filingEvents: read<TrackerEvent[]>('src/data/generated/filingEvents.json'),
    filingEvidence: read<EvidenceRecord[]>('src/data/generated/filingEvidence.json'),
    // 6-K results-release revenue (SEC-080) is company-reported and follows the SEC overlay.
    // Company-reported quarters of non-SEC filers (IL-012) follow, in their reporting currency.
    edgarEvidence: copy([...edgarRevenueEvidence, ...releaseRevenueEvidence, ...companyReportedEvidence]),
    applySecRevenue: (s) => withCompanyReportedRevenue(withReleaseRevenue(withEdgarRevenue(s))),
    lastChecked: runStatus.lastChecked,
    ...onboardingInputs(read<{ suppliers: TrackerSupplier[]; evidence: EvidenceRecord[]; events: TrackerEvent[]; graduated?: Record<string, unknown> }>('src/data/tracker/onboarding.json')),
  }
}

export function actualCurrentFacts(): CurrentFactViews {
  return { handCollectedEvents, retainedTrackerEvents, trackerEvents, manualTrackerSuppliers, trackerSuppliers, handWrittenEvidenceRecords, evidenceRecords, evidenceById }
}

export function verifyCurrentFacts(): void {
  assertCurrentFacts(actualCurrentFacts(), expectedCurrentFacts(loadCurrentFactInputs()))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    verifyCurrentFacts()
    console.log('Current facts verified: original histories and all exported event, supplier and evidence views match.')
  } catch (error) {
    console.error(error instanceof Error ? error.message : 'Current facts verification failed')
    process.exitCode = 2
  }
}
