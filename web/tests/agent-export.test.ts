/**
 * Agent-facing Markdown and llms.txt (D-139, agent readiness 2026-12-05).
 * Built from the live site data, the same way generate-agent.ts writes them.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  MARKDOWN_PAGE_BUDGET,
  dataFiles,
  dataPageMarkdown,
  eventsJsonPayload,
  eventsMarkdown,
  llmsTxt,
  notFoundMarkdown,
  suppliersMarkdown,
  trackerJsonPayload,
  trackerMarkdown,
} from '../src/data/agentExport.ts'
import { companyIds, companyMarkdown, companyView } from '../src/data/companyPages.ts'
import { evidenceById } from '../src/data/evidence.ts'
import { HOME_KEYWORDS, HOME_TITLE, SITE_URL } from '../src/data/meta.ts'
import { runStatus } from '../src/data/runStatus.ts'
import { isCertifiedEvent } from '../src/data/tracker/certification.ts'
import { trackerDomains } from '../src/data/tracker/domains.ts'
import { trackerEvents } from '../src/data/tracker/events.ts'
import { trackerSuppliers } from '../src/data/tracker/suppliers.ts'

const tracker = trackerJsonPayload(trackerSuppliers, trackerDomains, evidenceById, runStatus)
const events = eventsJsonPayload(trackerEvents, trackerSuppliers, evidenceById, runStatus, isCertifiedEvent)
const index = trackerMarkdown(tracker, events)
const suppliers = suppliersMarkdown(tracker)
const eventsMd = eventsMarkdown(tracker, events)
const llms = llmsTxt(tracker, events.events.length)

describe('Markdown page budget', () => {
  const pages: [string, string][] = [
    ['/index.md', index],
    ['/suppliers.md', suppliers],
    ['/events.md', eventsMd],
    ['/data/index.md', dataPageMarkdown(tracker)],
    ['/llms.txt', llms],
    ...companyIds.map((id): [string, string] => [`/companies/${id}/index.md`, companyMarkdown(companyView(id)!)]),
  ]
  for (const [path, body] of pages) {
    it(`${path} stays under ${MARKDOWN_PAGE_BUDGET} characters`, () => {
      assert.ok(body.length < MARKDOWN_PAGE_BUDGET, `${path} is ${body.length} characters`)
    })
  }
  it('the front page index stays small enough to leave room for growth', () => {
    assert.ok(index.length < MARKDOWN_PAGE_BUDGET / 2, `index.md is ${index.length} characters`)
  })
})

describe('split Markdown keeps every value', () => {
  it('suppliers.md has one line per figure and a heading per supplier', () => {
    assert.equal(suppliers.split('\n').filter((l) => /^- .+\. Source: /.test(l)).length, tracker.figures.length)
    for (const s of tracker.suppliers) assert.ok(suppliers.includes(`## ${s.name}\n`), s.name)
  })
  it('events.md has one row per event', () => {
    assert.equal(eventsMd.split('\n').filter((l) => /^\| \d{4}-\d{2}-\d{2} \|/.test(l)).length, events.events.length)
  })
  it('index.md links every supplier page as Markdown and both focused pages', () => {
    for (const s of tracker.suppliers) assert.ok(index.includes(`](${s.pageUrl}index.md)`), s.name)
    assert.ok(index.includes(`${SITE_URL}/suppliers.md`))
    assert.ok(index.includes(`${SITE_URL}/events.md`))
  })
  it('every company page path matches the release routing pattern for Markdown negotiation', () => {
    for (const s of tracker.suppliers) assert.match(s.pageUrl, /^https:\/\/securitymarketpulse\.com\/companies\/[a-z0-9-]+\/$/)
  })
  it('the data page and llms.txt list the focused pages', () => {
    const paths = dataFiles.map((f) => f.path)
    assert.ok(paths.includes('/suppliers.md') && paths.includes('/events.md'))
    assert.ok(llms.includes(`(${SITE_URL}/suppliers.md)`) && llms.includes(`(${SITE_URL}/events.md)`))
  })
})

describe('llms.txt guidance', () => {
  it('keeps the llmstxt.org shape: H1, blockquote summary, then H2 sections', () => {
    const lines = llms.split('\n')
    assert.match(lines[0], /^# \S/)
    assert.match(lines[2], /^> \S/)
    assert.equal(lines.filter((l) => l.startsWith('# ')).length, 1)
  })
  it('has a when-to-use section with specific jobs and limits', () => {
    const section = llms.split('## When to use this site')[1]?.split('\n## ')[0] ?? ''
    assert.ok(section.includes('Use it when a task needs:'))
    assert.ok(section.includes('Do not use it for:'))
    assert.ok(section.split('\n').filter((l) => l.startsWith('- ')).length >= 6)
  })
  it('says how an agent should call the site', () => {
    const section = llms.split('## How to call it')[1]?.split('\n## ')[0] ?? ''
    assert.ok(section.includes('/companies/<company>/data.json'))
    assert.ok(section.includes('Accept: text/markdown'))
  })
})

describe('Markdown 404 body', () => {
  const body = notFoundMarkdown()
  it('explains the error in more than 20 characters and links the guide and sitemap', () => {
    assert.ok(body.replace(/\s+/g, ' ').length > 20)
    assert.match(body, /^# Page not found/)
    assert.ok(body.includes(`${SITE_URL}/llms.txt`) && body.includes(`${SITE_URL}/sitemap.xml`))
  })
})

describe('front page product terms', () => {
  it('the title names the brand with what it is, in plain punctuation', () => {
    assert.ok(HOME_TITLE.startsWith('Security Market Pulse: '))
    assert.ok(HOME_TITLE.includes('security market tracker'))
    assert.ok(!HOME_TITLE.includes('—'))
  })
  it('the most specific keyword comes first and is in the title', () => {
    assert.equal(HOME_KEYWORDS[0], 'security market tracker')
  })
})
