// One readable health summary for a pipeline site (outside GitHub Actions).
// Every hour it measures the live site, the daily clock, collection, publishing,
// alerts, disk and Actions minutes, then rewrites one GitHub issue whose title
// says the overall state ("Site health: OK", "Site health: 1 failing").
// Editing the issue is silent; a comment (which notifies the owner) is posted only
// when a check newly fails or the in-repo watchdog reports a new reason, and once
// when everything notified has recovered. Warnings stay on the table: until
// 2026-12-01 every normal publish and promotion commented, and 62 comments taught
// the owner nothing.
import { TIMER_TITLE, LOGIN_ANNOTATION, ISSUE_TITLE, DELIVER_BY_MINUTE, lateToday, loginRenewedSince } from './core.js'

export const HEALTH_PREFIX = 'Site health:'
export const DISK_ANNOTATION = 'evidence-disk'
export const NEWS_ANNOTATION = 'missed-news'
export const WATCHDOG_TITLES = ['pipeline-watchdog', 'pipeline-observer']
const HOUR = 3600000
const GB = 1e9
const STATE_RE = /<!-- health-state (\{.*\}) -->/

export function healthConfig(cfg) {
  return {
    site: new URL(cfg.DATA_URL).origin,
    publisher: cfg.PUBLISHER_FILE ?? 'subscription-publisher.yml',
    gate: cfg.GATE_FILE ?? 'market-release-gate.yml',
    funding: cfg.FUNDING_FILE ?? 'funding-weekly.yml',
    news: cfg.NEWS_FILE ?? 'missed-news.yml',
    observer: cfg.OBSERVER_FILE ?? 'freshness.yml',
    livePaths: (cfg.LIVE_PATHS ?? '/coverage/,/data/,/funding/,/llms.txt,/tracker.json,/events.json,/og.png,/favicon.svg')
      .split(',').map(s => s.trim()).filter(s => s.startsWith('/')),
    requestUrl: cfg.REQUEST_URL ?? 'https://market-pipeline-timer.vercel.app/api/request',
    jobLimitMinutes: Number(cfg.COLLECT_LIMIT_MINUTES || 120),
    minutesLimit: Number(cfg.ACTIONS_MINUTES_LIMIT || 3000),
    usdPerMinute: Number(cfg.ACTIONS_USD_PER_MINUTE || 0.008),
    budgetUsd: Number(cfg.ACTIONS_BUDGET_USD || 5),
  }
}

const fmtTime = ms => new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const ago = (now, ms) => {
  const h = (now - ms) / HOUR
  return h < 1 ? `${Math.max(0, Math.round(h * 60))} min ago` : h < 48 ? `${h.toFixed(1)} h ago` : `${(h / 24).toFixed(1)} days ago`
}
const minutes = (a, b) => (Date.parse(b) - Date.parse(a)) / 60000

async function getJson(fetcher, url) {
  try {
    const r = await fetcher(url, { signal: AbortSignal.timeout(20000), headers: { 'cache-control': 'no-cache' } })
    return r.ok ? await r.json() : null
  } catch { return null }
}

async function getStatus(fetcher, url) {
  try {
    const r = await fetcher(url, { signal: AbortSignal.timeout(20000) })
    return r.status
  } catch { return 0 }
}

