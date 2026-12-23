// Find passages for a reader to review. Keep the source text separate from
// the normalized copy used for keyword matching and optional field hints.
;(() => {
  'use strict'
  const topics = {
    exit: /\b(?:exit|portability|export(?:s|ed|ing)?|retriev(?:e|al)|transition assistance|migration|post[- ]termination access|return of (?:customer )?data|(?:termination|expiry|expiration).{0,100}access|access.{0,100}(?:termination|expiry|expiration))\b/,
    renewal: /\b(?:renew(?:s|ed|al|als|ing)?|nonrenewal|autorenew(?:s|al)?|term (?:ends|expires)|expiration date|end date|notice of non-renewal)\b/,
    incident: /\b(?:incidents?|breach(?:es)?|unauthori[sz]ed (?:access|disclosure)|security event|notify.{0,50}(?:compromise|intrusion))\b/,
    data: /\b(?:data (?:use|processing|security|protection|residency|sharing|use restrictions)|personal (?:data|information)|(?:customer|client) data|sub[- ]?processors?|encryption|encrypt(?:ed|s)?|model training|security (?:controls|measures|standards|obligations)|safeguards)\b/,
    deletion: /\b(?:delet(?:e|es|ed|ion|ing)|destroy(?:s|ed)?|destruction|eras(?:e|ure)|purge|retention|backup copies)\b/,
    support: /\b(?:support|service levels?|sla|uptime|availability commitment|response time|escalation|business continuity|disaster recovery)\b/
  }
  const plain = s => s.toLowerCase().replace(/[‐‑–—]/g,'-').replace(/\s+/g,' ').trim()
  window.contractMatch = text => {
    const entries=Object.entries(topics)
    const matches=Object.fromEntries(entries.map(([key])=>[key,[]]))
    // PDF lines can wrap in the middle of a sentence. Split at paragraph,
    // section and completed line boundaries, keeping internal whitespace.
    const passages=String(text??'').split(/\r?\n[ \t]*\r?\n|(?<=[.;!?])\r?\n|\r?\n(?=[ \t]*(?:§|\d+(?:\.\d+)*[.)]|section\b|[•*-] ))|(?<=[.;]) +(?=§\s*\d|section \d)/i)
    for(const source of new Set(passages.map(s=>s.trim()))){
      const s=plain(source)
      for(const [topic,re] of entries)if(re.test(s))matches[topic].push(source)
    }
    return matches
  }

  // Hints require a direct link between a date and renewal/end language.
  // Ignore slash dates, competing dates and invalid calendar days.
  const months='jan feb mar apr may jun jul aug sep oct nov dec'.split(' ')
  function termDate(s){
    const dates=[...s.matchAll(/\b(\d{4}-\d{2}-\d{2})\b|\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? (\d{1,2}),? (\d{4})\b/g)]
    if(dates.length!==1||/\d\/\d/.test(s))return
    const [d]=dates
    if(!/\b(?:renews?|renewal(?: date)?|expires|ends|expiration date|end date)(?: automatically)?(?: on| is)?[: ]*$/i.test(s.slice(0,d.index)))return
    const two=n=>String(n).padStart(2,'0')
    const iso=d[1]||[d[4],two(months.indexOf(d[2].slice(0,3))+1),two(d[3])].join('-')
    const stamp=Date.parse(iso)
    if(Number.isFinite(stamp)&&new Date(stamp).toISOString().startsWith(iso+'T'))return iso
  }

  function duration(s){
    if(/\b(?:business|working|banking) days?\b|\b(?:up to|between|approximately|or more)\b|\d[.,-]\d+ (?:calendar )?days?\b|\d (?:or|to|-) \d/.test(s))return
    const spans=[...s.matchAll(/\b(\d{1,4})[ -](?:calendar )?days?\b/g)]
    if(spans.length!==1)return
    const [span]=spans
    return {days:Number(span[1]),marked:s.slice(0,span.index)+'#days'+s.slice(span.index+span[0].length)}
  }

  window.contractFields=(topic,excerpt)=>{
    const s=plain(String(excerpt??''))
    const hints={}
    if(!s||/\b(?:might|could|optional|proposed|subject to|if applicable|tbd|at (?:its|our) discretion)\b/.test(s))return hints
    const span=duration(s)
    if(topic==='exit' && span){
      const {marked,days}=span
      if(/\b(?:not|no|before|prior|unless|if|delete|deleted|deletion|retention|destroy|requests?|notice|notify|pay|fees?)\b/.test(s))return hints
      const after=/\b(?:(?:after|following|upon|from) (?:the )?(?:termination|expiry|expiration|end of (?:the )?term)|post-termination)\b/
      const access=/\b(?:access|export|retrieve|download|portability)\b/
      if(marked.split(/[.;!?]/).some(part=>part.includes('#days')&&after.test(part)&&access.test(part)))hints.days=days
    }
    if(topic==='renewal'){
      const no=/\b(?:no (?:automatic|auto)[ -]renewal|(?:does |will |shall )not (?:automatically renew|auto[ -]?renew|renew(?: automatically)?)|auto(?:matic)?[ -]?renewal[: ]+(?:no|off|disabled))\b/
      const yes=/\b(?:automatically renews?|renews? automatically|auto[ -]?renews?|auto(?:matic)?[ -]?renewal[: ]+(?:yes|on|enabled))\b/
      const remainder=s.replace(no,'')
      if(no.test(s)&&yes.test(remainder)||/\b(?:may|can|if)\b(?! \d{1,2},? \d{4})/.test(s))return hints
      if(no.test(s))hints.auto='no'
      else if(yes.test(s)&&!/\b(?:not|no|non-automatic)\b/.test(s))hints.auto='yes'
      const date=termDate(s)
      if(date && (!no.test(s)||/\b(?:ends|expires|expiration date|end date)\b/.test(s)))hints.renewal=date
      if(hints.auto==='yes' && span && /#days['’]? (?:of )?(?:prior )?(?:written )?notice\b|\bnotice(?: period)?(?: of| is| at least)?[: ]+#days|\bnotice (?:at least )?#days (?:before|prior to)/.test(span.marked)){
        hints.notice=span.days
      }
    }
    return hints
  }
})()
