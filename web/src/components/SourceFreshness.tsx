import { useEffect, useState } from 'react'
import { dailyCoverage, dailyOverdue } from '../data/tracker/daily'
import { certifiedClaimCount, certifiedDateDisplay, receiptComplete } from '../data/tracker/certification'
import { sourceFreshness, utcStamp, type FreshnessGroup } from '../data/tracker/sourceFreshness'

/**
 * Front page strip: what the last daily check read, by kind of source, and why anything was not
 * read. A late or partial day is shown here, not hidden. Detail stays in /daily-coverage.json.
 */
function Row({ group }: { group: FreshnessGroup }) {
  const all = group.read === group.registered
  const missing = group.registered - group.read
  return <li className="desk-fresh__row">
    <div className="desk-fresh__name"><strong>{group.label}</strong><span className="desk-note">{group.scope}</span></div>
    <div className="desk-fresh__count"><span className={`desk-fresh__state desk-fresh__state--${all ? 'ok' : group.read === 0 ? 'none' : 'part'}`}>{all ? 'All read' : group.read === 0 ? 'Not read' : 'Partly read'}</span>
      <span>{group.read} of {group.registered} read</span></div>
    <div className="desk-fresh__detail">
      {group.lastReadAt && <span>Last read <time dateTime={group.lastReadAt}>{utcStamp(group.lastReadAt)}</time>.</span>}
      {missing > 0 && <span>{' '}Not read: {group.reasons.map(r => `${r.count} because ${r.text}`).join('; ')}.</span>}
    </div>
  </li>
}

export function SourceFreshness() {
  const [overdue, setOverdue] = useState(false)
  useEffect(() => {
    if (!dailyCoverage) return
    const update = () => setOverdue(dailyOverdue(dailyCoverage!, Date.now()))
    update()
    const timer = setInterval(update, 60000)
    return () => clearInterval(timer)
  }, [])
  if (!dailyCoverage || sourceFreshness.length === 0) return null
  return <section id="sources-freshness" className="desk-panel desk-fresh" aria-labelledby="desk-fresh-heading">
    <div className="desk-panel__head"><h2 id="desk-fresh-heading">Sources and freshness</h2>
      <span>Last daily check <time dateTime={dailyCoverage.lastCollectionAt}>{utcStamp(dailyCoverage.lastCollectionAt)}</time></span></div>
    <p className="desk-note">
      {overdue ? <strong>The next daily check is overdue. </strong> : dailyCoverage.validUntil ? <>Next check due by <time dateTime={dailyCoverage.validUntil}>{utcStamp(dailyCoverage.validUntil)}</time>. </> : null}
      Sources that were not read keep their last published facts; nothing new is taken from them. Counts cover the sources registered for published companies.
    </p>
    <ul className="desk-fresh__rows">
      <li className="desk-fresh__row">
        <div className="desk-fresh__name"><strong>SEC revenue checks</strong><span className="desk-note">Certified figures re-derived from SEC filings</span></div>
        <div className="desk-fresh__count"><span className={`desk-fresh__state desk-fresh__state--${receiptComplete ? 'ok' : 'part'}`}>{receiptComplete ? 'All passed' : 'Not all passed'}</span>
          <span>{certifiedClaimCount} checks</span></div>
        <div className="desk-fresh__detail"><span>Certified figures last changed {certifiedDateDisplay}.{!receiptComplete && ' The last fully certified figures stay published.'}</span></div>
      </li>
      {sourceFreshness.map(g => <Row key={g.id} group={g} />)}
    </ul>
    <p className="desk-note"><a href="/daily-coverage.json">Every source, its schedule and its check receipt</a> · <a href="/method/#overview">How the checks work</a></p>
  </section>
}
