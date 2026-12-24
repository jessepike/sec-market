#!/usr/bin/env bash
# Standalone reader and matching machine entry points for the local design review.
set -euo pipefail
cd "$(dirname "$0")"
node <<'JS'
const fs = require('node:fs')
const vm = require('node:vm')
const read = path => fs.readFileSync(path, 'utf8')
const base = '../reader-prototype/'
const D = JSON.parse(read(base + 'data.json'))
D.performance = JSON.parse(read('performance.json'))
// Local illustration only. Supplement the existing deal, retaining the original filing records.
const deal = D.feed.find(event => event.group === 'ownership' && event.company === 'crwd')
if (!deal || deal.date !== '2026-11-23') throw Error('The prototype expects the pinned CrowdStrike deal')
deal.items.push({
  company:'crwd', date:'2026-11-23', source:'CrowdStrike announcement',
  url:'https://ir.crowdstrike.com/news-releases/news-release-details/crowdstrike-acquire-zscaler-bringing-network-security-and-zero',
  text:'CrowdStrike said the companies would operate separately until closing. It described a single Falcon Flex contract as an option after closing, subject to shareholder and regulatory approvals.'
})
const json = JSON.stringify(D).replaceAll('<', '\\u003c')
const write = (path, str) => fs.writeFileSync(path, str.replace(/\r\n/g, '\n').replace(/[ \t]+$/gm,'').trimEnd() + '\n')

// Bundle the site's Latin font subsets with their original SIL licenses.
const fontDir = '../../../web/public/assets/fonts/'
const families = [
  ['Archivo', '600 800'], ['IBM Plex Sans', '400 600'], ['IBM Plex Mono', '400']
]
const latin = read('../../../web/src/fonts.css').split('/* latin */').slice(1).map(text => text.split('}')[0])
const fonts = families.map(([name, weights]) => {
  const entry = latin.find(text => text.includes(`font-family: '${name}'`))
  const file = entry.match(/url\(\/assets\/fonts\/([^()]+)\)/)[1]
  const license = fs.readdirSync(fontDir).find(path => path.startsWith(name.toLowerCase().replaceAll(' ','') + '-OFL-'))
  return `/* ${read(fontDir + license)} */\n@font-face{font-family:'${name}';font-weight:${weights};font-style:normal;font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(fontDir + file).toString('base64')}) format('woff2')}`
}).join('\n')

// Use the same export functions offline and in the human-facing view.
const context = { D, window:{} }
vm.runInNewContext(read('market-agent.js'), context)
vm.runInNewContext(read('agent.js'), context)
const index = context.window.marketFiles.index()
write('market-index.json',JSON.stringify(index,null,2))
fs.mkdirSync('months',{recursive:true})
for (const month of index.months) {
  const rows = D.year.filter(e=>e.date.startsWith(month.id+'-'))
  write(month.dataUrl, JSON.stringify(context.window.marketFiles.packet(rows,month.id),null,2))
}
write('market.json',JSON.stringify(context.window.marketFiles.packet(D.year,'All market events'),null,2))
const { brief, markdown, guide } = context.window.pulseFiles
const whole = brief(D.feed, 'All changes')
const {performance:performanceData,...snapshotData}=D
write('snapshot.json', JSON.stringify({...snapshotData, about:whole.about, limits:whole.limits, window:whole.window},null,2))
write('index.md', markdown(whole))
write('llms.txt', guide())

const styles = [fonts, ...[base+'base.css', base+'explore.css', 'pulse.css','agent.css','human.css','watch.css','market.css','performance.css','visit.css','compare.css','diligence.css','terms.css','overlay.css','room.css','continuity.css','security-sample.css','front.css','portfolio.css','pair-view.css','redline-view.css','risk-view.css','register-view.css','priority-view.css'].map(read)].join('\n')
const script = ['const D = ' + json, ...['sample.js',base+'explore.js','pulse.js','market-agent.js','agent.js','overlay.js','watch-store.js','security-sample.js','watch.js','performance.js','market.js','visit.js','compare.js','journey.js','contract-reader.js','contract-match.js','contract-import.js','agreement-pair.js','pair-view.js','redlines.js','residual.js','register-model.js','risk-view.js','register-view.js','priority-view.js','redline-view.js','terms.js','continuity.js','diligence.js','portfolio.js','human.js'].map(read)].join('\n;\n')
if (/<\/script/i.test(script) || /<\/style/i.test(styles)) throw Error('Unexpected closing tag')
new vm.Script(script)
const document = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="robots" content="noindex,nofollow">
<title>Security Market Pulse</title>
<link rel="help" type="text/plain" title="Guide for agents" href="./llms.txt">
<link rel="alternate" type="application/json" title="Snapshot through ${D.date}" href="./snapshot.json">
<link rel="alternate" type="application/json" title="Performance data" href="./performance.json">
<link rel="alternate" type="application/json" title="Market index" href="./market-index.json">
<link rel="alternate" type="application/json" title="12 months of market events" href="./market.json">
<link rel="alternate" type="text/markdown" title="30 days of supplier changes" href="./index.md">
<link rel="license" href="${whole.about.licenseUrl}">
<style>
${styles}
</style>
</head>
<body>
<div id="app"></div>
<dialog id="drawer"></dialog>
<script>
${script}
</script>
</body>
</html>`
write('index.html', document)
console.log('Packaged index.html, llms.txt, snapshot.json, index.md, market-index.json and market.json for ' + D.date)
JS
