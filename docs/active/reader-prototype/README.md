# Security Market Pulse reader prototype

Open [the standalone prototype](index.html) in a browser. It works offline. Links to evidence, the method and the public site need a connection. This is a local design proposal with a fixed snapshot. It does not refresh or publish.

On a phone, check whether the first two changes and their source links fit before scrolling. Try the funding filter and open Xage Security to compare the round with total funding. Open partial coverage to see what the last check missed. Search for CRWD to compare the company and product results. On Market, the timeline opens on the latest month.

## Data and packaging

The snapshot uses the December 22, 2026 public tracker data from preview commit `9620edfa`. It includes the approved funding grouping. The 16 event headlines are specific to this snapshot. [The preparation script](prepare.ts) uses the tracker’s grouped records, sources, company data and coverage counts. For Cyera and Xage, the newer dated announcements supply the funding figure shown on the company page.

Run these commands from the project root inside OrbStack dev. Packaging reads [the saved data](data.json), the stylesheets and the two local scripts. It requires Node and no package installation. The browser check uses Python Playwright with Chromium.

```sh
bash docs/active/reader-prototype/build.sh
python3 docs/active/reader-prototype/smoke.py --screenshots /tmp/pulse-screens
```

To recreate the snapshot from the pinned checkout with the web dependencies available, run the following from the same project root. The script checks the snapshot date and event identifiers before writing.

```sh
cd docs/active/reader-prototype
../../../web/node_modules/.bin/tsx --tsconfig ../../../web/tsconfig.app.json prepare.ts
```
