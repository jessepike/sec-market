;(() => {
  const publicSite = 'https://securitymarketpulse.com/'
  const guideUrl = publicSite + 'llms.txt'
  const about = {
    name:'Security Market Pulse', source:publicSite, license:'CC BY 4.0',
    licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
    edition:'Local prototype. This dated snapshot does not refresh.'
  }
  const dateWindow = {
    from:new Date(Date.parse(D.date) - 29 * 86400000).toISOString().slice(0,10), through:D.date
  }
  const limits = [
    'Coverage is partial. No matches means none found in the checked sources.',
    'Keep the reporting period, source and date with each fact. Do not infer a change to support, pricing or product quality.',
    'SEC revenue checks cover specified financial figures. They do not certify the event summaries.'
  ]
  const company = id => D.companies.find(c => c.id === id)?.name || id
  const sourceCounts = D.coverage.map(({label,read,registered})=>({label,read,registered}))
  const brief = (events,scope,meeting={},facts) => ({
    scope, window:dateWindow, partialCoverage:sourceCounts.some(g=>g.read < g.registered),
    ...meeting,
    changes:events.map(({id:eventId,date,company:id,group,title,items})=>({
      date, company:company(id), companyId:id, groupId:group, summary:title,
      ...facts?.get(eventId),
      type:D.groups.find(g=>g.id === group).label,
      evidence:items.map(i=>({date:i.date,source:i.source,url:i.url,text:i.text}))
    })),
    coverage:sourceCounts, limits, about
  })
  const attribution = `[Security Market Pulse](${publicSite}) · [CC BY 4.0](${about.licenseUrl})`
  const markdown = packet => [
    '# Security Market Pulse', '', packet.scope.replace(/[\r\n]+/g,' '), '',
    `${packet.window.from} to ${packet.window.through}. ${about.edition}`, '',
    ...limits.map(line=>'- '+line), '',
    ...(packet.openQuestions ? ['## Open questions for the '+packet.purpose.toLowerCase(),'',
      'These are discussion prompts. The public records below do not answer them.', '',
      ...packet.openQuestions.map(q=>'- '+q), '', '## Public records', ''] : []),
    ...packet.changes.flatMap(c=>[
      `## ${c.date} · ${c.company}`, '', c.summary, '',
      ...(c.matchCategories ? ['Matched by '+c.matchCategories.map(k=>k==='eventType'?'event type':'quarterly revenue growth').join(' and ')+'.',''] : []),
      ...(c.reportedGrowth ? [`[${c.reportedGrowth.yearOverYear} year over year](${c.reportedGrowth.url}) · ${c.reportedGrowth.period}`,''] : []),
      ...c.evidence.flatMap(e=>[`- [${e.source}](${e.url}) · ${e.date} · ${e.text}`]), ''
    ]),
    '## Coverage', '',
    ...sourceCounts.map(c=>`- ${c.label} · ${c.read} of ${c.registered} read`), '', attribution,''
  ].join('\n')
  const filterExample = `jq '.events[] | select(.companyIds | index("okta"))' market.json`
  const guide = () => `# Security Market Pulse

> Local prototype. Public evidence about security suppliers through ${D.date}. No live refresh or account. Read the files directly, without running JavaScript.

## Start here

- [Recent changes](./index.md) covers ${D.feed.length} grouped changes from ${dateWindow.from} to ${D.date}, including dates, source links and coverage.
- [Performance data](./performance.json) contains sourced quarterly revenue, stock price history and open job listings where available. Its asOf date and each observation date apply separately. Unavailable fields are unknown, never zero. Returns use the stated 30, 90 or 365 day period. Hiring counts are a snapshot of open roles, not hires or headcount.\n- [Market index](./market-index.json) lists supplier, domain, month and event type IDs with counts. Read this small file first for a market question.
- [Market events](./market.json) contains ${D.year.length} grouped events with source evidence and dates.
- [Complete snapshot](./snapshot.json) includes ${D.companies.length} company, segment and product records, ${D.domains.length} domains and ${D.year.length} grouped events in the trailing year.
- [Published guide](${guideUrl}) describes the public site. Its data, grouping and schema can differ from the local prototype.

## Filter the local market file

Use dataUrl from market-index.json relative to that file. For one month, follow months[].dataUrl, for example [December 2026](./months/2026-12.json). These files are static. There is no query API. The first and last months cover only part of the month.

Match exact IDs in events[].companyIds or domainIds. Match month and groupId by equality. A shared event can have several suppliers and domains. Deduplicate by event id and cite the date, source and url in each evidence entry.

For example, to find events involving Okta in a saved copy, run this command locally.

    ${filterExample}

The public files contain no personal list names, rules or read history. Browser exports of market selections use the same format as market.json.
The optional 30-day alert export includes matchCategories and, for a quarterlyGrowth match, reportedGrowth with the observed yearOverYear rate, period and url. It omits personal thresholds.

## Fields in snapshot.json

- date is the snapshot date. window is the inclusive date range for feed.
- feed holds recent changes. Use title for the summary. Join company to companies.id and group to groups.id. Each items entry retains its text, date, source and url. Multiple excerpts can describe a single transaction.
- The CrowdStrike deal includes a supplementary company statement in feed only. Its terms are conditional. The company statement is separate from the SEC filing records and outside the SEC revenue checks.
- companies lists names, aliases, tickers, kinds and domain IDs. Match domains to domains.id. Preserve revenue.period, the year-over-year growth basis and revenue.url. Check funding.date and funding.url separately. Missing fields mean unknown, never zero.
- year groups the trailing year's events by transaction. Use the dates in items when citing individual reports. Do not add year to feed.
- coverage reports read and registered sources by category. checks and passed describe SEC revenue checks. companies.certified applies to covered SEC figures only.
- A 30-day browser export is a selection from feed. It uses changes with companyId, groupId and dated evidence. Meeting briefs keep purpose and openQuestions separate from findings. The local snapshot is independent of that selection.

## Limits and attribution

${limits.map(l=>'- '+l).join('\n')}

Credit ${attribution}.
`
  window.pulseFiles = {brief,markdown,guide}

  function escape(s) {
    return String(s).replace(/[<>&"']/g,c=>({'<':'&lt;', '>':'&gt;', '&':'&amp;', '"':'&quot;', "'":'&#39;'})[c])
  }
  const link = (url,text) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${text} <span aria-hidden="true">↗</span></a>`
  const publicFiles = [
    ['tracker.json','Supplier figures'],['events.json','Dated events'],['daily-coverage.json','Source coverage'],
    ['certified-coverage.json','SEC checks'],['corrections.json','Corrections'],['data/','All formats']
  ]
  const pretty = s => new Date(s).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
  function highlight(text) {
    const tokens = /"(?:[^"\\]|\\.)*"(?=\s*:)|"(?:[^"\\]|\\.)*"|\b(?:true|false|null|\d+)\b/g
    return text.replace(tokens,(token,index)=>{
      const type = token.startsWith('"') ? (text[index+token.length] === ':' ? 'key' : 'value') : 'literal'
      return `<span class="ag-${type}">${escape(token)}</span>`
    })
  }
  window.agentEntry = (host, {events=D.feed,label='All changes',saved=[],purpose='Meeting',questions=[],handoff=null}={}) => {
    const scopes = [
      ...(handoff ? [handoff] : []),
      ...(saved.length ? [{name:'Meeting brief',rows:saved,meeting:{purpose,openQuestions:questions}}] : []),
      {name:'Current view',rows:events,detail:label || 'Current view'},
      {name:'All changes',rows:D.feed},
      {name:'Market',rows:D.year,market:true,detail:'All market events'}
    ]
    let format='json', payload=''
    host.innerHTML = `<section class="agent-view">
      <h1>For agents</h1>
      <p class="ag-intro">Give your agent the public guide for ongoing research, or take a dated copy of the evidence you selected.</p>
      <div class="ag-guide">
        <div><h2>Public guide</h2><p>Read-only access. No account or API key required.</p></div>
        <div class="ag-address">${link(guideUrl,guideUrl)}<button type="button" data-copy="guide">Copy link</button></div>
      </div>
      <section class="ag-local">
        <h2>Local files · ${pretty(D.date)}</h2>
        <nav aria-label="Local snapshot files">${['llms.txt','market-index.json','market.json','performance.json','index.md','snapshot.json'].map(path=>link('./'+path,`<code>./${path}</code>`)).join('')}</nav>
        <details><summary>Filter market events without JavaScript</summary>
          <p>Find the supplier ID in market-index.json. This example selects every event involving Okta from a saved copy of market.json.</p>
          <code>${escape(filterExample)}</code>
        </details>
      </section>
      <div class="ag-work">
        <section class="ag-panel">
          <div class="ag-line"><h2>Export evidence</h2>
            <select aria-label="Export scope" id="ag-scope">${scopes.map((s,i)=>`<option value="${i}">${escape(s.name)} · ${s.market?'12 months':'30 days'} (${s.rows.length})</option>`).join('')}</select>
          </div>
          <p class="ag-context"></p>
          <div class="ag-sheet">
            <div class="ag-line ag-tools">
              <div role="group" aria-label="Export format">
                <button type="button" data-format="json">JSON</button>
                <button type="button" data-format="md">Markdown</button>
              </div>
              <div>
                <button type="button" data-copy="data">Copy</button>
                <button type="button" id="ag-save">Download</button>
              </div>
            </div>
            <pre tabindex="0" aria-label="Export preview"></pre>
          </div>
        </section>
        <aside>
          <h2>Published files</h2>
          <p>These links open the public site. Its data can change after this snapshot.</p>
          <div class="ag-files">${publicFiles.map(([path,title])=>link(publicSite + path, `<span>${title}</span><code>/${path}</code>`)).join('')}</div>
          <details><summary>What travels with each export?</summary>
          <p>The reporting window, dated evidence and coverage limits stay with the selected facts. Keep the source and period with each figure.</p>
          <p>Credit ${link(publicSite,'Security Market Pulse')} under ${link(about.licenseUrl,'CC BY 4.0')}.</p></details>
        </aside>
      </div>
      <div class="ag-status" role="status"></div>
    </section>`
    const at = selector => host.querySelector(selector)
    const status = at('.ag-status')
    const select = at('#ag-scope')
    const pre = at('pre')
    let timer
    function announce(text) {
      clearTimeout(timer)
      status.textContent=text
      timer=setTimeout(()=>{status.textContent=''},3000)
    }
    function render() {
      const scope = scopes[Number(select.value)]
      const packet = scope.market ? window.marketFiles.packet(scope.rows,scope.detail) : brief(scope.rows,scope.detail || scope.name,scope.meeting,scope.facts)
      at('.ag-context').textContent = (packet.purpose || packet.scope)+' · Snapshot through '+pretty(D.date)+' · Partial coverage'
      for (const el of host.querySelectorAll('[data-format]')) el.setAttribute('aria-pressed',String(el.dataset.format===format))
      payload = format==='json' ? JSON.stringify(packet,null,2) : (scope.market ? window.marketFiles.markdown(packet) : markdown(packet))
      if (format==='json') pre.innerHTML=highlight(payload)
      else pre.textContent=payload
      pre.scrollTop = 0
    }
    select.onchange=render
    for (const el of host.querySelectorAll('[data-format]')) el.onclick=()=>{format=el.dataset.format; render()}
    for (const button of host.querySelectorAll('[data-copy]')) button.onclick=async()=>{
      const isGuide = button.dataset.copy==='guide'
      const text = isGuide ? guideUrl : payload
      let copied = false
      try {await navigator.clipboard.writeText(text); copied=true} catch {
        const box=document.createElement('textarea')
        box.className='ag-clipboard'
        box.value=text
        host.append(box)
        box.select()
        try {copied=document.execCommand('copy')} catch {}
        box.remove()
        button.focus({preventScroll:true})
      }
      if (!copied) {
        const range=document.createRange()
        range.selectNodeContents(isGuide ? at('.ag-address a') : pre)
        const selection=window.getSelection()
        selection.removeAllRanges()
        selection.addRange(range)
      }
      announce(copied ? (isGuide ? 'Public guide link copied' : 'Evidence copied') : 'Text selected. Use your device’s Copy command.')
    }
    at('#ag-save').onclick=()=>{
      const type=format==='json'?'application/json':'text/markdown'
      const url=URL.createObjectURL(new Blob([payload],{type:type+';charset=utf-8'}))
      const a=document.createElement('a')
      a.href=url
      a.download='security-market-pulse-'+D.date+'.'+format
      a.click()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
    }
    render()
  }
})()
