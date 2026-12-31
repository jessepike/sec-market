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
const notice = { supplierId: 'varonis', form: '25-NSE', filed: '2026-12-28', accession: '0001354457-26-001222' }
const priorContract = '0d751c1fbede53eb59691646a3ad3d9736cdb52fd39046db834c91ca8179dac3'

function restoreCohort(base, transition) {
  if (!Object.hasOwn(transition, 'secDelisting')) return
  demand(canonical(transition.secDelisting) === canonical(notice) &&
    hash(base.certifiedCohorts) === '3694af2eeb6e6396dc044a530b1acdd140c3582ec15dc8d48396fcac6c984ce9', 'ROSTER_DELISTING_DIFFERS')
  base.certifiedCohorts[0].supplierIds.splice(14, 0, 'varonis')
  demand(hash(base.certifiedCohorts) === '623b86f973e29a8a8273a6d633704019a3bb82e368e2cbd574a2e4138ff3a4dc', 'ROSTER_DELISTING_INVERSE_DIFFERS')
}

export function invertRoster(contract, transition) {
  const suppliers = new Set(transition.addedSuppliers), sources = new Set(transition.addedSources)
  const appended = transition.appendedSourceIds
  const base = JSON.parse(JSON.stringify(contract))
  restoreCohort(base, transition)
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
  if (transition.kind !== 'additive_roster_transition' ||
    transition.activatedContractSha256 !== hash(current)) return null
  // The last accepted snapshot keeps its actual date, hash and 16-company
  // policy. A cohort-only inverse must reproduce that exact contract.
  if (wanted === priorContract && transition.secDelisting) {
    const prior = structuredClone(current)
    restoreCohort(prior, transition)
    demand(hash(prior) === priorContract, 'ROSTER_DELISTING_CONTRACT_DIFFERS')
    return prior
  }
  if (transition.baseContractSha256 !== wanted) return null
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
