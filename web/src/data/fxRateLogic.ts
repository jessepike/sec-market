/**
 * Quarter-average exchange rates from the Federal Reserve's H.10 historical table for the Japanese
 * yen (https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm), the page the daily collector
 * archives as `trend-micro:citation:fed-h10-jpy` (D-168). A fixed parser, no model. The average is
 * used only for this site's dollar conversion of a yen figure; it is never a company figure.
 */
export const FED_H10_JPY_URL = 'https://www.federalreserve.gov/releases/h10/hist/dat00_ja.htm'
export const FED_H10_JPY_SOURCE_ID = 'trend-micro:citation:fed-h10-jpy'

export interface H10Row { date: string; value: number | null }
export interface QuarterAverage {
  periodEnd: string
  start: string
  perUsd: number
  days: number
  missing: number
  first: { date: string; value: number }
  last: { date: string; value: number }
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']

/** Every row of the yen table, oldest first. Any row that does not read cleanly refuses the page. */
export function parseH10Table(html: string): H10Row[] {
  if (!/<table class="pubtables"[^>]*title="Historical Rates for the Japanese Yen\s*"/.test(html)) throw new Error('Not the H.10 Japanese yen table')
  const start = html.indexOf('<table class="pubtables"')
  const body = html.slice(start, html.indexOf('</table>', start))
  const cells = [...body.matchAll(/<tr>\s*<th id="r\d+" headers="a1">\s*([^<]*?)\s*<\/th>\s*<td headers="[^"]*">\s*([^<]*?)\s*<\/td>\s*<\/tr>/g)]
  const rowCount = (body.match(/<tr>/g) ?? []).length
  if (!cells.length || cells.length !== rowCount) throw new Error(`H.10 table has ${rowCount} rows, ${cells.length} readable`)
  const rows = cells.map(([, day, rate]) => {
    const m = day.match(/^(\d{1,2})-([A-Z]{3})-(\d{2})$/)
    const month = m ? MONTHS.indexOf(m[2]) + 1 : 0
    if (!m || !month) throw new Error(`Unreadable H.10 date ${day}`)
    const date = `20${m[3]}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`
    if (rate === 'ND') return { date, value: null }
    if (!/^\d{2,3}\.\d{2,4}$/.test(rate)) throw new Error(`Unreadable H.10 rate ${rate} on ${date}`)
    return { date, value: Number(rate) }
  })
  for (let i = 1; i < rows.length; i++) if (rows[i].date <= rows[i - 1].date) throw new Error(`H.10 dates out of order at ${rows[i].date}`)
  return rows
}

const quarterStart = (periodEnd: string) => {
  const m = periodEnd.match(/^(\d{4})-(03-31|06-30|09-30|12-31)$/)
  if (!m) throw new Error(`Not a calendar quarter end: ${periodEnd}`)
  return `${m[1]}-${{ '03-31': '01', '06-30': '04', '09-30': '07', '12-31': '10' }[m[2]]}-01`
}

/**
 * The mean of every published daily rate in the calendar quarter ending `periodEnd`. The table
 * must already run past the quarter (a later date is listed), so a partly published quarter is
 * never averaged.
 */
export function quarterAverage(rows: H10Row[], periodEnd: string): QuarterAverage {
  const start = quarterStart(periodEnd)
  if (!rows.length || rows[0].date > start) throw new Error(`H.10 table starts after ${start}`)
  if (rows[rows.length - 1].date <= periodEnd) throw new Error(`H.10 table does not yet run past ${periodEnd}`)
  const inQuarter = rows.filter(r => r.date >= start && r.date <= periodEnd)
  const priced = inQuarter.filter((r): r is { date: string; value: number } => r.value !== null)
  if (priced.length < 55) throw new Error(`Only ${priced.length} H.10 rates in the quarter ended ${periodEnd}`)
  const mean = priced.reduce((sum, r) => sum + r.value, 0) / priced.length
  return { periodEnd, start, perUsd: Math.round(mean * 1000) / 1000, days: priced.length, missing: inQuarter.length - priced.length,
    first: priced[0], last: priced[priced.length - 1] }
}
