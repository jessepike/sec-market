Trend Micro's Q3 2026 results release (IL-012, SEC-080), retrieved on the owner's Mac because the
collector's GitHub runner gets HTTP 403 from the article pages (the RSS feed itself answers 200).

| File | What it is |
|---|---|
| `2026-11-12-q3-2026.html.gz` | The page bytes exactly as served, gzip-compressed. Uncompressed SHA-256 `94a6ae8c788e452c300bcf293ef20e3fe46e8a1ff1082690a594d61e528cd554`, 398,206 bytes |
| `2026-11-12-q3-2026.txt` | The release body as `filingText()` reads it, from the headline to "Forward Looking Statements", unedited |

- URL: https://newsroom.trendmicro.com/2026-11-12-Trend-Micro-Reports-Q3-2026-Results-with-9-Net-Sales-Growth-and-an-18-Operating-Margin
- Listed in the newsroom RSS feed (`trend-micro:official:2`) with pubDate `Thu, 12 Nov 2026 12:15:00 -0500`.
- Retrieved 2026-12-13T20:19:22Z, HTTP 200, `server: cloudflare`, plain curl client, no cookies.

Verified on 2026-12-13 (checked by `tests/trend-micro-release.test.ts`):

| Item | The release says |
|---|---|
| Period | "the third quarter ended September 30, 2026" |
| Currency | Japanese yen. Net sales are stated only in yen; no US dollar figure for net sales |
| Revenue | "Consolidated net sales were ¥75.3 billion." |
| Year over year | "a 9% year-over-year increase in consolidated net sales" (a whole percent; no prior-year yen figure in the text) |
| Also stated | ARR US$1.76 billion, at a constant ¥155.95 per US$1 |