// Newest run of a workflow whose named job actually ran (skipped no-op runs are passed over).
async function latestJob(gh, repo, file, jobName, { branch, keep = () => true, limit = 15 } = {}) {
  const q = `per_page=${limit}` + (branch ? `&branch=${branch}` : '')
  const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/workflows/${file}/runs?${q}`)
  for (const run of runs.filter(keep)) {
    const { jobs = [] } = await gh(`/repos/${repo}/actions/runs/${run.id}/jobs?per_page=20`)
    const job = jobs.find(j => j.name === jobName)
    if (!job || job.conclusion === 'skipped') continue
    return { run, job, runs }
  }
  return { run: null, job: null, runs }
}

const trusted = run => run.event === 'schedule' || (run.event === 'workflow_dispatch' && run.display_title === TIMER_TITLE)

// The watchdog's reason codes, without counts, so "NEW_SOURCE_GAPS_6" turning into
// "_4" is not news. Publish lag is left out: "Latest collection is live" owns it.
export function watchdogReasons(note) {
  if (note.title !== 'pipeline-watchdog') return [note.title]
  const list = /reasons: ([^;]*)/.exec(String(note.message))?.[1]
  return (list ? list.split(',').map(s => s.trim().replace(/_\d+$/, '')) : ['UNREADABLE_WATCHDOG_REASONS'])
    .filter(code => code && code !== 'COLLECTION_HAS_NOT_REACHED_PRODUCTION')
}

const utcDay = ms => new Date(ms).toISOString().slice(0, 10)
const failedToday = (runs, now) => runs.filter(r => trusted(r) && r.status === 'completed' && r.conclusion !== 'success' &&
  utcDay(Date.parse(r.created_at)) === utcDay(now)).length

// Clean-day record (SEC-062), kept in the status issue. A clean day is one UTC day
// seen by at least 20 hourly checks with no failing core check, no failed collection
// (a retry that saves the day still counts as a repair) and fresh data by 10:30 UTC.
// A day with too few checks is unproven and ends the streak, as a bad day does.
// The on-time streak counts days the reader never noticed, repaired or not.
export const CLEAN_TARGET = 30
const CORE = ['site', 'timer', 'login', 'observer']
// These still show yesterday's failure until today's run replaces it, so they
// count only once today's delivery is due.
const DAILY = ['data', 'collect', 'publish', 'delivered']
const READER = ['site', 'data']
export function cleanDays(prior, { checks, failedCollections = 0 }, now) {
  const blank = date => ({ date, seen: 0, bad: [], reader: [] })
  const s = { clean: 0, onTime: 0, best: 0, history: [], today: null, ...(prior || {}) }
  const date = utcDay(now)
  if (s.today && s.today.date !== date) {
    const enough = s.today.seen >= 20
    const gap = Date.parse(date) - Date.parse(s.today.date) > 24 * HOUR
    const bad = [...s.today.bad, ...(enough ? [] : [`only ${s.today.seen} checks`]), ...(gap ? ['missing days'] : [])]
    const reader = [...s.today.reader, ...(enough ? [] : ['unproven']), ...(gap ? ['missing days'] : [])]
    s.clean = bad.length ? 0 : s.clean + 1
    s.onTime = reader.length ? 0 : s.onTime + 1
    s.best = Math.max(s.best, s.clean)
    s.history = [...s.history, { date: s.today.date, clean: !bad.length, why: bad }].slice(-35)
    s.today = null
  }
  const t = s.today ? { ...s.today, bad: [...s.today.bad], reader: [...s.today.reader] } : blank(date)
  t.seen++
  const due = now - Date.parse(date) >= DELIVER_BY_MINUTE * 60000
  const note = (list, id) => { if (!list.includes(id)) list.push(id) }
  for (const c of checks) {
    if (c.status !== 'fail') continue
    if (CORE.includes(c.id) || (due && DAILY.includes(c.id))) note(t.bad, c.id)
    if (READER.includes(c.id)) note(t.reader, c.id)
  }
  if (failedCollections) note(t.bad, 'collection retried')
  if (checks.some(c => c.late)) note(t.bad, 'late')
  s.today = t
  return s
}

export function parseDisk(message) {
  const archive = /archive=(\d+)/.exec(message || '')
  const free = /free=(\d+)/.exec(message || '')
  return archive && free ? { archive: Number(archive[1]), free: Number(free[1]) } : null
}

// Rough Actions minutes for this repository this calendar month, from run times.
async function monthMinutes(gh, repo, now) {
  const d = new Date(now)
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)
  const days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  let used = 0, count = 0
  for (let page = 1; page <= 10; page++) {
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/runs?created=%3E%3D${new Date(start).toISOString().slice(0, 10)}&per_page=100&page=${page}`)
    for (const r of runs) {
      if (!r.run_started_at || r.status !== 'completed') continue
      // updated_at also moves when a run's logs are deleted, so cap each run at the
      // 6-hour Actions job limit rather than trust a weeks-long span.
      used += Math.min(360, Math.max(1, Math.ceil(minutes(r.run_started_at, r.updated_at))))
      count++
    }
    if (runs.length < 100) break
  }
  const elapsed = (now - start) / (24 * HOUR)
  const projected = elapsed >= 1 ? Math.round(used / elapsed * days) : null
  return { used, count, projected }
}

