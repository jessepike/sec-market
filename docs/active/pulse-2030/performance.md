# Performance snapshot specification

This local prototype adds sourced quarter revenue, closing share prices, and counts of still-open job postings. It does not change the production collector or certification. Personal standards read at commit 122603304725722f555b1a5030a04b7db98d0b56. Market Pulse is T2 with public data; this local prototype uses existing tools.

`performance.json` attaches as `D.performance`. `asOf` is 2026-12-22. Every existing supplier ID has `quarters`, `stock`, and `hiring`; unavailable sections are null. Series run oldest first. No example figures are used.

Revenue contains up to eight dated USD quarter totals and SEC filing URLs, using the existing generated EDGAR facts only for certified suppliers. Each latest quarter must match the existing supplier snapshot.

Share prices cover listed companies only, excluding product and segment rows and explicitly delisted tickers. Yahoo daily closing prices retain their currency. Returns are percentage price changes, rounded to one decimal, from the latest close on or before December 22 to the last close on or before 30, 90, or 365 calendar days earlier. A missing baseline yields null. These are price returns, exclude dividends, and are not investment advice. The graph contains the trailing year of daily closes.

Hiring uses public employer-linked Ashby or Greenhouse boards. Its independent capture date is recorded. `count` is the number of open listings at capture. `recent` is the count still open and published in the trailing 30 calendar days including capture day; `previous` is the preceding 30 days. Twelve consecutive seven-day bins end after capture day; each bin records its starting date. These cohorts cannot establish historical hiring, filled jobs, or historical open-role totals. Listings without reliable publication dates contribute only to the total. No applicant or personal data is retained.

The preparation script uses only Python standard libraries and public HTTP requests. Failures produce null sections and explicit coverage notes. The local page loads the saved file without external requests. Tests check returns, date boundaries, supplier identity, sort order and source URLs. Prototype thresholds compare these saved measurements; they do not run a scheduler or send alerts.

Market Pulse is T2 with public data. This artifact remains an isolated local prototype. Funding retains the original reported amount/date/URL and adds `fundingMillions` only for unambiguous USD amounts. Raw dollar figures convert to millions; qualifiers and lower bounds yield null. Company revenue and funding disclosures are copied with their original source URLs for direct agent use; product and segment disclosures remain null.

## Saved capture and limits

The December 23, 2026 capture contains 16 certified supplier revenue histories, 23 listed-company price histories, and 13 public hiring boards. No requested capture failed. Hiring covers 7AI, Okta, Cloudflare, Rubrik, Zscaler, Axonius, JFrog, Netskope, BigID, Wiz, Tenable, Semgrep, and Snyk. Greenhouse board metadata positively identifies each employer; the retained `employerUrl` points to that metadata when a direct employer careers link was unavailable. Ashby links were confirmed on the 7AI, Semgrep, and Snyk careers pages. All captured listings on these boards had publication dates. Totals count unique board listing IDs; one listing can cover several locations or vacancies.

All other hiring records remain null. A missing record means no public board was confirmed in this bounded prototype. It does not mean the employer has no vacancies. This snapshot has no automatic refresh, historical vacancy archive, completed-hire data, or headcount trend. Publication dates can reflect reposting. The two 30-day cohorts are sampled from listings still open at capture, so their comparison is affected by roles closing.

Revenue histories retain the existing certification scope. Yahoo prices and job-board counts have their own sources and are not certified SEC figures. Product and segment rows have no duplicate issuer series. Prices remain in their original currency; Trend Micro uses 4704.T and JPY. Price history and return availability depend on listing history.

Run `orb run -m dev python3 /mnt/mac/Users/jessepike/code/projects/sec-market-worktrees/ui-review-20261223/docs/active/pulse-2030/prepare-performance.py` to recapture. Add `--extend` to retain already saved stock records for the same cutoff and hiring records captured on the same UTC date while adding newly configured boards. A plain run refreshes every configured source. Saved JSON is read back after writing. Four targeted tests pass using Python's standard unittest module in OrbStack; they cover calendar returns and absent baselines, hiring cohort boundaries, dollar-unit parsing, and saved identities/dates/source coverage.
