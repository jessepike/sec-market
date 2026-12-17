import { test } from 'node:test'
import assert from 'node:assert/strict'
import { diagnose, plan, doctor, observe } from './doctor.js'

// Replays of the real Nov 10-12 2026 runs (times from the Actions run list).
// A run that finishes after the replay time is shown as still running.
const T = s => Date.parse(s)
const M = 'aa4b7d5'
const runs = {
  collect: [
    // [id, event, title, created, jobStarted, jobDone, conclusion]
    [10, 'workflow_dispatch', 'daily timer collection', '2026-11-10T05:17:38Z', '2026-11-10T05:18:30Z', '2026-11-10T05:50:00Z', 'success'],
    [11, 'workflow_dispatch', 'daily timer collection', '2026-11-11T05:17:38Z', '2026-11-11T05:18:30Z', '2026-11-11T06:03:30Z', 'cancelled'],
    [12, 'schedule', 'bounded subscription collector', '2026-11-11T12:44:56Z', '2026-11-11T12:45:40Z', '2026-11-11T13:20:40Z', 'success'],
    [13, 'workflow_dispatch', 'daily timer collection', '2026-11-12T05:17:38Z', '2026-11-12T05:18:30Z', '2026-11-12T06:04:10Z', 'cancelled'],
    [14, 'schedule', 'bounded subscription collector', '2026-11-12T13:47:52Z', '2026-11-12T13:48:30Z', '2026-11-12T14:26:40Z', 'success'],
  ],
  gate: [
    // [id, created, done, conclusion, sha]
    [20, '2026-11-10T05:54:28Z', '2026-11-10T06:51:18Z', 'success', '398b9db'],
    [21, '2026-11-11T13:26:25Z', '2026-11-11T13:47:01Z', 'failure', '1cca665'],
    [22, '2026-11-12T14:33:49Z', '2026-11-12T15:03:41Z', 'failure', '1cca665'],
    [23, '2026-11-12T17:56:56Z', '2026-11-12T18:14:08Z', 'failure', '038472c'],
  ],
  pub: [
    // [id, event, created, done, conclusion]
    [30, 'workflow_run', '2026-11-10T05:48:06Z', '2026-11-10T06:51:17Z', 'success'],
    [31, 'workflow_run', '2026-11-11T13:20:56Z', '2026-11-11T13:28:47Z', 'success'],
    [32, 'workflow_dispatch', '2026-11-11T13:50:50Z', '2026-11-11T13:55:44Z', 'failure'],
    [33, 'workflow_run', '2026-11-12T14:26:59Z', '2026-11-12T14:36:18Z', 'success'],
    [34, 'workflow_dispatch', '2026-11-12T15:10:51Z', '2026-11-12T15:19:22Z', 'failure'],
    [35, 'workflow_dispatch', '2026-11-12T17:50:50Z', '2026-11-12T17:59:29Z', 'success'],
    ...Array.from({ length: 9 }, (_, i) => [40 + i, 'workflow_dispatch', new Date(T('2026-11-12T20:00:50Z') + i * 600000).toISOString(),
      new Date(T('2026-11-12T20:08:50Z') + i * 600000).toISOString(), 'failure']),
  ],
}
const LIVE = '2026-11-10T05:18:30Z' // The Nov 10 collection stayed live through Nov 12.

function at(now, { live = LIVE, mainSha = '1cca665', loginExpired = false, extra = {} } = {}) {
  const n = T(now)
  const state = (created, done) => T(created) > n ? null : T(done) > n ? 'running' : 'done'
  const collections = runs.collect.concat(extra.collect || []).filter(r => state(r[3], r[5]))
    .map(([id, event, title, created, s, d, c]) => {
      const fin = T(d) <= n
      return { id, url: `run/${id}`, event, title, created, status: fin ? 'completed' : 'in_progress', conclusion: fin ? c : null,
        job: { status: fin ? 'completed' : 'in_progress', conclusion: fin ? c : null, started: s, completed: fin ? d : null } }
    }).reverse()
  const gates = runs.gate.filter(r => state(r[1], r[2])).map(([id, created, done, c, sha]) => {
    const fin = T(done) <= n
    return { id, url: `gate/${id}`, created, updated: fin ? done : created, status: fin ? 'completed' : 'in_progress', conclusion: fin ? c : null, sha }
  }).reverse()
  const pubs = runs.pub.concat(extra.pub || []).filter(r => state(r[2], r[3])).map(([id, event, created, done, c]) => {
    const fin = T(done) <= n
    return { id, url: `pub/${id}`, event, created, updated: fin ? done : created, status: fin ? 'completed' : 'in_progress', conclusion: fin ? c : null }
  }).reverse()
  return { now: n, liveAt: live && T(live), mainSha, collections, loginExpired, gates, pubs }
}
const codes = d => d.findings.map(f => f.code)

