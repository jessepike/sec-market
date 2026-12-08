import { test } from 'node:test'
import assert from 'node:assert/strict'
import { freshnessGroups, reasonText } from '../src/data/tracker/sourceFreshness'

const src = (over: Record<string, unknown>) => ({ supplierId: 'acme', family: 'official_announcements', method: 'rss', registration: 'verified',
  lastCheckedAt: '2026-12-08T06:00:00Z', intakeOutcome: 'checked', intakeErrorCode: null, ...over })

test('counts registered sources only and groups families', () => {
  const groups = freshnessGroups([
    src({}),
    src({ family: 'release_distribution', intakeOutcome: 'blocked', intakeErrorCode: 'HTTP_403', lastCheckedAt: '2026-12-08T07:00:00Z' }),
    src({ family: 'independent_reporting', method: 'missing_binding', registration: 'missing', intakeOutcome: 'not_checked', intakeErrorCode: 'NO_REGISTERED_DISCOVERY_SOURCE' }),
    src({ family: 'regulatory_filings', method: 'sec_facts', lastCheckedAt: '2026-12-08T05:00:00Z' }),
  ], new Set())
  assert.deepEqual(groups.map(g => g.id), ['sec', 'company'])
  const company = groups.find(g => g.id === 'company')!
  assert.equal(company.registered, 2)
  assert.equal(company.read, 1)
  assert.equal(company.lastReadAt, '2026-12-08T06:00:00Z', 'a failed read is not a fresh read')
  assert.deepEqual(company.reasons, [{ text: 'the site blocked automated reading', count: 1 }])
})

test('companies still onboarding are left out', () => {
  assert.deepEqual(freshnessGroups([src({ supplierId: 'new-co' })], new Set(['new-co'])), [])
})

test('reasons never show a status code, URL or internal code', () => {
  for (const code of ['HTTP_403', 'HTTP_429', 'HTTP_404', 'HTTP_302', 'HTTP_503', 'SOURCE_BINDING_UNVERIFIED', 'POLICY_CHANGED_RECHECK_REQUIRED', 'Unapproved source/redirect host', 'Q4_INDEX_INCOMPLETE:X', null]) {
    const text = reasonText(code, 'failed')
    assert.doesNotMatch(text, /HTTP|_|\/|\d/)
  }
})
