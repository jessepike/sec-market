// Used only by the independent release gate's SEC refresh/certification commands.
// The collector's archived responses are verified again, with their actual ages.
// It also serves the archived PR Newswire release pages of registered release sources
// (gate.py release_pages, SEC-080) and the archived Federal Reserve H.10 yen table (D-168);
// every other request is held.
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const FED_H10_JPY_URL = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm'
const manifest = JSON.parse(readFileSync(process.env.SMP_SEC_CACHE_MANIFEST, 'utf8'))
globalThis.fetch = async input => {
  const url = typeof input === 'string' ? input : input.url
  const page = url.startsWith('https://www.prnewswire.com/') || url === FED_H10_JPY_URL ? manifest.releasePages?.[url] : undefined
  const item = page ?? manifest.sources[url]
  if (!item || !(page || url.startsWith('https://data.sec.gov/') || url.startsWith('https://www.sec.gov/Archives/'))) throw new Error('Unarchived SEC request held by release gate')
  // replayAt is set only by a gate rehearsal replaying an earlier collection.
  const at = manifest.replayAt ? Date.parse(manifest.replayAt) : Date.now()
  const age = (at - Date.parse(item.checkedAt)) / 3600000
  // A release article is a fixed document: its hash proves it, whenever it was fetched. The rate
  // table's reader checks that each quarter it uses is complete, so its age does not matter either.
  if (!Number.isFinite(age) || age < -5/60 || (!page?.document && !page?.rates && age > manifest.overdueHours)) throw new Error('Archived SEC check is stale or future dated')
  const bytes = readFileSync(item.path)
  if (createHash('sha256').update(bytes).digest('hex') !== item.sha256) throw new Error('Archived SEC response hash mismatch')
  return new Response(bytes, { status: 200, headers: { 'content-type': item.contentType, 'x-smp-source-checked-at': item.checkedAt } })
}
