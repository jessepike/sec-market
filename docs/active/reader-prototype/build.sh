#!/usr/bin/env bash
# Package the saved Dec 22 snapshot and UI. No network, dependencies or live operations.
set -euo pipefail
cd "$(dirname "$0")"
node <<'JS'
const fs = require('node:fs')
const vm = require('node:vm')
const read = path => fs.readFileSync(path, 'utf8')
const snapshot = JSON.stringify(JSON.parse(read('data.json'))).replaceAll('<', '\\u003c')
const styles = ['base.css', 'home.css', 'explore.css'].map(read).join('\n')
const script = ['const D = ' + snapshot, read('explore.js'), read('home.js')].join('\n;\n')
if (/<\/script/i.test(script) || /<\/style/i.test(styles)) throw Error('Unsafe closing tag')
new vm.Script(script)
const document = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="robots" content="noindex,nofollow">
<title>Security Market Pulse</title>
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
</html>
`
fs.writeFileSync('index.html', document)
console.log('Standalone index.html saved, ' + Buffer.byteLength(document) + ' bytes.')
JS