export async function assess(cfg, gh, fetcher = fetch, now = Date.now()) {
  const h = healthConfig(cfg)
  const repo = cfg.GITHUB_REPO
  const checks = []
  const add = (id, label, status, detail, how) => checks.push({ id, label, status, detail, how })
  const guard = async (id, label, how, fn) => {
    try { await fn() } catch (e) { add(id, label, 'fail', `Could not measure: ${String(e.message || e).slice(0, 120)}`, how); checks.at(-1).unmeasured = true }
  }

  // 1. Live site answers.
  await guard('site', 'Live site answers', 'GET the home page; it must return HTTP 200.', async () => {
    const code = await getStatus(fetcher, h.site + '/')
    add('site', 'Live site answers', code === 200 ? 'ok' : 'fail', code === 200 ? 'HTTP 200' : `HTTP ${code || 'no answer'}`,
      'GET the home page; it must return HTTP 200.')
  })

  // 2. Published data is fresh.
  const coverage = await getJson(fetcher, cfg.DATA_URL)
  const liveAt = Date.parse(coverage?.checkedAt)
  {
    const how = `Read checkedAt in ${new URL(cfg.DATA_URL).pathname} on the live site. Warn past 26 h, fail past ${cfg.MAX_AGE_HOURS} h (collection is daily).`
    if (!Number.isFinite(liveAt)) add('data', 'Live data is fresh', 'fail', 'Live coverage file is missing or unreadable', how)
    else {
      const age = (now - liveAt) / HOUR
      const intake = Number.isInteger(coverage.successfulTasks) && Number.isInteger(coverage.requiredTasks)
        ? `; ${coverage.successfulTasks} of ${coverage.requiredTasks} source checks succeeded` : ''
      add('data', 'Live data is fresh', age > cfg.MAX_AGE_HOURS || age < -1 ? 'fail' : age > 26 ? 'warn' : 'ok',
        `Data from ${fmtTime(liveAt)}, ${ago(now, liveAt)}${intake}`, how)
      checks.at(-1).late = lateToday(now, age)
    }
  }

  // 3. The daily clock fired.
  let collectorRuns = []
  await guard('timer', 'Daily clock fired', 'Newest collector run started by the outside timer must be under 25 h old.', async () => {
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/workflows/${cfg.WORKFLOW_FILE}/runs?branch=${cfg.REF}&per_page=20`)
    collectorRuns = runs
    const timer = runs.find(r => r.event === 'workflow_dispatch' && r.display_title === TIMER_TITLE)
    const backup = runs.find(r => r.event === 'schedule')
    const t = timer && Date.parse(timer.created_at)
    add('timer', 'Daily clock fired', t && now - t <= 25 * HOUR ? 'ok' : 'fail',
      (timer ? `Timer start ${fmtTime(t)} (${ago(now, t)})` : 'No timer start found') +
      (backup ? `; GitHub backup ${ago(now, Date.parse(backup.created_at))}` : ''),
      'Newest collector run started by the outside timer must be under 25 h old.')
  })

  // 4. Collection succeeded inside its time limit. 5. ChatGPT login. 6. Disk.
  let lastGoodCollection = null
  await guard('collect', 'Collection succeeded', 'Newest daily run that collected', async () => {
    const how = `Newest daily collector run that really collected. Fail if it failed, was cancelled or is over ${cfg.MAX_AGE_HOURS} h old; warn when it used over 85% of the ${h.jobLimitMinutes}-minute limit.`
    const { run, job, runs } = await latestJob(gh, repo, cfg.WORKFLOW_FILE, 'collect-and-reconcile', { branch: cfg.REF, keep: trusted })
    for (const r of runs.filter(trusted)) {
      if (r.conclusion !== 'success') continue
      const { jobs = [] } = r.id === run?.id ? { jobs: [job] } : await gh(`/repos/${repo}/actions/runs/${r.id}/jobs?per_page=20`)
      const j = jobs.find(x => x?.name === 'collect-and-reconcile')
      if (j?.conclusion === 'success') { lastGoodCollection = { run: r, job: j }; break }
    }
    if (!job) { add('collect', 'Collection succeeded', 'fail', 'No collection run found', how); return }
    const started = Date.parse(job.started_at || run.created_at)
    const link = `[run](${run.html_url})`
    if (job.status !== 'completed') {
      // GitHub ends the job at its limit; still unfinished well past it is stuck.
      const stuck = now - started > (h.jobLimitMinutes + 15) * 60000
      add('collect', 'Collection succeeded', stuck ? 'fail' : 'ok', `${stuck ? 'Stuck' : 'Running now'}, ${Math.round((now - started) / 60000)} of ${h.jobLimitMinutes} min used (${link})`, how)
    } else {
      const used = minutes(job.started_at, job.completed_at)
      const share = `${Math.round(used)} of ${h.jobLimitMinutes} min`
      const old = now - started > cfg.MAX_AGE_HOURS * HOUR
      const status = job.conclusion !== 'success' || old ? 'fail' : used > h.jobLimitMinutes * 0.85 ? 'warn' : 'ok'
      add('collect', 'Collection succeeded', status,
        `${job.conclusion === 'success' ? 'Succeeded' : job.conclusion === 'cancelled' ? 'Cancelled (time limit or stop)' : 'Failed'} ${ago(now, started)}, ${share} (${link})`, how)
    }
    let notes = []
    if (job.status === 'completed') notes = await gh(`/repos/${repo}/check-runs/${job.id}/annotations?per_page=50`)
    const flagged = notes.some(n => n.title === LOGIN_ANNOTATION)
    const renewed = flagged && await loginRenewedSince(gh, repo, job.completed_at)
    const expired = flagged && !renewed
    add('login', 'ChatGPT login works', expired ? 'fail' : 'ok',
      expired ? 'The last collection reported the login expired' : renewed ? 'Signed in again since the last collection flagged it' : 'No expired-login flag on the last collection',
      'The collector writes a chatgpt-login annotation when the model step reports the login expired.')
    const disk = parseDisk(notes.find(n => n.title === DISK_ANNOTATION)?.message)
    const diskHow = 'The collector writes an evidence-disk annotation with the restored evidence size and the runner free space at the end of collection. Warn under 6 GB free, fail under 3 GB.'
    if (!disk) add('disk', 'Runner disk has room', 'none', 'Not measured yet; the next collection records it', diskHow)
    else add('disk', 'Runner disk has room', disk.free < 3 * GB ? 'fail' : disk.free < 6 * GB ? 'warn' : 'ok',
      `Evidence ${(disk.archive / GB).toFixed(2)} GB; ${(disk.free / GB).toFixed(1)} GB free on the runner`, diskHow)
  })

  // 7. Publisher released.
  await guard('publish', 'Publisher released', 'Newest publisher run that really published', async () => {
    const how = 'Newest publisher run whose publish job ran (callbacks that skip are passed over). Fail if it failed or refused.'
    const { run, job } = await latestJob(gh, repo, h.publisher, 'publish', { branch: cfg.REF })
    if (!job) { add('publish', 'Publisher released', 'fail', 'No publish run found', how); return }
    const at = Date.parse(job.started_at || run.created_at)
    const status = job.status !== 'completed' ? 'ok' : job.conclusion === 'success' ? 'ok' : 'fail'
    // A publisher run that only requested the gate also succeeds, so this check
    // never claims a release; "Latest collection is live" proves that.
    const word = job.status !== 'completed' ? 'Running now' : job.conclusion === 'success' ? 'Succeeded' : 'Failed or refused'
    add('publish', 'Publisher released', status, `${word} ${ago(now, at)} ([run](${run.html_url}))`, how)
  })

  // 8. The last good collection reached the live site.
  {
    const how = 'The live checkedAt must be no older than the start of the newest successful collection, once 3 h have passed since it finished.'
    if (!lastGoodCollection) add('delivered', 'Latest collection is live', 'none', 'No successful collection to compare', how)
    else {
      const startedAt = Date.parse(lastGoodCollection.job.started_at)
      const doneAt = Date.parse(lastGoodCollection.job.completed_at)
      const live = Number.isFinite(liveAt) && liveAt >= startedAt - 10 * 60000
      // The gate and publisher need up to 3 h after a collection: a normal wait.
      const status = live || now - doneAt <= 3 * HOUR ? 'ok' : 'fail'
      add('delivered', 'Latest collection is live', status,
        live ? `Collection of ${fmtTime(startedAt)} is on the site` : `${status === 'ok' ? 'Publishing: c' : 'C'}ollected ${ago(now, doneAt)}, site still shows ${Number.isFinite(liveAt) ? fmtTime(liveAt) : 'nothing'}`, how)
    }
  }

  // 9. GitHub Actions still starts runs (catches Actions being stopped, for example by billing).
  // GitHub drops and delays schedules: the 6-hourly watchdog really runs about twice a day,
  // so its age alone is not evidence. Any run of any workflow is.
  await guard('observer', 'GitHub Actions is running', 'Newest Actions run of any workflow', async () => {
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/runs?per_page=1`)
    const { workflow_runs: watch = [] } = await gh(`/repos/${repo}/actions/workflows/${h.observer}/runs?per_page=1`)
    const r = runs[0]
    const at = r && Date.parse(r.created_at)
    const w = watch[0] && Date.parse(watch[0].created_at)
    add('observer', 'GitHub Actions is running', at && now - at <= 13 * HOUR ? 'ok' : at && now - at <= 26 * HOUR ? 'warn' : 'fail',
      (r ? `Newest run started ${ago(now, at)} (${r.name})` : 'No Actions run found') + (w ? `; GitHub-side watchdog ran ${ago(now, w)}` : ''),
      'Age of the newest Actions run of any workflow. The daily collector, publisher callbacks and the watchdog all start runs, so nothing for 26 h means Actions is stopped or blocked (for example by billing). GitHub drops many scheduled runs, so the watchdog alone runs about twice a day.')
  })

  // 10. Weekly funding job.
  if (h.funding) await guard('funding', 'Weekly funding update ran', 'Newest weekly funding run', async () => {
    const how = 'Newest weekly funding run (Mondays 07:41 UTC) must have succeeded and be under 8 days old.'
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/workflows/${h.funding}/runs?per_page=5`)
    const r = runs.find(x => x.status === 'completed')
    if (!r) { add('funding', 'Weekly funding update ran', 'none', 'Has not run yet; first run is the next Monday 07:41 UTC', how); return }
    const at = Date.parse(r.created_at)
    add('funding', 'Weekly funding update ran', r.conclusion !== 'success' || now - at > 8 * 24 * HOUR ? 'fail' : 'ok',
      `${r.conclusion === 'success' ? 'Succeeded' : 'Failed'} ${ago(now, at)} ([run](${r.html_url}))`, how)
  })

  // 11. Open alerts: bot issues in the issues repo, plus failure annotations the
  // in-repo watchdog leaves on its newest run (the workflow token cannot write
  // issues to the private issues repo, so the watchdog reports by annotation).
  let openIssues = []
  const reasons = new Set()
  await guard('alerts', 'No open pipeline alerts', 'Open alert issues and watchdog annotations', async () => {
    openIssues = await gh(`/repos/${cfg.ISSUES_REPO || repo}/issues?state=open&per_page=100`)
    const alerts = openIssues.filter(i => !i.pull_request && i.user?.type === 'Bot' && !i.title.startsWith(HEALTH_PREFIX) && !/^Company requests/.test(i.title))
      // The outside watchdog's own issue notifies by itself.
      .map(i => { if (i.title !== ISSUE_TITLE) reasons.add(i.title); return `[#${i.number}](${i.html_url}) ${i.title}` })
    const { workflow_runs: watch = [] } = await gh(`/repos/${repo}/actions/workflows/${h.observer}/runs?status=completed&per_page=1`)
    if (watch[0]?.id) {
      const { jobs = [] } = await gh(`/repos/${repo}/actions/runs/${watch[0].id}/jobs?per_page=20`)
      for (const job of jobs) {
        if (!['daily-pipeline', 'observer-alert'].includes(job.name) || job.conclusion === 'skipped') continue
        const notes = await gh(`/repos/${repo}/check-runs/${job.id}/annotations?per_page=50`)
        for (const n of notes) if (WATCHDOG_TITLES.includes(n.title) && n.annotation_level === 'failure')
        {
          for (const code of watchdogReasons(n)) reasons.add(code)
          alerts.push(`Watchdog ([run](${watch[0].html_url})): ${String(n.message).slice(0, 300)}`)
        }
      }
    }
    add('alerts', 'No open pipeline alerts', alerts.length ? 'warn' : 'ok', alerts.length ? alerts.join('; ') : 'None open',
      'Open issues opened by the pipeline bots, and failure annotations (pipeline-watchdog, pipeline-observer) on the newest in-repo watchdog run.')
  })

  // 12. Actions minutes against the budget.
  await guard('minutes', 'Actions minutes on budget', 'Run times this month', async () => {
    const info = await gh(`/repos/${repo}`)
    if (info && info.private === false) {
      add('minutes', 'Actions minutes on budget', 'ok', 'Public repository: standard GitHub-hosted runner minutes are free',
        'A public repository is not billed for standard GitHub-hosted runners. For a private one this sums run times this month against the included minutes and budget.')
      return
    }
    const m = await monthMinutes(gh, repo, now)
    const hardLimit = h.minutesLimit + h.budgetUsd / h.usdPerMinute
    const basis = m.projected ?? m.used
    const status = basis > hardLimit ? 'fail' : basis > h.minutesLimit * 0.8 ? 'warn' : 'ok'
    add('minutes', 'Actions minutes on budget', status,
      `About ${m.used} min used this month over ${m.count} runs` + (m.projected !== null ? `, on pace for about ${m.projected}` : '') +
      `. Included ${h.minutesLimit} + $${h.budgetUsd} budget. Other sites on the account are not counted`,
      'Sums the run times of this repository\'s completed Actions runs this month (a low estimate: GitHub rounds each job up). Warn when on pace past 80% of the included minutes, fail past included plus the budget. The exact bill is at github.com/settings/billing/usage.')
  })

  // 13. The code on main is what the live site runs.
  await guard('release', 'Live site runs current main', 'Compare live appRevision with main', async () => {
    const how = 'Compares appRevision in the live /app-release.json with the commit main ran at in its newest Actions run (the GitHub-side watchdog runs on main every 6 h). A main push publishes at the next daily release, so this fails only once that commit has waited over 30 h.'
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/runs?branch=${cfg.REF}&per_page=100`)
    const head = runs[0]?.head_sha
    const firstSeen = Math.min(...runs.filter(r => r.head_sha === head).map(r => Date.parse(r.created_at)))
    const release = await getJson(fetcher, h.site + '/app-release.json')
    const live = release?.appRevision
    if (!head || !live) { add('release', 'Live site runs current main', 'warn', !live ? 'Live app-release.json has no revision' : 'No Actions run on main found', how); return }
    if (live === head) add('release', 'Live site runs current main', 'ok', `Live and main both at ${live.slice(0, 7)}`, how)
    else add('release', 'Live site runs current main', now - firstSeen > 30 * HOUR ? 'fail' : 'ok',
      `Live ${live.slice(0, 7)}, main ${head.slice(0, 7)} since ${ago(now, firstSeen)}; goes live at the next release`, how)
  })

  // 14. Shipped pages and files answer on the live site.
  if (h.livePaths.length) {
    const how = `GET each of ${h.livePaths.join(', ')} on the live site; each must return HTTP 200.`
    const codes = await Promise.all(h.livePaths.map(async p => [p, await getStatus(fetcher, h.site + p)]))
    const missing = codes.filter(([, c]) => c !== 200)
    add('pages', 'Shipped pages are live', missing.length ? 'warn' : 'ok',
      missing.length ? `Not live: ${missing.map(([p, c]) => `${p} (${c || 'no answer'})`).join(', ')}` : `All ${codes.length} answer`, how)
  }

  // 15. The company request box endpoint is deployed and configured.
  if (h.requestUrl) {
    const how = 'Sends a CORS preflight (OPTIONS, no data written) from the site origin to the request endpoint; it must answer 204.'
    let code = 0
    try { code = (await fetcher(h.requestUrl, { method: 'OPTIONS', headers: { origin: h.site }, signal: AbortSignal.timeout(20000) })).status } catch { code = 0 }
    add('request', 'Company request box answers', code === 204 ? 'ok' : 'fail', code === 204 ? 'Endpoint answers' : `Endpoint returned ${code || 'no answer'}`, how)
  }

  // 16. Missed news: the outside-in news check (ops/newscheck) found stories the
  // site does not carry, facts held, or new pages left unread. Warn only: the
  // Pipeline repair task reads its artifact and fixes the causes. Fail when the
  // check itself stops running or cannot reach any news search.
  if (h.news) await guard('news', 'No missed news', 'Newest missed-news run', async () => {
    const how = 'Reads the missed-news annotation of the newest completed missed-news check run (twice a day). It compares Google News and Bing News headlines about every tracked company with the live /events.json, and lists facts held and new pages unread from the evidence archive. Warn when it finds any; fail when it has not run for 30 h, failed, or reached no news search.'
    const { workflow_runs: runs = [] } = await gh(`/repos/${repo}/actions/workflows/${h.news}/runs?status=completed&per_page=5`)
    const r = runs[0]
    if (!r) { add('news', 'No missed news', 'none', 'Has not run yet', how); return }
    const at = Date.parse(r.created_at)
    const link = `([run](${r.html_url}))`
    if (r.conclusion !== 'success' || now - at > 30 * HOUR) {
      add('news', 'No missed news', 'fail', `${r.conclusion === 'success' ? 'Last ran' : 'Failed'} ${ago(now, at)} ${link}`, how); return
    }
    const { jobs = [] } = await gh(`/repos/${repo}/actions/runs/${r.id}/jobs?per_page=20`)
    const job = jobs.find(j => j.name === 'check')
    const notes = job ? await gh(`/repos/${repo}/check-runs/${job.id}/annotations?per_page=50`) : []
    const note = notes.find(n => n.title === NEWS_ANNOTATION)
    if (!note) { add('news', 'No missed news', 'warn', `No result recorded ${ago(now, at)} ${link}`, how); return }
    const level = { failure: 'fail', warning: 'warn' }[note.annotation_level] ?? 'ok'
    add('news', 'No missed news', level, `${String(note.message).slice(0, 400)} ${ago(now, at)} ${link}`, how)
  })

  // 17. Coverage counts (information).
  {
    const tracker = await getJson(fetcher, h.site + '/tracker.json')
    const n = Array.isArray(tracker?.suppliers) ? tracker.suppliers.length : null
    add('coverage', 'Suppliers tracked live', 'none', n === null ? 'tracker.json is not published on the live site yet' : `${n} suppliers in /tracker.json`,
      'Counts suppliers in the live /tracker.json. Information only.')
  }

  return { checks, openIssues, reasons: [...reasons].sort(), failedCollections: failedToday(collectorRuns, now) }
}

export function overall(checks) {
  const fail = checks.filter(c => c.status === 'fail').length
  const warn = checks.filter(c => c.status === 'warn').length
  const title = fail ? `${HEALTH_PREFIX} ${fail} failing` + (warn ? `, ${warn} warning` : '') : warn ? `${HEALTH_PREFIX} ${warn} warning` : `${HEALTH_PREFIX} OK`
  return { fail, warn, title }
}

const ICON = { ok: '🟢 OK', warn: '🟡 Warn', fail: '🔴 Fail', none: '⚪ Info' }
const cell = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ')

export function render(checks, now, state) {
  const { title } = overall(checks)
  const rows = checks.map(c => `| ${cell(c.label)} | ${ICON[c.status]} | ${cell(c.detail)} |`).join('\n')
  const how = checks.map(c => `- **${c.label}:** ${c.how}`).join('\n')
  const d = state.days
  const last = d?.history?.findLast(x => !x.clean)
  return `**${title.slice(HEALTH_PREFIX.length).trim()}** as of ${fmtTime(now)}. Refreshed every hour from Vercel, outside GitHub Actions. ` +
    `This issue stays open as the status page; it comments (and notifies) only when a check newly fails or everything recovers.\n\n` +
    (d ? `**Clean days in a row: ${d.clean} of ${CLEAN_TARGET}** (best ${d.best}; ${d.onTime} days in a row with fresh data for readers)` +
      (last ? `. Last reset ${last.date}: ${last.why.join(', ')}` : '') + (d.today?.bad.length ? `. Today so far: ${d.today.bad.join(', ')}` : '') + '.\n\n' : '') +
    `| Check | Status | Detail |\n|---|---|---|\n${rows}\n\n<details><summary>How each check is measured</summary>\n\n${how}\n\n</details>\n\n` +
    `<!-- health-state ${JSON.stringify(state)} -->\n`
}

export function readState(body) {
  try { return JSON.parse(STATE_RE.exec(body || '')?.[1] || '{}') } catch { return {} }
}

export async function publishHealth(cfg, gh, assessed, now = Date.now()) {
  const { checks, openIssues } = assessed
  const bad = checks.filter(c => c.status === 'fail' || c.status === 'warn').map(c => `${c.id}:${c.status}`)
  const { title } = overall(checks)
  const base = `/repos/${cfg.ISSUES_REPO || cfg.GITHUB_REPO}/issues`
  const existing = (openIssues.length ? openIssues : await gh(`${base}?state=open&per_page=100`))
    .find(i => !i.pull_request && i.title.startsWith(HEALTH_PREFIX))
  const prior = readState(existing?.body)
  // What notifies: each failing check, and each watchdog reason or other alert.
  const reasons = assessed.reasons || []
  const failing = checks.filter(c => c.status === 'fail')
  // One unreadable measurement is a blip; two hours in a row is a failure.
  const firm = failing.filter(c => !c.unmeasured || (prior.bad || []).includes(`${c.id}:fail`))
  const notified = [...firm.map(c => `${c.id}:fail`), ...reasons.map(r => `alert:${r}`)]
  const body = render(checks, now, { bad, notified, days: cleanDays(prior.days, assessed, now) })
  if (!existing) {
    const made = await gh(base, { method: 'POST', body: JSON.stringify({ title, body, assignees: [cfg.ASSIGNEE] }) })
    return { action: 'opened', number: made?.number, title }
  }
  const before = new Set(prior.notified || (prior.bad || []).filter(b => b.endsWith(':fail')))
  const fresh = notified.filter(b => !before.has(b))
  let comment = null
  if (fresh.length) {
    const alerts = checks.find(c => c.id === 'alerts')
    const names = fresh.map(b => {
      if (b.startsWith('alert:')) return `- ${ICON.warn} **${b.slice(6)}** (${alerts?.detail ?? 'see the table'})`
      const c = checks.find(x => `${x.id}:fail` === b)
      return `- ${ICON.fail} **${c.label}:** ${c.detail}`
    })
    comment = `Newly bad:\n${names.join('\n')}`
  } else if (before.size && !notified.length && !failing.length) comment = 'Everything that was failing passes again.'
  // Comment first, record second: if the comment fails, the next hour retries it
  // instead of recording a notification the owner never got.
  if (comment) await gh(`${base}/${existing.number}/comments`, { method: 'POST', body: JSON.stringify({ body: comment }) })
  await gh(`${base}/${existing.number}`, { method: 'PATCH', body: JSON.stringify({ title, body }) })
  return { action: comment ? 'updated+commented' : 'updated', number: existing.number, title }
}

// Split release: the publisher dispatches the gate and ends. GitHub does not
// start the publisher's workflow_run callback for a gate the workflow token
// dispatched (seen 2026-11-07), so when a finished gate has no publisher run
// after it, start one. Only /api/finish-gate runs this (every 10 minutes). A
// publisher run with nothing pending exits without spending a gate attempt, so
// a needless nudge is harmless.
//
// Retrying after a failed or cut-off gate is the doctor's decision alone
// (doctor.js GATE_BUDGET_USED); this function and the hourly health check used
// to start their own retries too (outside review SEC-091 item 5).
export async function finishGate(cfg, gh, now = Date.now()) {
  const h = healthConfig(cfg)
  const repo = cfg.GITHUB_REPO
  const { workflow_runs: gates = [] } = await gh(`/repos/${repo}/actions/workflows/${h.gate}/runs?branch=${cfg.REF}&event=workflow_dispatch&per_page=1`)
  const gate = gates[0]
  const done = Date.parse(gate?.updated_at)
  if (!gate || gate.status !== 'completed' || !(now - done >= 2 * 60000 && now - done <= 26 * HOUR)) return { nudged: false }
  // Only a passed gate has an accepted artifact to publish; anything else is
  // the doctor's to retry or hand on.
  if (gate.conclusion !== 'success') return { nudged: false }
  const { workflow_runs: pubs = [] } = await gh(`/repos/${repo}/actions/workflows/${h.publisher}/runs?per_page=20`)
  const lastPub = pubs[0] ? Date.parse(pubs[0].created_at) : 0
  if (lastPub >= done) return { nudged: false }
  await gh(`/repos/${repo}/actions/workflows/${h.publisher}/dispatches`, { method: 'POST', body: JSON.stringify({ ref: cfg.REF }) })
  return { nudged: true, gateRunId: gate.id }
}

export async function health(cfg, gh, fetcher = fetch, now = Date.now()) {
  const assessed = await assess(cfg, gh, fetcher, now)
  const published = await publishHealth(cfg, gh, assessed, now)
  return { ...published, checks: assessed.checks }
}

export { ISSUE_TITLE }
