// AUTO-002 Phase 2 (D-91): an 8-K Item 2.03 event quotes the filing's own
// description of the obligation. Pure text extraction, no model: find the
// Item 2.03 section (or the Item 1.01 section it incorporates by reference),
// drop the item title and leading subheadings, join the hard-wrapped lines,
// and take the opening prose up to 450 characters. The
// quote is not certified and may not state an amount; the linked filing has
// the full text. Returns null when there is no such prose, and the caller
// falls back to the item label. When the opening does not reach the size of
// the obligation, debtAmountQuotes() quotes the words that state it (IL-007).

const ENTITIES = { '&amp;': '&', '&nbsp;': ' ', '&#160;': ' ', '&#8217;': '’', '&rsquo;': '’', '&#8220;': '“', '&#8221;': '”', '&ldquo;': '“', '&rdquo;': '”', '&#8212;': '—', '&mdash;': '—', '&#8211;': '–', '&ndash;': '–', '&quot;': '"', '&#36;': '$' }

export function filingText(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[#a-z0-9]+;/gi, m => ENTITIES[m.toLowerCase()] ?? ' ')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

const HEADING = /(?:^|\n)(Item\s*(\d\.\d{2})[^\n]{0,160})(?=\n|$)/gi
// Wrapped lines of the Item 2.03 / 1.01 titles, which are not description.
const TITLE = /Direct Financial Obligation|Off-Balance Sheet Arrangement|Entry into a Material Definitive Agreement/i
const isHeading = line => !/incorporated|of this (current )?report/i.test(line)

/** Body of a section: from its last heading line to the next heading line. */
function section(text, item) {
  const heads = [...text.matchAll(HEADING)].filter(m => isHeading(m[1])).map(m => ({ item: m[2], at: m.index + (m[0].startsWith('\n') ? 1 : 0), line: m[1] }))
  const mine = heads.filter(h => h.item === item).at(-1)
  if (!mine) return ''
  const next = heads.find(h => h.at > mine.at)
  return text.slice(mine.at + mine.line.length, next ? next.at : undefined)
}

/** Body lines with the item title, wrapped title lines and leading subheadings removed, joined into prose. */
function prose(body) {
  const lines = body.split('\n').map(l => l.trim()).filter(l => l && !TITLE.test(l))
  // A leading subheading ("Indenture and Notes") is short and has no closing punctuation.
  while (lines.length && lines[0].length < 80 && !/[.;:,)”’"]$/.test(lines[0])) lines.shift()
  return lines.join(' ').replace(/\s+/g, ' ').trim()
}

const REFERENCE = /incorporated (?:herein )?by reference/i

/**
 * The opening of the filing's own description of the obligation: the Item 2.03
 * text, or the Item 1.01 text when 2.03 only incorporates 1.01 by reference,
 * cut at the last sentence end within 450 characters (or at a word boundary).
 * Filings wrap lines mid-sentence, so lines are joined before anything is read.
 */
export function debtExcerpt(html) {
  return cut(obligation(html))
}

/** The whole description debtExcerpt opens: the Item 2.03 text, or the Item 1.01 text it incorporates. */
function obligation(html) {
  const text = filingText(html)
  const own = section(text, '2.03')
  const joined = own.replace(/\s+/g, ' ')
  const ref = /Item\s*(\d\.\d{2})[^.]*?incorporated/i.exec(joined)
  return ref || REFERENCE.test(joined) ? (ref?.[1] === '1.01' ? prose(section(text, '1.01')) : '') : prose(own)
}

// A dollar figure of at least a million, written out or in words.
const USD = String.raw`\$\s?(?:\d[\d,]*(?:\.\d+)?\s(?:million|billion)|\d{1,3}(?:,\d{3}){2,})`
/** Ways a filing states the size of the obligation it is reporting. */
const SIZE = [
  new RegExp(`aggregate principal amount of (?:up to )?${USD}`, 'i'),
  new RegExp(`${USD} (?:in )?(?:aggregate )?principal amount`, 'i'),
  new RegExp(`(?:facility|facilities|commitments?|term loans?) (?:in an? (?:aggregate )?(?:principal )?amount )?(?:of|totaling) (?:up to )?${USD}`, 'i'),
  new RegExp(`${USD} (?:[a-z-]+ ){0,4}(?:credit facility|term loans?|commitments)`, 'i'),
]
/** One figure per series: "the aggregate principal amount of the 2028 Notes sold in the offering was $1.25 billion". */
const SERIES = new RegExp(`the aggregate principal amount of the [^,;.$]{1,60} was ${USD}`, 'gi')
// Figures for older debt, thresholds, optional increases and planned deals are not the size of this one.
const OTHER = /\b(?:repa(?:y|id|yment)|repurchase|redeem|refinanc\w*|outstanding (?:aggregate )?principal|incremental|less than|at least|excess of|exceeds?|intends?|may (?:also )?(?:request|elect|increase))\b|per \$1,000|from \$/i
const ABBREVIATED = /(?:\b(?:Inc|Corp|Co|Ltd|No|Bros)|\b[A-Z])$/

function sentences(flat) {
  const out = []
  let start = 0
  for (const m of flat.matchAll(/\.(?=\s+[A-Z‘(])/g)) {
    if (ABBREVIATED.test(flat.slice(start, m.index))) continue
    out.push(flat.slice(start, m.index + 1).trim())
    start = m.index + 1
  }
  return [...out, flat.slice(start).trim()]
}

/** The size pattern must hold the sentence's first dollar figure, so the first figure is the size. */
const statesSize = s => !OTHER.test(s) && SIZE.some(re => { const m = re.exec(s); return m && s.indexOf('$') >= m.index })

/**
 * The filing's own words for the size of the obligation, when the opening excerpt does not reach
 * them: the first sentence of the same text that states it, or one clause per series of notes.
 * Each entry is verbatim. Returns [] when the opening already states a size, or when the filing
 * states none (an amendment that only changes covenants, a lease).
 */
export function debtAmountQuotes(html) {
  const flat = obligation(html).replace(/[“”]/g, m => (m === '“' ? '‘' : '’'))
  const opening = cut(flat)
  if (!opening || SIZE.some(re => re.test(opening))) return []
  for (const s of sentences(flat)) {
    const series = OTHER.test(s) ? [] : [...s.matchAll(SERIES)].map(m => m[0])
    if (series.length > 1) return series
    if (series.length === 1 || statesSize(s)) return s.length <= 460 ? [s] : series
  }
  return []
}

/** Converts inner double quotes and cuts at the last sentence end within 450 characters (or at a word boundary). */
function cut(prosed) {
  if (REFERENCE.test(prosed.slice(0, 200))) return null
  // Inner quotes become single quotes; EDGAR often pads defined terms, (“ Parent ”) -> (‘Parent’).
  const flat = prosed.replace(/[“”]/g, m => (m === '“' ? '‘' : '’')).replace(/‘\s+/g, '‘').replace(/\s+’(?=\))/g, '’')
  if (flat.length < 60) return null
  if (flat.length <= 450) return flat
  const window = flat.slice(0, 450)
  const ends = [...window.matchAll(/[.;](?=\s+[A-Z‘"(])/g)].map(m => m.index + 1).filter(i => i >= 150)
  return ends.length ? window.slice(0, ends.at(-1)) : `${window.slice(0, window.lastIndexOf(' '))}…`
}

const MERGER = /Agreement and Plan of Merger|Merger Agreement|Agreement and Plan of Reorganization/i

/**
 * An 8-K Item 1.01 that reports a signed merger agreement: the opening of the Item 1.01 text,
 * or null when the item is some other material agreement (a credit line, a lease, a supply deal).
 * A merger is announced under Item 1.01 when it is signed; Item 2.01 only follows at closing,
 * months later, so without this a signed deal stayed off the site until its proxy or its close.
 */
export function mergerExcerpt(html) {
  const own = prose(section(filingText(html), '1.01'))
  if (!MERGER.test(own.slice(0, 600))) return null
  return cut(own)
}

const SUFFIX = /,?\s+(?:Inc|Ltd|LLC|Corp|Corporation|Co|plc|N\.V|S\.A|L\.P|Limited|Holdings|Group)\.?$/i
const short = name => { let n = name.trim(); while (SUFFIX.test(n)) n = n.replace(SUFFIX, '').trim(); return n }

/** The company a merger agreement defines as `terms` (e.g. ‘Parent’), read from the quote. */
function definedParty(quote, terms) {
  const re = new RegExp(`([A-Z][A-Za-z0-9&'’ .-]*?(?:,\\s*(?:Inc|Ltd|LLC|Corp|Co|plc|N\\.V|S\\.A|L\\.P|Limited)\\.?)?),\\s+an?\\s+[^()]{0,160}?\\((?:the\\s+)?[‘'](?:${terms})[’']\\)`)
  const m = re.exec(quote)
  if (!m) return null
  const name = short(m[1].split(/\s+(?:and|with|among|between|by|of)\s+/).pop())
  return /^[A-Z]/.test(name) && name.length <= 60 && !/[.]/.test(name) ? name : null
}

/** Acquirer and target as the merger agreement defines them, or null when either cannot be read. */
export function mergerParties(quote) {
  const acquirer = definedParty(quote, 'Parent|Acquiror|Acquirer|Buyer|Purchaser')
  const target = definedParty(quote, 'Company|Target')
  return acquirer && target && acquirer !== target ? { acquirer, target } : null
}

// IL-014: what a merger agreement gives for each target share, in its own words. The clause runs
// from "the right to receive" to the defined term that names it, the shares' par value, "together
// with" or the end of the sentence. Nothing is computed or inferred: no clause, no consideration.
const RECEIVE = /\b(?:will|shall) be (?:automatically )?(?:cancell?ed and )?converted (?:automatically )?into (the right to receive\s+)/i
const CONSIDERATION_END = /\s*\((?:the\s+)?‘|,\s*\$\d[\d.]*\s+par value|,?\s+together with\b|,?\s+subject to\b|\.(?=\s+[A-Z‘(])/

/** The merger agreement's Item 1.01 text as one line, inner double quotes made single as cut() does. */
function mergerProse(html) {
  const own = prose(section(filingText(html), '1.01'))
  if (!MERGER.test(own.slice(0, 600))) return ''
  return own.replace(/[“”]/g, m => (m === '“' ? '‘' : '’')).replace(/‘\s+/g, '‘').replace(/\s+’/g, '’')
}

/**
 * "the right to receive 1.135 fully paid and non-assessable shares of Class A common stock of Parent":
 * the consideration per target share, verbatim, or null when the filing does not state it in that form
 * or the clause has no figure. Cash, stock and mixed consideration are all read from this one clause.
 */
export function mergerConsiderationQuote(html) {
  const flat = mergerProse(html)
  const m = RECEIVE.exec(flat)
  if (!m) return null
  const start = m.index + m[0].length - m[1].length
  const rest = flat.slice(m.index + m[0].length)
  const end = rest.search(CONSIDERATION_END)
  const quote = flat.slice(start, m.index + m[0].length + (end < 0 ? rest.length : end)).replace(/[,;\s]+$/, '')
  return /\d/.test(quote.slice(m[1].length)) && quote.length <= 300 ? quote : null
}

/** "an equity value of approximately $5.1 billion": a value the filing itself states, verbatim, or null. */
export function mergerValueQuote(html) {
  const m = /\b(?:an? |the )?(?:implied |aggregate |total )?(?:equity|enterprise|transaction) value (?:of )?(?:approximately |about |up to )?\$\s?\d[\d,]*(?:\.\d+)?\s(?:million|billion)/i.exec(mergerProse(html))
  return m ? m[0] : null
}
