/**
 * Fixed parser for the quarterly results releases of a public supplier that is not an SEC filer
 * (SEC-080), read from the release's PR Newswire copy. No model is involved. Every figure must be
 * stated once, in one of the sentence forms the company has used; anything else refuses the page,
 * and the refresh keeps its last good record.
 */

export interface ParsedCompanyRelease {
  /** Calendar quarter end, YYYY-MM-DD. */
  periodEnd: string
  /** "Q3 2026" */
  period: string
  /** Dateline date of the release, YYYY-MM-DD. */
  releaseDate: string
  currency: 'JPY'
  /** Consolidated net sales in yen. */
  netSales: number
  /** The company's own year-over-year growth in net sales, whole percent. */
  yoyGrowthPct: number
  /** The company's own dollar equivalent, when the release states one. */
  companyUsd: { usd: number; yenPerUsd: number } | null
  /** Company-wide ARR as stated in US dollars, e.g. "$1.76 billion" or ">$1.7 billion". */
  arr: string | null
  /** The sentences each figure was read from, for the evidence excerpt. */
  quotes: string[]
}

const MONTHS: Record<string, string> = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' }
const QUARTER_ENDS: Record<string, string> = { '03': '31', '06': '30', '09': '30', '12': '31' }
const ORDINAL: Record<string, number> = { first: 1, second: 2, third: 3, fourth: 4 }

const entities = (s: string) => s.replace(/&nbsp;|&#160;|&#xa0;/gi, ' ').replace(/&yen;|&#165;|&#xa5;/gi, '¥')
  .replace(/&amp;/gi, '&').replace(/&#8217;|&rsquo;/gi, '’').replace(/&#8482;|&trade;/gi, '™')

/** Visible text of the article, from "News provided by" to the "SOURCE" line; never the sidebars. */
export function articleText(html: string, issuer: string): string {
  const text = entities(html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
  const start = text.indexOf(`News provided by ${issuer}`)
  const end = start < 0 ? -1 : text.indexOf(`SOURCE ${issuer}`, start)
  if (start < 0 || end < 0) throw new Error('No PR Newswire article body for the issuer')
  return text.slice(start, end)
}

const isoDate = (month: string, day: string, year: string) => {
  const m = MONTHS[month.slice(0, 3)]
  if (!m) throw new Error(`Unknown month "${month}"`)
  return `${year}-${m}-${day.padStart(2, '0')}`
}

/** Exactly one distinct value across all matches of all forms, or the page is refused. */
function one<T>(label: string, text: string, forms: [RegExp, (m: RegExpMatchArray) => T][]): { value: T; quote: string } {
  const found: { value: T; quote: string }[] = []
  for (const [re, read] of forms) for (const m of text.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) found.push({ value: read(m), quote: m[0] })
  const distinct = new Set(found.map(f => JSON.stringify(f.value)))
  if (distinct.size !== 1) throw new Error(`${label}: ${distinct.size === 0 ? 'not stated' : 'stated with different values'}`)
  return found[0]
}

const MONTH = '(January|February|March|April|May|June|July|August|September|October|November|December)'

export function parseCompanyRelease(html: string, issuer = 'Trend Micro Incorporated'): ParsedCompanyRelease {
  const text = articleText(html, issuer)
  const ended = (m: string, d: string, y: string) => isoDate(m, d, y)
  const period = one('Quarter end', text, [
    [new RegExp(`\\b(first|second|third|fourth) quarter ended ${MONTH} (\\d{1,2}), (\\d{4})`), m => ({ q: ORDINAL[m[1]], end: ended(m[2], m[3], m[4]) })],
    [new RegExp(`\\b(first|second|third|fourth)-quarter (\\d{4}) financial earnings, ending ${MONTH} (\\d{1,2}), (\\d{4})`), m => ({ q: ORDINAL[m[1]], end: ended(m[3], m[4], m[5]) })],
    [new RegExp(`\\b(fourth) quarter and fiscal year (\\d{4}), ending ${MONTH} (\\d{1,2}), (\\d{4})`), m => ({ q: ORDINAL[m[1]], end: ended(m[3], m[4], m[5]) })],
  ])
  const { q, end } = period.value
  const mm = end.slice(5, 7)
  if (QUARTER_ENDS[mm] !== end.slice(8) || Number(mm) / 3 !== q) throw new Error('Quarter end is not the stated calendar quarter')
  const dateline = one('Release date', text, [
    [/\b([A-Z][a-z]{2,8})\.? (\d{1,2}), (\d{4}) \/PRNewswire\/ --/, m => isoDate(m[1], m[2], m[3])],
  ])
  const sales = one('Consolidated net sales', text, [
    [/For this quarter, Trend Micro posted consolidated net sales of ([\d,]+) million Yen \(or US \$ ?([\d,]+) million, ([\d.]+) JPY = 1 ?USD\)/,
      m => ({ yen: Number(m[1].replaceAll(',', '')) * 1e6, usd: Number(m[2].replaceAll(',', '')) * 1e6, rate: Number(m[3]) })],
    [/Consolidated net sales were ¥(\d+(?:\.\d)?) billion\./, m => ({ yen: Math.round(Number(m[1]) * 10) * 1e8, usd: 0, rate: 0 })],
  ])
  const growth = one('Net sales growth', text, [
    [/reported a (\d{1,2})% year-over-year (increase|decrease) in consolidated net sales/, m => Number(m[1]) * (m[2] === 'decrease' ? -1 : 1)],
    [/\b(Increase|Decrease) of (\d{1,2})% YoY in total company net sales/, m => Number(m[2]) * (m[1] === 'Decrease' ? -1 : 1)],
    [/reporting (\d{1,2})% and \d{1,2}% year-over-year net sales growth\**, respectively/, m => Number(m[1])],
  ])
  let arr: { value: string; quote: string } | null = null
  try {
    arr = one('ARR', text, [
      [/Company-wide annual recurring revenue \(ARR\) reached US\$(\d+(?:\.\d+)?) billion/, m => `$${m[1]} billion`],
      [/annual recurring revenue \(ARR\) exceeding U\.S\. \$(\d+(?:\.\d+)?) Billion/, m => `>$${m[1]} billion`],
    ])
  } catch { arr = null }
  if (dateline.value <= end) throw new Error('Release dated before its quarter ended')
  if (!(sales.value.yen > 0)) throw new Error('Non-positive net sales')
  const companyUsd = sales.value.usd > 0 ? { usd: sales.value.usd, yenPerUsd: sales.value.rate } : null
  if (companyUsd && Math.abs(sales.value.yen / companyUsd.yenPerUsd - companyUsd.usd) > 0.01 * companyUsd.usd) throw new Error('Company dollar equivalent does not match its stated rate')
  return { periodEnd: end, period: `Q${q} ${end.slice(0, 4)}`, releaseDate: dateline.value, currency: 'JPY', netSales: sales.value.yen,
    yoyGrowthPct: growth.value, companyUsd, arr: arr?.value ?? null, quotes: [period.quote, sales.quote, growth.quote, ...(arr ? [arr.quote] : [])] }
}

/** "¥75.3 billion" from yen. */
export const yenBillions = (yen: number) => `¥${(yen / 1e9).toFixed(1)} billion`
