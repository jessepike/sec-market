# Local PDF text reader

The prototype loads `pdf-reader.min.js` only after a PDF is selected. Keep this directory beside the prototype’s `index.html`. The script includes the text reader and local worker source from Mozilla PDF.js. The wrapper starts a fresh worker from a browser blob for each PDF so that the preview also works from disk. It passes the selected bytes directly and terminates the worker after parsing. The reader has no document store or upload endpoint.

This is a text aid. A scan requires text recognition first. Some PDFs need extra character maps or fonts that this package omits. Columns, reading order and pagination can change. Compare proposed passages with the original. DOCX extraction uses built-in browser APIs and reads the main document body only. It excludes headers, footers, footnotes and embedded attachments.

## Source and license

- Mozilla PDF.js, npm `pdfjs-dist@6.5.438`, upstream build `0a4153349`, Apache 2.0. See [the license](PDFJS-LICENSE.txt).
- Source package integrity is `sha512-vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA==`.
- esbuild 0.28.2 bundles the worker as a classic script and embeds it as text alongside the PDF.js APIs. esbuild substitutes the local script URL for the module URL. The resulting bundle has SHA-256 `21df680ddefc167241658192f44b5a172c878dc0e7c3b1833ec0c4b19bcd4e1c`.

## Rebuild in the dev VM

Run from this directory in a Bash shell inside OrbStack dev. This is an optional maintainer step. Opening the preview requires no installation.

```bash
set -eu
target="$PWD"
cd "$(mktemp -d)"
npm install --no-audit --no-fund --ignore-scripts --no-save esbuild@0.28.2
npm pack --silent pdfjs-dist@6.5.438
archive=pdfjs-dist-6.5.438.tgz
test "$(openssl dgst -sha512 -binary "$archive" | openssl base64 -A)" = 'vg8Pw1x+AFKy4AMDvhuWl5cOYV8d698UoEANoFFhc79hqXDnZQqnOXoxw3HG907WHOg1JYOvLhP756boddFxpA=='
tar xzf "$archive" package/LICENSE package/build/pdf.min.mjs package/build/pdf.worker.min.mjs
cat > pulse-pdf.mjs <<'JS'
export {getDocument, PDFWorker} from './package/build/pdf.min.mjs'
export {default as source} from './worker.txt'
JS
opts=(--bundle --format=iife --minify --define:import.meta.url=location.href --target=es2024 --legal-comments=inline)
node_modules/.bin/esbuild package/build/pdf.worker.min.mjs "${opts[@]}" --outfile=worker.txt
node_modules/.bin/esbuild pulse-pdf.mjs "${opts[@]}" --global-name=pulsePdf \
  --banner:js='/*! Mozilla PDF.js 6.5.438, Copyright 2024 Mozilla Foundation. Apache 2.0. Bundled by Security Market Pulse for local text extraction. See PDFJS-LICENSE.txt and README.md. */' \
  --outfile="$target/pdf-reader.min.js"
cp package/LICENSE "$target/PDFJS-LICENSE.txt"
sha256sum "$target/pdf-reader.min.js"
```
