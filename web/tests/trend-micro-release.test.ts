import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { filingText } from '../scripts/sec-verify/debt-excerpt.mjs'

// IL-012: the retained Trend Micro Q3 2026 release and the figures read from it.
const dir = new URL('./fixtures/trend-micro-release/', import.meta.url)
const raw = gunzipSync(readFileSync(new URL('2026-11-12-q3-2026.html.gz', dir)))
const body = readFileSync(new URL('2026-11-12-q3-2026.txt', dir), 'utf8')

test('the retained bytes are the page that was fetched', () => {
  assert.equal(raw.length, 398206)
  assert.equal(createHash('sha256').update(raw).digest('hex'), '94a6ae8c788e452c300bcf293ef20e3fe46e8a1ff1082690a594d61e528cd554')
  assert.ok(filingText(raw.toString('utf8')).includes(body), 'the text fixture is an unedited slice of the page')
})

test('period, currency, revenue and growth as the release states them', () => {
  const flat = body.replace(/\s+/g, ' ')
  assert.match(flat, /reported a 9% year-over-year increase in consolidated net sales for the third quarter ended September 30, 2026\./)
  assert.match(flat, /Consolidated net sales were ¥75\.3 billion\./)
  assert.match(flat, /TOKYO , Nov\. 12, 2026/)
  assert.doesNotMatch(flat, /net sales (?:were|of) US\$/i, 'net sales are stated in yen only')
  assert.match(flat, /ARR is reported at a constant exchange rate of ¥155\.95 per US\$1/)
})
