Item text of the two 8-Ks that report the CrowdStrike and Zscaler merger agreement, as `filingText()` in
`scripts/sec-verify/debt-excerpt.mjs` reads them (Item 1.01 up to Item 9.01, unedited). Taken 2026-12-13
from the filing bodies retained in the evidence archive (`refs/archive/market-evidence` in the private
repository, archive head cdae4eb), which the collector fetched from sec.gov on 2026-11-23. Each source
SHA-256 is the name of its object in the archive (`state/objects/<sha256>`).

| File (accession) | Filing | Source SHA-256 |
|---|---|---|
| `crwd-0001104659-26-130785.txt` | CrowdStrike 8-K Item 1.01, filed 2026-11-23 (`tm2630454d1_8k.htm`) | `f0adc4a6e9eb104845a6a83a314319715b33d1ea7216a62f23e8dced56299837` |
| `zscaler-0001193125-26-471211.txt` | Zscaler 8-K Item 1.01, filed 2026-11-23 (`d115803d8k.htm`) | `eae29af9279ef4cd1f157cded5ac26a342302f8afeac1d8118640aa588ffc562` |

Cash, mixed and undisclosed consideration are covered by short synthetic filings in
`tests/merger-consideration.test.ts`.