test('Nov 10 after the release: OK', () => {
  const d = diagnose(at('2026-11-10T08:00:00Z', { mainSha: '398b9db' }))
  assert.equal(d.code, 'OK')
  assert.deepEqual(codes(d), [])
})

test('Nov 11 06:10: the 05:17 collection timed out, so start one more collection', () => {
  const obs = at('2026-11-11T06:10:00Z', { live: LIVE })
  const d = diagnose(obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.deepEqual(codes(d), ['COLLECT_TIMEOUT'])
  const p = plan(d.findings[0], obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.equal(p.step, 'collect')
  assert.equal(p.escalate, 'none')
})

test('a second timeout the same day stops retrying and hands to repair', () => {
  const extra = { collect: [[15, 'workflow_dispatch', 'daily timer collection', '2026-11-11T06:10:30Z', '2026-11-11T06:11:00Z', '2026-11-11T06:56:00Z', 'cancelled']] }
  const obs = at('2026-11-11T07:00:00Z', { extra })
  const d = diagnose(obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.deepEqual(codes(d), ['COLLECT_TIMEOUT'])
  const p = plan(d.findings[0], obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.equal(p.step, 'none')
  assert.equal(p.escalate, 'repair')
})

test('Nov 11 14:00: the gate failed on unchanged code, so repair, not retry', () => {
  const d = diagnose(at('2026-11-11T14:00:00Z'))
  assert.deepEqual(codes(d), ['GATE_FAILED'])
  assert.equal(plan(d.findings[0], at('2026-11-11T14:00:00Z')).escalate, 'repair')
})

test('Nov 12 06:10: timed out again (retry and ask for a fix) and the gate failure still needs repair', () => {
  const obs = at('2026-11-12T06:10:00Z')
  const d = diagnose(obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.deepEqual(codes(d), ['COLLECT_TIMEOUT', 'GATE_FAILED'])
  const p = plan(d.findings[0], obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.equal(p.step, 'collect')
  assert.equal(p.escalate, 'repair', 'two timeouts in a row need a fix, not only a retry')
})

test('Nov 12 21:40: the fix on main gets its own attempts the same day; the looping publisher is flagged', () => {
  const obs = at('2026-11-12T21:40:00Z', { mainSha: M })
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['PUBLISH_STORM', 'GATE_BUDGET_USED'])
  assert.equal(d.findings[1].retryReady, true)
  // The loop's runs are recent, so the doctor does not add another start.
  assert.equal(plan(d.findings[1], obs).step, 'none')
  // Without the loop, the doctor starts the publisher once for the fixed code.
  obs.pubs = obs.pubs.filter(p => !/^4\d$/.test(String(p.id)))
  const calm = diagnose(obs)
  assert.deepEqual(codes(calm), ['GATE_BUDGET_USED'])
  assert.equal(plan(calm.findings[0], obs).step, 'publish')
})

test('two attempts on main\'s own code wait for 00:05 UTC; four in a day wait whatever the code', () => {
  const obs = at('2026-11-12T21:40:00Z', { mainSha: '038472c' })
  obs.pubs = obs.pubs.filter(p => !/^4\d$/.test(String(p.id)))
  obs.gates.unshift({ id: 24, url: 'gate/24', created: '2026-11-12T19:00:00Z', updated: '2026-11-12T19:20:00Z', status: 'completed', conclusion: 'failure', sha: '038472c' })
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['GATE_FAILED'], 'same code as the failed gate needs a fix')
  obs.mainSha = M
  obs.gates.unshift({ id: 25, url: 'gate/25', created: '2026-11-12T20:00:00Z', updated: '2026-11-12T20:20:00Z', status: 'completed', conclusion: 'failure', sha: 'other' })
  const total = diagnose(obs)
  assert.match(plan(total.findings[0], obs).why, /2026-11-13T00:05:00Z/)
})

test('Nov 13 00:10: the budget has reset and main has the fix, so start the publisher once', () => {
  const obs = at('2026-11-13T00:10:00Z', { mainSha: M })
  obs.pubs = obs.pubs.filter(p => !/^4\d$/.test(String(p.id))) // the loop is fixed by then
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['GATE_BUDGET_USED'])
  assert.equal(plan(d.findings[0], obs).step, 'publish')
  // Once started, the next tick does not start it again.
  obs.pubs.unshift({ id: 99, event: 'workflow_dispatch', created: '2026-11-13T00:10:30Z', status: 'in_progress' })
  assert.equal(diagnose(obs).code, 'WAITING')
})

test('no collection by 06:00 UTC starts one', () => {
  const obs = at('2026-11-10T06:30:00Z', { mainSha: '398b9db' })
  obs.collections = obs.collections.filter(c => !c.created.startsWith('2026-11-10'))
  obs.gates = []; obs.pubs = []
  obs.liveAt = T('2026-11-09T05:30:00Z')
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['NO_COLLECTION'])
  assert.equal(plan(d.findings[0], obs).step, 'collect')
})

test('an expired login goes to the owner and is never retried', () => {
  const obs = at('2026-11-10T08:00:00Z', { mainSha: '398b9db', loginExpired: true })
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['LOGIN_EXPIRED'])
  assert.equal(plan(d.findings[0], obs).escalate, 'owner')
})

test('dry run reads but never dispatches', async () => {
  const obs = at('2026-11-11T06:10:00Z')
  const writes = []
  const gh = async (path, init = {}) => {
    if (init.method) { writes.push(path); return null }
    const key = path.split('?')[0]
    if (key.endsWith('/workflows/c.yml/runs')) return { workflow_runs: obs.collections.map(c => ({ id: c.id, html_url: c.url, event: c.event, display_title: c.title, created_at: c.created, status: c.status, conclusion: c.conclusion })) }
    const job = /runs\/(\d+)\/jobs/.exec(key)
    if (job) { const c = obs.collections.find(x => String(x.id) === job[1]); return { jobs: [{ id: c.id, name: 'collect-and-reconcile', status: c.job.status, conclusion: c.job.conclusion, started_at: c.job.started, completed_at: c.job.completed }] } }
    if (key.includes('/annotations')) return []
    if (key.includes('market-release-gate.yml')) return { workflow_runs: obs.gates.map(g => ({ ...g, html_url: g.url, created_at: g.created, updated_at: g.updated, head_sha: g.sha })) }
    if (key.includes('subscription-publisher.yml')) return { workflow_runs: obs.pubs.map(p => ({ ...p, html_url: p.url, created_at: p.created, updated_at: p.updated })) }
    if (key.includes('/check-runs')) return { check_runs: [{ head_sha: '1cca665' }] }
    if (key.includes('web.yml')) return { workflow_runs: [{ conclusion: 'failure', head_sha: '05776ca', html_url: 'ci/1', created_at: '2026-11-11T08:49:51Z' }] }
    throw new Error('unrouted ' + key)
  }
  const fetcher = async () => ({ ok: true, json: async () => ({ checkedAt: LIVE }) })
  const cfg = { GITHUB_REPO: 'o/r', WORKFLOW_FILE: 'c.yml', REF: 'main', DATA_URL: 'https://site.test/d.json', COLLECT_LIMIT_MINUTES: 45, DOCTOR_DRY_RUN: 'true' }
  const r = await doctor(cfg, gh, fetcher, T('2026-11-11T06:10:00Z'))
  assert.deepEqual(r.findings.map(f => f.code), ['COLLECT_TIMEOUT', 'PREVIEW_RED'])
  assert.equal(r.findings[0].plan.step, 'collect')
  assert.equal(r.findings[1].plan.escalate, 'repair')
  assert.deepEqual(writes, [])
})

test('a red preview is handed to repair before it is promoted (Nov 11-13)', () => {
  const obs = at('2026-11-11T09:30:00Z')
  obs.previewCi = { url: 'ci/1', conclusion: 'failure', sha: '05776ca' }
  const d = diagnose(obs, { COLLECT_LIMIT_MINUTES: 45 })
  assert.ok(codes(d).includes('PREVIEW_RED'))
  assert.equal(plan(d.findings.find(f => f.code === 'PREVIEW_RED'), obs).escalate, 'repair')
  obs.previewCi.conclusion = 'success'
  assert.ok(!codes(diagnose(obs, { COLLECT_LIMIT_MINUTES: 45 })).includes('PREVIEW_RED'))
})

test('a failed gate rehearsal on preview counts as a red preview even when web CI is green', async () => {
  const gh = async path => {
    const key = path.split('?')[0]
    if (key.includes('web.yml')) return { workflow_runs: [{ conclusion: 'success', head_sha: 'abc1234', html_url: 'ci/web' }] }
    if (key.includes('market-gate-rehearsal.yml')) return { workflow_runs: [{ conclusion: 'failure', head_sha: 'abc1234', html_url: 'ci/rehearsal' }] }
    if (key.includes('/check-runs')) return { check_runs: [{ head_sha: 'main123' }] }
    return { workflow_runs: [] }
  }
  const fetcher = async () => ({ ok: true, json: async () => ({ checkedAt: '2026-11-13T16:37:41Z' }) })
  const cfg = { GITHUB_REPO: 'o/r', WORKFLOW_FILE: 'c.yml', REF: 'main', DATA_URL: 'https://site.test/d.json' }
  const obs = await observe(cfg, gh, fetcher, T('2026-11-13T18:00:00Z'))
  assert.equal(obs.previewCi.workflow, 'market-gate-rehearsal.yml')
  const d = diagnose(obs, cfg)
  assert.ok(codes(d).includes('PREVIEW_RED'))
  assert.ok(d.facts.some(f => f.includes('market-gate-rehearsal.yml')))
})

test('a sign-in after the flagged collection clears the expired login (Nov 13)', async () => {
  const flagged = { id: 7, html_url: 'run/7', event: 'workflow_dispatch', display_title: 'daily timer collection', created_at: '2026-11-13T05:17:56Z', status: 'completed', conclusion: 'success' }
  const route = renewedAt => async path => {
    const key = path.split('?')[0]
    if (key.endsWith('/workflows/c.yml/runs')) return { workflow_runs: [flagged] }
    if (key.includes('/runs/7/jobs')) return { jobs: [{ id: 70, name: 'collect-and-reconcile', status: 'completed', conclusion: 'success', started_at: '2026-11-13T05:18:30Z', completed_at: '2026-11-13T06:30:00Z' }] }
    if (key.includes('/annotations')) return [{ title: 'chatgpt-login', message: 'CHATGPT_SIGN_IN_AGAIN' }]
    if (key.includes('subscription-account-bootstrap.yml')) return { workflow_runs: renewedAt ? [{ updated_at: renewedAt }] : [] }
    if (key.includes('/check-runs')) return { check_runs: [{ head_sha: 'main123' }] }
    return { workflow_runs: [] }
  }
  const fetcher = async () => ({ ok: true, json: async () => ({ checkedAt: '2026-11-13T16:37:41Z' }) })
  const cfg = { GITHUB_REPO: 'o/r', WORKFLOW_FILE: 'c.yml', REF: 'main', DATA_URL: 'https://site.test/d.json' }
  assert.equal((await observe(cfg, route(null), fetcher, T('2026-11-14T00:38:00Z'))).loginExpired, true)
  assert.equal((await observe(cfg, route('2026-11-13T16:21:00Z'), fetcher, T('2026-11-14T00:38:00Z'))).loginExpired, false)
  assert.equal((await observe(cfg, route('2026-11-13T04:00:00Z'), fetcher, T('2026-11-14T00:38:00Z'))).loginExpired, true)
})

const previewObserve = async runsByFile => {
  const gh = async path => {
    for (const [file, list] of Object.entries(runsByFile)) if (path.includes(file)) return { workflow_runs: list }
    if (path.includes('/check-runs')) return { check_runs: [{ head_sha: 'main123' }] }
    return { workflow_runs: [] }
  }
  const cfg = { GITHUB_REPO: 'o/r', WORKFLOW_FILE: 'c.yml', REF: 'main', DATA_URL: 'https://site.test/d.json' }
  return observe(cfg, gh, async () => ({ ok: true, json: async () => ({}) }), T('2026-11-30T22:00:00Z'))
}
const wf = (status, conclusion, sha) => ({ status, conclusion, head_sha: sha, html_url: 'r/' + sha })

test('Nov 30: a rehearsal that hit its time limit (reported as cancelled) is red, not skipped for an older green one', async () => {
  const obs = await previewObserve({ 'web.yml': [wf('completed', 'success', '8e24920')],
    'market-gate-rehearsal.yml': [wf('completed', 'cancelled', '8e24920'), wf('completed', 'cancelled', '03323f4'), wf('completed', 'success', '1c4e35c')] })
  assert.equal(obs.previewCi.conclusion, 'cancelled')
  assert.ok(codes(diagnose(obs, {})).includes('PREVIEW_RED'))
})

test('a run replaced by a newer one is passed over while the newer one runs', async () => {
  const obs = await previewObserve({ 'web.yml': [wf('completed', 'success', 'b')],
    'market-gate-rehearsal.yml': [wf('in_progress', null, 'b'), wf('completed', 'cancelled', 'a'), wf('completed', 'success', '0')] })
  assert.equal(obs.previewCi.conclusion, 'success')
})

test('a publisher that fails after a passed gate is retried once, then handed to repair', () => {
  const extra = { collect: [[50, 'workflow_dispatch', 'daily timer collection', '2026-11-13T05:17:38Z', '2026-11-13T05:18:30Z', '2026-11-13T06:00:00Z', 'success']],
    pub: [[60, 'workflow_dispatch', '2026-11-13T07:10:00Z', '2026-11-13T07:20:00Z', 'failure']] }
  runs.gate.push([24, '2026-11-13T06:10:00Z', '2026-11-13T07:05:00Z', 'success', '1cca665'])
  try {
    let obs = at('2026-11-13T08:30:00Z', { extra })
    let f = diagnose(obs, {}).findings.find(x => x.code === 'PUBLISH_FAILED')
    assert.equal(plan(f, obs, {}).step, 'publish')
    extra.pub.push([61, 'workflow_dispatch', '2026-11-13T08:40:00Z', '2026-11-13T08:50:00Z', 'failure'])
    obs = at('2026-11-13T10:00:00Z', { extra })
    f = diagnose(obs, {}).findings.find(x => x.code === 'PUBLISH_FAILED')
    assert.deepEqual([plan(f, obs, {}).step, plan(f, obs, {}).escalate], ['none', 'repair'])
  } finally { runs.gate.pop() }
})

test('Dec 2: a gate cut off at its time limit is a failed attempt; fixed code on main gets a retry', () => {
  const obs = at('2026-11-12T21:40:00Z', { mainSha: '038472c' })
  obs.pubs = obs.pubs.filter(p => !/^4\d$/.test(String(p.id)))
  obs.gates[0] = { ...obs.gates[0], conclusion: 'cancelled' }
  assert.deepEqual(codes(diagnose(obs)), ['GATE_FAILED'], 'same code as the cut-off gate needs a fix')
  obs.mainSha = M
  const d = diagnose(obs)
  assert.deepEqual(codes(d), ['GATE_BUDGET_USED'])
  assert.equal(d.findings[0].retryReady, true)
  assert.equal(plan(d.findings[0], obs).step, 'publish')
})

test('Dec 11: a passed gate superseded because main moved gets one gate start for main\'s code', () => {
  const extra = { collect: [[50, 'workflow_dispatch', 'daily timer collection', '2026-11-13T05:17:38Z', '2026-11-13T05:18:30Z', '2026-11-13T06:00:00Z', 'success']],
    pub: [[60, 'workflow_dispatch', '2026-11-13T07:10:00Z', '2026-11-13T07:20:00Z', 'success']] }
  runs.gate.push([24, '2026-11-13T06:10:00Z', '2026-11-13T07:05:00Z', 'success', '1cca665'])
  try {
    let obs = at('2026-11-13T07:40:00Z', { extra })
    assert.ok(!codes(diagnose(obs)).includes('GATE_BUDGET_USED'), 'main unchanged: no new gate')
    obs = at('2026-11-13T08:30:00Z', { extra, mainSha: M })
    const f = diagnose(obs).findings.find(x => x.code === 'GATE_BUDGET_USED')
    assert.ok(f?.retryReady && f.superseded, 'main moved after the passed gate')
    assert.equal(plan(f, obs).step, 'publish')
    extra.pub.push([61, 'workflow_dispatch', '2026-11-13T08:35:00Z', '2026-11-13T08:45:00Z', 'success'])
    obs = at('2026-11-13T10:00:00Z', { extra, mainSha: M })
    obs.pubs.forEach(p => { if (p.id === 61) p.sha = M })
    const g = diagnose(obs).findings.find(x => x.code === 'GATE_BUDGET_USED')
    assert.equal(plan(g, obs).step, 'publish', 'one start that reached no gate gets one more (Dec 17)')
    obs.pubs = [{ ...obs.pubs.find(p => p.id === 61), id: 63, created: '2026-11-13T09:35:00Z' }, ...obs.pubs]
    assert.equal(plan(g, obs).step, 'none', 'two starts for main\'s code: stop')
  } finally { runs.gate.pop() }
})

const ms = s => Date.parse(s)

test('Dec 17: a publisher that only closed the old failed gate as superseded gets one more start', () => {
  const f = { code: 'GATE_BUDGET_USED', retryReady: true, gateDone: '2026-11-12T21:00:00Z' }
  const obs = at('2026-11-12T23:00:00Z', { mainSha: M })
  const pub = (id, created) => ({ id, event: 'workflow_dispatch', created, updated: created, status: 'completed', conclusion: 'success', sha: M })
  obs.gates = obs.gates.filter(g => ms(g.created) < ms('2026-11-12T21:00:00Z'))
  obs.pubs = [pub(80, '2026-11-12T21:30:00Z')]
  assert.equal(plan(f, obs).step, 'publish', 'it succeeded but no gate started: start once more')
  obs.pubs = [pub(81, '2026-11-12T21:45:00Z'), ...obs.pubs]
  assert.deepEqual([plan(f, obs).step, plan(f, obs).escalate], ['none', 'repair'], 'two starts without a gate: hand to repair')
})

test('Dec 3: a publisher that failed before the gate (npm timeout) on main\'s new code gets one more start', () => {
  const obs = at('2026-11-12T21:40:00Z', { mainSha: '038472c' })
  obs.pubs = obs.pubs.filter(p => !/^4\d$/.test(String(p.id)))
  obs.gates[0] = { ...obs.gates[0], conclusion: 'cancelled' }
  obs.mainSha = M
  const f = diagnose(obs).findings[0]
  const pub = (id, created, conclusion) => ({ id, event: 'workflow_dispatch', created, updated: created, status: 'completed', conclusion, sha: M })
  obs.now = T('2026-11-12T23:00:00Z')
  obs.pubs = [pub(70, '2026-11-12T21:45:00Z', 'failure'), ...obs.pubs]
  assert.equal(plan(f, obs).step, 'publish', 'no gate ran after it: retry once')
  obs.gates = [{ ...obs.gates[0], id: 71, created: '2026-11-12T21:50:00Z' }, ...obs.gates]
  assert.deepEqual([plan(f, obs).step, plan(f, obs).escalate], ['none', 'repair'], 'it reached the gate: no retry')
  obs.gates.shift()
  obs.pubs = [pub(72, '2026-11-12T21:55:00Z', 'failure'), ...obs.pubs]
  assert.equal(plan(f, obs).step, 'none', 'second pre-gate failure: hand to repair')
})
