// Accuracy gate for machine-written filed-event text (D-103). Every filed
// event's text is built by a script, so every one is checked before it can
// publish. filing-events.ts drops a quote that fails and keeps only the plain
// filing label; the data tests fail the refresh run if any published text
// fails, so a bad line is held instead of going live.

const LABEL = /^(Form 8-K \(Item \d\.\d{2}\)|Form [A-Z0-9 -]+) reporting [^.]+, filed \d{4}-\d{2}-\d{2}\.$/
const QUOTED = /^(.*?) The filing describes it as: “(.+?)”( …)?(?: It states the amount as: “(.+?)”)?(?: It states the consideration as: “(.+?)”)?(?: It states the value as: “(.+?)”)?$/

/** Problems with a quote of the filing's amount (IL-007); empty when it may be quoted. */
export function amountQuoteProblems(quote) {
  const problems = []
  if (!/\$\s?(?:\d[\d,]*(?:\.\d+)?\s(?:million|billion)|\d{1,3}(?:,\d{3}){2,})/i.test(quote)) problems.push('amount quote states no amount')
  if (quote.length > 460) problems.push('amount quote is longer than 460 characters')
  if (/incorporated (?:herein )?by reference/i.test(quote) || /Item\s*\d\.\d{2}/i.test(quote)) problems.push('amount quote is reference boilerplate')
  if (/[“”]/.test(quote)) problems.push('amount quote contains unconverted inner double quotes')
  if (/&[#a-z0-9]+;|<\/?[a-z]/i.test(quote)) problems.push('amount quote contains HTML')
  if (/\s{2,}/.test(quote) || [...quote].some(c => c.charCodeAt(0) < 32)) problems.push('amount quote contains stray whitespace or control characters')
  return problems
}

/** Problems with a quote of a merger's consideration or stated value (IL-014); empty when it may be quoted. */
export function considerationQuoteProblems(quote, kind = 'consideration') {
  const problems = []
  if (kind === 'consideration' && !/^the right to receive /.test(quote)) problems.push('consideration quote does not start at “the right to receive”')
  if (kind === 'consideration' && !/\d/.test(quote.slice(21))) problems.push('consideration quote states no figure')
  if (kind === 'value' && !/(?:equity|enterprise|transaction) value .*\$\s?\d[\d,.]*\s(?:million|billion)$/i.test(quote)) problems.push('value quote states no equity, enterprise or transaction value')
  if (quote.length > 300) problems.push(`${kind} quote is longer than 300 characters`)
  if (/[“”]/.test(quote)) problems.push(`${kind} quote contains unconverted inner double quotes`)
  if (/&[#a-z0-9]+;|<\/?[a-z]/i.test(quote)) problems.push(`${kind} quote contains HTML`)
  if (/\s{2,}/.test(quote) || [...quote].some(c => c.charCodeAt(0) < 32)) problems.push(`${kind} quote contains stray whitespace or control characters`)
  return problems
}

/** Published form of a merger's consideration and stated value (IL-014). */
export const considerationClause = (consideration, value) =>
  `${consideration ? ` It states the consideration as: “${consideration}”` : ''}${value ? ` It states the value as: “${value}”` : ''}`

/** Published form of the amount quotes: “one” … “two”. */
export const amountClause = quotes => ` It states the amount as: ${quotes.map(q => `“${q}”`).join(' … ')}`

/** Problems with a filing excerpt; empty when it may be quoted. */
export function quoteProblems(quote) {
  const problems = []
  if (quote.length < 80) problems.push('quote is shorter than 80 characters')
  if (quote.length > 460) problems.push('quote is longer than 460 characters')
  if (!/^[A-Z‘($0-9]/.test(quote)) problems.push('quote does not start a sentence')
  if (/incorporated (?:herein )?by reference/i.test(quote)) problems.push('quote is reference boilerplate')
  if (/^Item\s*\d\.\d{2}/i.test(quote) || /Direct Financial Obligation|Off-Balance Sheet Arrangement/.test(quote)) problems.push('quote contains an item title')
  if (!/\d/.test(quote)) problems.push('quote states no date or amount')
  if (/[“”]/.test(quote)) problems.push('quote contains unconverted inner double quotes')
  if (/&[#a-z0-9]+;|<\/?[a-z]/i.test(quote)) problems.push('quote contains HTML')
  if (/\s{2,}/.test(quote) || [...quote].some(c => c.charCodeAt(0) < 32)) problems.push('quote contains stray whitespace or control characters')
  return problems
}

/** Problems with a published filed-event text; empty when it is well formed. */
export function eventTextProblems(text) {
  const m = QUOTED.exec(text)
  const label = m ? m[1] : text
  const problems = LABEL.test(label) ? [] : [`label is not in the standard form: "${label.slice(0, 80)}"`]
  if (m) problems.push(...quoteProblems(m[2]))
  if (m?.[4]) problems.push(...m[4].split('” … “').flatMap(amountQuoteProblems))
  if (m?.[5]) problems.push(...considerationQuoteProblems(m[5]))
  if (m?.[6]) problems.push(...considerationQuoteProblems(m[6], 'value'))
  return problems
}
