// Additive roster transition (D-138, SEC-083). Mirrors web/scripts/pipeline/roster_transition.py.
// A snapshot produced under the base contract J stays valid after J's reviewed
// additive successor lands, because removing the declared additions from the
// current contract must give back J byte for byte.
import { existsSync, readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'

const canonical = x => Array.isArray(x) ? '[' + x.map(canonical).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canonical(x[k])).join(',') + '}' : JSON.stringify(x)
const hash = x => createHash('sha256').update(canonical(x)).digest('hex')
const MODEL_BUDGET_KEYS = new Set(['maxCallsPerRun', 'maxDocumentsPerRun'])
const demand = (condition, message) => { if (!condition) throw new Error(message) }

export function invertRoster(contract, transition) {
  const suppliers = new Set(transition.addedSuppliers), sources = new Set(transition.addedSources)
  const appended = transition.appendedSourceIds
  const base = JSON.parse(JSON.stringify(contract))
  if (transition.kind === 'roster_and_rss_date_transition') {
    const ids = transition.rssDateModeSourceIds
    const rss = base.sources.filter(s => s.kind === 'rss')
    demand(Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length &&
      ids.length === rss.length && rss.every(s => ids.includes(s.id)), 'RSS_DATE_TRANSITION_INVENTORY_DIFFERS')
    demand(base.sources.every(s => ids.includes(s.id) ? s.rssDateMode === 'publication-date-v1' :
      !Object.hasOwn(s, 'rssDateMode')), 'RSS_DATE_TRANSITION_MODE_DIFFERS')
    for (const s of rss) delete s.rssDateMode
  } else {
    demand(transition.kind === 'additive_roster_transition' && !Object.hasOwn(transition, 'rssDateModeSourceIds'),
      'RSS_DATE_TRANSITION_KIND_DIFFERS')
  }
  demand([...suppliers].every(id => contract.suppliers.some(s => s.id === id)) &&
    [...sources].every(id => contract.sources.some(s => s.id === id)), 'ROSTER_TRANSITION_ADDITION_MISSING')
  base.suppliers = base.suppliers.filter(s => !suppliers.has(s.id))
  base.sources = base.sources.filter(s => !sources.has(s.id))
  for (const supplier of base.suppliers) {
    const ids = appended[supplier.id]
    if (!ids) continue
    demand(ids.every(id => sources.has(id)) && canonical(supplier.sourceIds.slice(-ids.length)) === canonical(ids), 'ROSTER_TRANSITION_APPEND_ORDER_DIFFERS')
    supplier.sourceIds = supplier.sourceIds.slice(0, -ids.length)
  }
  // D-148: declared daily AI budget changes; inversion restores the base values.
  for (const [key, change] of Object.entries(transition.modelChanges ?? {})) {
    demand(MODEL_BUDGET_KEYS.has(key) && Number.isInteger(change.base) && change.base > 0 &&
      contract.model[key] === change.activated, 'ROSTER_TRANSITION_MODEL_CHANGE_DIFFERS')
    base.model[key] = change.base
  }
  return base
}

/** The base contract when `current` is the declared successor of `wanted`, else null. */
export function rosterBaseFor(web, current, wanted) {
  const path = resolve(web, '../contracts/roster-transition.json')
  if (!existsSync(path)) return null
  const transition = JSON.parse(readFileSync(path, 'utf8'))
  if (!['additive_roster_transition', 'roster_and_rss_date_transition'].includes(transition.kind) || transition.baseContractSha256 !== wanted ||
    transition.activatedContractSha256 !== hash(current)) return null
  const base = invertRoster(current, transition)
  demand(hash(base) === wanted, 'ROSTER_TRANSITION_INVERSE_DIFFERS')
  return base
}

/** The J base of the repository's current contract (J itself when no successor is declared). */
export function repoBaseContract(web) {
  const current = JSON.parse(readFileSync(resolve(web, '../contracts/market.json'), 'utf8'))
  const path = resolve(web, '../contracts/roster-transition.json')
  if (!existsSync(path)) return current
  const transition = JSON.parse(readFileSync(path, 'utf8'))
  return hash(current) === transition.baseContractSha256 ? current : (rosterBaseFor(web, current, transition.baseContractSha256) ?? current)
}
