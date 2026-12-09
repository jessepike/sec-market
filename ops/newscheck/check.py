"""Missed-news check: catch news the site should have but does not.

Two independent lenses, read-only, no AI and no paid service:

1. Outside in. For every tracked company, ask Google News and Bing News (free RSS)
   for deals, funding, layoffs, leadership and debt news from the last N days.
   Compare each headline with the live site's /events.json. A headline with no
   matching published event is a miss.
2. Inside out. From the evidence archive (refs/archive/market-evidence in
   jessepike/sec-market-private), list facts the pipeline found but held,
   new newsroom pages still waiting to be read, and newsrooms not read lately.

For every miss it says where the news dropped:
  NOT_LISTED   no registered source of the company lists the page
  NOT_READ     a source lists it, but the AI step has not read it yet
  HELD         read, the fact was found, a check held it (with the reason)
  NOT_TAKEN    read, no fact was published from it
  NO_ARCHIVE   run without the archive, so no diagnosis

Usage:
  python3 ops/newscheck/check.py OUT_DIR [--archive DIR] [--days 14]
      [--events FILE_OR_URL] [--news-fixture FILE]
Writes OUT_DIR/missed-news.json and OUT_DIR/missed-news.md, prints GitHub
annotations (title missed-news) that ops/timer/lib/health.js reads.
Exit code is 0 even when it finds misses; a crash is a failure.
"""
import argparse, collections, html, json, re, subprocess, sys, time, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
REF = 'refs/archive/market-evidence'
SITE = 'https://securitymarketpulse.com'
UA = 'Mozilla/5.0 (compatible; SecurityMarketPulse-newscheck/1.0; +https://securitymarketpulse.com/method/)'

# Headline type rules. Order matters: the first match wins.
MONEY = r"(?:about |nearly |over |more than |up to )?(?:\$|€|£|USD ?|EUR ?)\s?\d[\d.,]*\s?(?:m|mn|million|b|bn|billion)?\b"
SENIOR = r"(?:ceo|cfo|cto|coo|cro|cmo|ciso|cpo|chief|(?<!vice )president|chair\w*|board|director)"
TYPES = [
    ('acquisition', r"\b(acquires?|acquired|acquiring|to buy|buys|bought|snaps up|scoops up|merger|merge with|takeover|take private|to be acquired|agrees? to buy|completes? (?:the )?acquisition|acquisition of)\b"),
    ('funding', r"\b(rais(?:es|ed|ing) " + MONEY + r"|(?:series [a-h]|seed|growth|funding) (?:round|funding|financing)|series [a-h]\b|secures? " + MONEY + r"|valuation (?:of|hits|jumps|reaches)|valued at " + MONEY + r")"),
    ('layoff', r"\b(layoffs?|lays off|laid off|job cuts|cuts? (?:\d+ |about |around |nearly )?(?:jobs|staff|workforce|employees|roles)|workforce reduction|reduces? (?:its )?workforce|\d+% of (?:its )?(?:staff|workforce|employees))\b"),
    ('exec-change', r"\b((?:appoints?|appointed|names?|named|hires?|promotes?|welcomes?|adds?) .{0,60}\b" + SENIOR + r"|new " + SENIOR + r"|" + SENIOR + r"\b.{0,40}\b(?:steps? down|resigns?|to retire|retires|departs?|exits?)|steps? down as " + SENIOR + r")"),
    ('debt', r"\b(convertible (?:senior )?notes|senior notes|notes offering|credit facility|term loan|debt financing|refinanc\w+|bond offering)\b"),
    ('ipo', r"\b(files? (?:confidentially )?(?:for|to) (?:an )?(?:ipo|go public)|prices? (?:its )?ipo|plans? (?:an )?ipo|ipo filing|confidentially filed|goes public|to go public)\b"),
]
TYPES = [(t, re.compile(p, re.I)) for t, p in TYPES]
COMPATIBLE = {
    'acquisition': {'acquisition', 'divestiture'},
    'funding': {'funding'},
    'layoff': {'layoff', 'restructuring', 'shutdown'},
    'exec-change': {'exec-change'},
    'debt': {'debt', 'rating'},
    'ipo': {'funding', 'filing'},
}
PREDICATE_TYPE = {'acquisition': 'acquisition', 'funding': 'funding', 'valuation': 'funding', 'leadership_change': 'exec-change',
                  'layoff': 'layoff', 'restructuring': 'layoff', 'shutdown': 'layoff', 'debt': 'debt'}
# Investor-chatter headlines that mention a company but are not news about it.
NOISE = re.compile(r"(\b(?:acquires?|bought|sold|purchased|buys|sells|acquired) [\d,.]+ (?:\w+ )?shares|shares? (?:of )?.{0,40}(?:bought|sold|acquired|purchased)|"
                   r"stake in|position in|holdings? in|price target|raises? (?:its |the )?(?:\w+ )?(?:target|guidance|outlook|forecast|dividend|prices?)|"
                   r"short interest|stock (?:rating|price|forecast)|institutional|analysts?|downgrade|upgrade|earnings|beat-and-raise|"
                   r"overvalued|millionaire|is it still|proposes? selling|proposed sale|\bsurges?\b|\bsoars?\b|\bslides?\b|\bsheds?\b|\bfalls?\b|"
                   r"funding rounds? & list|list of investors|weekly recap|\boptions\b|\betf\b|"
                   r"buy rating|sell rating|hold rating|\$[A-Z]{1,5}\b)", re.I)
GENERIC = {w.lower() for w in '''The A An And For With From Into Over After Amid About New To Of In On At By As Its Their Is Are Be Will Has Have
    Inc Inc. Corp Ltd LLC Company Companies Security Cybersecurity Cyber AI Agentic Agent Agents Data Cloud Platform Networks Network Software
    Technologies Technology Systems Holdings Group Announces Announced Acquire Acquires Acquisition Acquired Buy Buys Deal Deals Billion Million
    Raises Raised Funding Series Round Valuation CEO CFO CTO CISO COO President Chief Officer Executive Names Appoints Appointed New Layoffs
    Cuts Jobs Report Reports Says Said Sources Exclusive Update Week Weekly Today Startup Startups Leader Leading Global US Israeli Israel
    Big Top More Than First Second Third Fourth Q1 Q2 Q3 Q4 Why How What Who This That These Deal Agreement Definitive Close Closes Completes Completed
    Fiscal Adjusted Loss Narrows Revenue Rises Unified End Build Expand Approximately Plans Talks Valued Takes Take Past Proxy Firm Reports
    Officer Vice Board Directors Director Joins Adds Hires Former Partner Partners Growth Era Agentic'''.split()}
STOP = {'the', 'and', 'for', 'with', 'from', 'into', 'its', 'their', 'will', 'has', 'have', 'are', 'was', 'that', 'this', 'about', 'over',
        'after', 'new', 'inc', 'com', 'www', 'news', 'press', 'release', 'releases', 'company'}


def load_config():
    return json.loads((HERE / 'config.json').read_text())


# ---------------------------------------------------------------- names and headlines

def company_terms(supplier, cfg):
    """Words that must appear (case-sensitive, whole word) in a headline about the company."""
    o = cfg['companies'].get(supplier['id'], {})
    if 'terms' in o:
        return o['terms']
    names = [supplier['name']] + list(supplier.get('aliases', []))
    out = []
    for n in names:
        n = re.sub(r'\s*\(.*?\)\s*', ' ', n)
        n = re.sub(r',?\s+(Inc\.?|Incorporated|Ltd\.?|LLC|Corporation|Corp\.?|Holdings|Holdings Limited|Group|Systems|Software|Networks|Security|Technologies|Technology|Ltd)$', '', n.strip())
        n = re.sub(r',?\s+(Inc\.?|Ltd\.?|LLC)$', '', n.strip())
        if len(n) >= 2 and n not in out:
            out.append(n)
    return out


def mentions(title, terms):
    return any(re.search(r'(?<![\w-])' + re.escape(t) + r'(?![\w-])', title) for t in terms)


def classify(title, terms=None):
    """Event type of a headline about the company, or None. For everything but an
    acquisition the company must be the subject: named before the verb."""
    if NOISE.search(title):
        return None
    for t, rx in TYPES:
        m = rx.search(title)
        if not m:
            continue
        if terms and t != 'acquisition':
            first = min((x.start() for term in terms for x in re.finditer(r'(?<![\w-])' + re.escape(term) + r'(?![\w-])', title)), default=None)
            if first is None or first > m.start():
                return None
        return t
    return None


def distinctive(title, own_terms):
    """Capitalised words that name the other party or person (Zenity, Kevin, Mandiant)."""
    own = {w.lower() for t in own_terms for w in re.findall(r"[A-Za-z0-9]+", t)}
    words = re.findall(r"\b[A-Z][A-Za-z0-9]{2,}\b", title)
    return sorted({w for w in words if w.lower() not in GENERIC and w.lower() not in own})


def tokens(text):
    return {w for w in re.findall(r'[a-z0-9]+', text.lower()) if len(w) >= 3 and w not in STOP}


# ---------------------------------------------------------------- news engines

def fetch(url, tries=3):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/rss+xml, application/xml;q=0.9, */*;q=0.5'})
            with urllib.request.urlopen(req, timeout=25) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 - network errors are counted, not fatal
            err = e
            time.sleep(2 + 3 * n)
    raise err


def parse_rss(body, engine):
    items = []
    root = ElementTree.fromstring(body)
    for it in root.iter('item'):
        title = html.unescape((it.findtext('title') or '').strip())
        link = (it.findtext('link') or '').strip()
        src = it.find('source')
        outlet = (src.text or '').strip() if src is not None and src.text else ''
        if engine == 'google' and outlet and title.endswith(' - ' + outlet):
            title = title[: -len(outlet) - 3]
        if engine == 'bing':
            q = urllib.parse.parse_qs(urllib.parse.urlparse(link).query)
            link = q.get('url', [link])[0]
            outlet = outlet or urllib.parse.urlparse(link).netloc
        try:
            when = parsedate_to_datetime(it.findtext('pubDate')).astimezone(timezone.utc).date().isoformat()
        except Exception:  # noqa: BLE001
            when = None
        if title and when:
            items.append({'title': title, 'url': link, 'outlet': outlet, 'date': when, 'engine': engine})
    return items


def search_news(supplier, terms, cfg, days, stats):
    o = cfg['companies'].get(supplier['id'], {})
    base = o.get('query') or ' OR '.join(f'"{t}"' for t in terms)
    words = '(acquire OR acquisition OR acquires OR raises OR funding OR layoffs OR CEO OR appoints OR notes OR IPO)'
    q = f'({base}) {words}'
    urls = {
        'google': 'https://news.google.com/rss/search?' + urllib.parse.urlencode({'q': f'{q} when:{days}d', 'hl': 'en-US', 'gl': 'US', 'ceid': 'US:en'}),
        'bing': 'https://www.bing.com/news/search?' + urllib.parse.urlencode({'q': q, 'format': 'rss', 'count': '50'}),
    }
    out = []
    for engine, url in urls.items():
        try:
            out += parse_rss(fetch(url), engine)
            stats[engine]['ok'] += 1
        except Exception as e:  # noqa: BLE001
            stats[engine]['failed'] += 1
            stats[engine]['lastError'] = f'{type(e).__name__}: {str(e)[:120]}'
        time.sleep(cfg.get('pauseSeconds', 1.2))
    return out


# ---------------------------------------------------------------- outside-in comparison

def news_candidates(suppliers, cfg, items_by_supplier, since):
    """Headlines that name a tracked company and an event type, grouped per company, type and story."""
    terms = {s['id']: company_terms(s, cfg) for s in suppliers}
    dismissed = [(d['supplierId'], re.compile(d['pattern'], re.I)) for d in cfg.get('dismissed', [])]
    seen, out = set(), []
    for sid, items in items_by_supplier.items():
        for it in items:
            if it['date'] < since or not mentions(it['title'], terms[sid]):
                continue
            t = classify(it['title'], terms[sid])
            if not t or any(d == sid and rx.search(it['title']) for d, rx in dismissed):
                continue
            key = re.sub(r'\W+', ' ', it['title'].lower()).strip()
            if key in seen:
                continue
            seen.add(key)
            # Every tracked company the headline names, so F5 buying Zenity counts for both.
            names = [x['id'] for x in suppliers if x['id'] != sid and x['kind'] != 'segment' and mentions(it['title'], terms[x['id']])]
            own = [w for p in [sid] + names for w in terms[p]]
            out.append({**it, 'supplierId': sid, 'type': t, 'parties': [sid] + names, 'distinct': distinctive(it['title'], own)})
    # One story per event: same type, a shared party, within 7 days, and for deals and
    # people a shared name (so CrowdStrike buying two companies stays two stories).
    stories = []
    for c in sorted(out, key=lambda c: (c['date'], c['supplierId'])):
        names = set(c['distinct'])
        for s in stories:
            close = abs((date.fromisoformat(s['date']) - date.fromisoformat(c['date'])).days) <= 7
            if s['type'] != c['type'] or not close or not set(s['parties']) & set(c['parties']):
                continue
            two_parties = len(set(s['parties']) & set(c['parties'])) >= 2
            if c['type'] in ('acquisition', 'exec-change') and not two_parties and names and s['distinct'] and not names & set(s['distinct']):
                continue
            s['headlines'].append(c)
            s['distinct'] = sorted(set(s['distinct']) | names)
            s['parties'] = sorted(set(s['parties']) | set(c['parties']), key=lambda p: p != s['supplierId'])
            break
        else:
            stories.append({'supplierId': c['supplierId'], 'type': c['type'], 'date': c['date'], 'parties': c['parties'],
                            'distinct': c['distinct'], 'headlines': [c]})
    for s in stories:
        s['partyTerms'] = {p: terms[p] for p in s['parties']}
    return stories


def published_match(story, events):
    """The published event that covers this story, or None."""
    ok_types = COMPATIBLE[story['type']]
    d = date.fromisoformat(story['date'])
    lo, hi = (d - timedelta(days=45)).isoformat(), (d + timedelta(days=7)).isoformat()
    named = story['distinct'] if story['type'] in ('acquisition', 'exec-change') else []
    for e in events:
        others = [w for p in story['parties'] if p != e['supplierId'] for w in story.get('partyTerms', {}).get(p, [])]
        if e['supplierId'] not in story['parties'] or e['type'] not in ok_types or not lo <= e['date'] <= hi:
            continue
        text = (e.get('text') or '').lower() + ' ' + ' '.join(e.get('sourceUrls') or []).lower()
        wanted = named + others
        if not wanted or any(w.lower() in text for w in wanted):
            return e
    return None


# ---------------------------------------------------------------- the evidence archive

class Archive:
    def __init__(self, git_dir):
        self.dir = git_dir
        self.p = subprocess.Popen(['git', 'cat-file', '--batch'], cwd=git_dir, stdin=subprocess.PIPE, stdout=subprocess.PIPE)

    def raw(self, spec):
        self.p.stdin.write((spec + '\n').encode()); self.p.stdin.flush()
        head = self.p.stdout.readline().split()
        if head[-1] == b'missing':
            return None
        body = self.p.stdout.read(int(head[2])); self.p.stdout.read(1)
        return body

    def json(self, path):
        b = self.raw(f'{REF}:state/{path}')
        return json.loads(b) if b else None

    def obj(self, ref):
        return self.json(ref['key']) if ref and ref.get('key') else None

    def ls(self, path):
        out = subprocess.run(['git', 'ls-tree', '--name-only', f'{REF}:state/{path}'], cwd=self.dir, capture_output=True, text=True)
        return out.stdout.split() if out.returncode == 0 else []


def load_pipeline(archive, days_back=7):
    """Latest attempt per source, the last few runs' outcomes, held claims and the unread queue."""
    runs = []
    for rid in archive.ls('runs'):
        plan = archive.json(f'runs/{rid}/plan.json')
        if plan:
            runs.append((plan['scheduledAt'], rid))
    runs.sort()
    runs = runs[-days_back:]
    history = collections.defaultdict(list)  # sourceId -> [(day, outcome, errorCode)]
    latest = {}
    for at, rid in runs:
        for name in archive.ls(f'runs/{rid}/attempts'):
            r = archive.json(f'runs/{rid}/attempts/{name}')
            if not r or not r.get('sourceId'):
                continue
            history[r['sourceId']].append((at[:10], r.get('outcome'), r.get('errorCode') or ''))
            prev = latest.get(r['sourceId'])
            if not prev or (at, r.get('completedAt') or '') >= prev[0]:
                latest[r['sourceId']] = ((at, r.get('completedAt') or ''), r)
    sources = {}
    for sid, (_, r) in latest.items():
        items = archive.obj(r.get('itemManifest')) or {}
        pending = archive.obj(r.get('pendingManifest')) or {}
        held = []
        for ref in r.get('heldClaims') or []:
            h = archive.obj(ref)
            if not h:
                continue
            ob = archive.json(f"observations/{h.get('sourceObservationId')}.json") or {}
            c = h.get('candidate') or {}
            held.append({'reason': h.get('reason'), 'predicate': c.get('predicate'), 'date': c.get('effectiveDate'),
                         'quote': (c.get('quote') or '')[:240], 'url': ob.get('requestedUrl') or ob.get('finalUrl'),
                         'fetchedAt': ob.get('fetchedAt')})
        sources[sid] = {'supplierId': r.get('supplierId'), 'outcome': r.get('outcome'), 'errorCode': r.get('errorCode') or '',
                        'day': latest[sid][0][0][:10], 'items': items.get('items') or [], 'modified': items.get('itemModified') or {},
                        'itemDates': items.get('itemDates') or {}, 'pending': set(pending.get('items') or []),
                        'read': {d['url'] for d in r.get('documentValidations') or []}, 'held': held,
                        'history': history[sid]}
    return {'runs': [at for at, _ in runs], 'sources': sources}


def page_date(src, url):
    return (src['itemDates'].get(url) or src['modified'].get(url) or '')[:10] or None


def diagnose(story, pipe, contract_sources):
    """Where this story dropped out of the pipeline."""
    if pipe is None:
        return {'stage': 'NO_ARCHIVE', 'detail': 'Run without the evidence archive'}
    words = set().union(*(tokens(h['title']) for h in story['headlines']))
    best = None
    for sid, src in pipe['sources'].items():
        if src['supplierId'] not in story['parties']:
            continue
        for url in src['items']:
            slug = tokens(urllib.parse.urlparse(url).path.replace('-', ' ').replace('_', ' '))
            if not slug:
                continue
            shared = len(slug & words)
            score = shared / len(slug)
            if shared >= 3 and score >= 0.5 and (not best or score > best[0]):
                best = (score, sid, url)
    # Held facts of the same kind near the story date, from any of the parties' sources.
    d = date.fromisoformat(story['date'])
    held = [dict(h, sourceId=sid) for sid, src in pipe['sources'].items() if src['supplierId'] in story['parties'] for h in src['held']
            if PREDICATE_TYPE.get(h['predicate']) in COMPATIBLE[story['type']] | {story['type']}
            and h['date'] and len(h['date']) == 10 and abs((date.fromisoformat(h['date']) - d).days) <= 10]
    if best:
        _, sid, url = best
        src = pipe['sources'][sid]
        same_page = [h for h in held if h['url'] == url]
        if same_page:
            h = same_page[0]
            return {'stage': 'HELD', 'sourceId': sid, 'url': url, 'reason': h['reason'], 'detail': f"Read; fact held: {h['reason']}"}
        if url in src['pending']:
            return {'stage': 'NOT_READ', 'sourceId': sid, 'url': url, 'pageDate': page_date(src, url), 'errorCode': src['errorCode'],
                    'detail': f"Listed by {sid}, waiting to be read ({len(src['pending'])} pages queued; last run: {src['errorCode'] or src['outcome']})"}
        return {'stage': 'NOT_TAKEN', 'sourceId': sid, 'url': url, 'detail': f'Read from {sid}; no fact published from it'}
    if held:
        h = held[0]
        return {'stage': 'HELD', 'sourceId': h['sourceId'], 'url': h['url'], 'reason': h['reason'], 'detail': f"Read; fact held: {h['reason']}"}
    own = [s for s in contract_sources if s['supplierId'] in story['parties'] and s['kind'] not in ('citation', 'sec_facts')]
    failing = [f"{sid} ({src['errorCode']})" for sid, src in pipe['sources'].items()
               if src['supplierId'] in story['parties'] and src['outcome'] not in ('checked_no_change', 'updated', 'checked_changed') and src['errorCode']]
    detail = 'No registered source of ' + ', '.join(story['parties']) + ' lists this page'
    if not own:
        detail = 'No newsroom, feed or filing source is registered for ' + ', '.join(story['parties'])
    elif failing:
        detail += '; sources not working: ' + ', '.join(failing[:4])
    return {'stage': 'NOT_LISTED', 'detail': detail}


# ---------------------------------------------------------------- inside-out alarms

def inside_out(pipe, events, today, cfg):
    """Facts found but held, new pages left unread, newsrooms not read lately."""
    a = cfg['alarms']
    since = (today - timedelta(days=a['recentDays'])).isoformat()
    published = collections.defaultdict(list)
    for e in events:
        published[e['supplierId']].append(e)
    held, seen = [], set()
    for sid, src in pipe['sources'].items():
        for h in src['held']:
            t = PREDICATE_TYPE.get(h['predicate'])
            if not t or not h['date'] or len(h['date']) != 10 or h['date'] < since or h['date'] > today.isoformat():
                continue
            key = (src['supplierId'], h['predicate'], h['date'], h['url'])
            if key in seen:
                continue
            seen.add(key)
            lo = (date.fromisoformat(h['date']) - timedelta(days=10)).isoformat()
            hi = (date.fromisoformat(h['date']) + timedelta(days=10)).isoformat()
            if any(e['type'] in COMPATIBLE[t] and lo <= e['date'] <= hi for e in published[src['supplierId']]):
                continue
            held.append({'supplierId': src['supplierId'], 'sourceId': sid, 'type': t, 'date': h['date'], 'reason': h['reason'],
                         'quote': h['quote'], 'url': h['url']})
    unread = []
    cutoff = (today - timedelta(days=a['recentDays'])).isoformat()
    stale = (today - timedelta(days=a['unreadAfterDays'])).isoformat()
    for sid, src in pipe['sources'].items():
        fresh = [(page_date(src, u), u) for u in src['pending'] if (page_date(src, u) or '') >= cutoff]
        late = sorted(x for x in fresh if x[0] <= stale)
        if late:
            unread.append({'supplierId': src['supplierId'], 'sourceId': sid, 'count': len(late), 'oldest': late[0][0],
                           'errorCode': src['errorCode'], 'pages': [u for _, u in late[:5]]})
    not_read = []
    for sid, src in pipe['sources'].items():
        if ':citation:' in sid:
            continue  # single records; the scorecard tracks them
        h = src['history']
        bad = 0
        for _, outcome, err in reversed(h):
            if outcome in ('checked_no_change', 'updated', 'checked_changed') or err == 'HISTORICAL_OR_UNCHANGED_AUDIT_PENDING':
                break
            bad += 1
        if bad >= a['notReadRuns'] and h and h[-1][2] not in a.get('ignoreErrors', []):
            not_read.append({'supplierId': src['supplierId'], 'sourceId': sid, 'runs': bad, 'errorCode': h[-1][2]})
    held.sort(key=lambda x: x['date'], reverse=True)
    unread.sort(key=lambda x: x['oldest'])
    not_read.sort(key=lambda x: -x['runs'])
    return {'heldRecent': held, 'unreadNewPages': unread, 'sourcesNotRead': not_read}


# ---------------------------------------------------------------- report

def load_events(spec):
    if spec.startswith('http'):
        body = fetch(spec)
    else:
        body = Path(spec).read_bytes()
    data = json.loads(body)
    return data['events'] if isinstance(data, dict) else data


def render_md(rep):
    L = [f"# Missed-news check, {rep['checkedAt']}", '',
         f"News window: last {rep['days']} days. Live events compared: {rep['eventsCompared']}. "
         f"Google News answered {rep['engines']['google']['ok']} of {rep['engines']['google']['ok'] + rep['engines']['google']['failed']} searches, "
         f"Bing News {rep['engines']['bing']['ok']} of {rep['engines']['bing']['ok'] + rep['engines']['bing']['failed']}.", '']
    L += [f"## News stories not on the site ({len(rep['missed'])})", '']
    if not rep['missed']:
        L.append('None.')
    for m in rep['missed']:
        h = m['headlines'][0]
        more = f" and {len(m['headlines']) - 1} more" if len(m['headlines']) > 1 else ''
        L.append(f"- **{m['supplierId']}** {m['type']} {m['date']}: [{h['title']}]({h['url']}) ({h['outlet'] or h['engine']}){more}. "
                 f"**{m['diagnosis']['stage']}**: {m['diagnosis']['detail']}"
                 + (f" ([page]({m['diagnosis']['url']}))" if m['diagnosis'].get('url') else ''))
    io = rep.get('insideOut')
    if io:
        L += ['', f"## Facts found but held, last {rep['alarms']['recentDays']} days, not on the site ({len(io['heldRecent'])})", '']
        L += [f"- **{h['supplierId']}** {h['type']} {h['date']}: {h['reason']}. \"{h['quote'][:160]}\" ([page]({h['url']}))" for h in io['heldRecent']] or ['None.']
        L += ['', f"## New pages unread over {rep['alarms']['unreadAfterDays']} days ({sum(u['count'] for u in io['unreadNewPages'])} pages, {len(io['unreadNewPages'])} sources)", '']
        L += [f"- **{u['sourceId']}**: {u['count']} pages, oldest {u['oldest']}, last run {u['errorCode'] or 'ok'}. e.g. {u['pages'][0]}" for u in io['unreadNewPages']] or ['None.']
        L += ['', f"## Sources not read in the last {rep['alarms']['notReadRuns']}+ runs ({len(io['sourcesNotRead'])})", '']
        L += [f"- **{s['sourceId']}**: {s['runs']} runs, {s['errorCode']}" for s in io['sourcesNotRead']] or ['None.']
    L += ['', f"Already on the site: {len(rep['matched'])} stories matched a published event.", '']
    return '\n'.join(L)


def annotate(rep):
    """GitHub annotations the hourly health check reads (title missed-news)."""
    io = rep.get('insideOut') or {}
    counts = rep['summary']
    msg = (f"{counts['missed']} news stories not on the site; {counts['heldRecent']} recent facts held; "
           f"{counts['unreadPages']} new pages unread over {rep['alarms']['unreadAfterDays']} days; {counts['sourcesNotRead']} sources not read lately.")
    tops = [f"{m['supplierId']} {m['type']} {m['date']} ({m['diagnosis']['stage']})" for m in rep['missed'][:4]]
    tops += [f"{h['supplierId']} {h['type']} {h['date']} held" for h in io.get('heldRecent', [])[:3]]
    if tops:
        msg += ' Top: ' + '; '.join(tops) + '.'
    engines_down = [e for e, s in rep['engines'].items() if s['ok'] == 0]
    level = 'warning' if (counts['missed'] or counts['heldRecent'] or counts['unreadPages']) else 'notice'
    if len(engines_down) == len(rep['engines']):
        level, msg = 'error', 'Missed-news check could not reach any news search; nothing was compared. ' + msg
    print(f"::{level} title=missed-news::{msg.replace(chr(10), ' ')[:900]}")


def main(argv=None, annotations=True):
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--archive')
    ap.add_argument('--days', type=int, default=14)
    ap.add_argument('--events', default=SITE + '/events.json')
    ap.add_argument('--news-fixture', help='JSON {supplierId: [items]} instead of live searches (tests)')
    ap.add_argument('--today')
    ap.add_argument('--runs', type=int, default=7, help='daily runs of history to read from the archive')
    args = ap.parse_args(argv)
    cfg = load_config()
    market = json.loads((ROOT / 'contracts/market.json').read_text())
    suppliers = [s for s in market['suppliers'] if s['kind'] != 'segment' and s['id'] not in cfg.get('skip', [])]
    today = date.fromisoformat(args.today) if args.today else datetime.now(timezone.utc).date()
    since = (today - timedelta(days=args.days)).isoformat()
    events = load_events(args.events)
    stats = {'google': {'ok': 0, 'failed': 0}, 'bing': {'ok': 0, 'failed': 0}}
    if args.news_fixture:
        items = json.loads(Path(args.news_fixture).read_text())
        stats = {'google': {'ok': len(items), 'failed': 0}, 'bing': {'ok': len(items), 'failed': 0}}
    else:
        items = {s['id']: search_news(s, company_terms(s, cfg), cfg, args.days, stats) for s in suppliers}
    stories = news_candidates(suppliers, cfg, items, since)
    pipe = load_pipeline(Archive(args.archive), args.runs) if args.archive else None
    missed, matched = [], []
    for s in stories:
        e = published_match(s, events)
        if e:
            matched.append({**s, 'event': e['id']})
        else:
            missed.append({**s, 'diagnosis': diagnose(s, pipe, market['sources'])})
    missed.sort(key=lambda m: (m['date']), reverse=True)
    rep = {'checkedAt': datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC'), 'days': args.days, 'since': since,
           'eventsCompared': len(events), 'engines': stats, 'alarms': cfg['alarms'], 'missed': missed, 'matched': matched}
    if pipe:
        rep['archiveRuns'] = pipe['runs']
        rep['insideOut'] = inside_out(pipe, events, today, cfg)
    io = rep.get('insideOut') or {}
    rep['summary'] = {'missed': len(missed), 'byStage': dict(collections.Counter(m['diagnosis']['stage'] for m in missed)),
                      'heldRecent': len(io.get('heldRecent', [])), 'unreadPages': sum(u['count'] for u in io.get('unreadNewPages', [])),
                      'sourcesNotRead': len(io.get('sourcesNotRead', []))}
    out = Path(args.out); out.mkdir(parents=True, exist_ok=True)
    (out / 'missed-news.json').write_text(json.dumps(rep, indent=1, default=sorted))
    (out / 'missed-news.md').write_text(render_md(rep))
    if annotations:
        annotate(rep)
    print(json.dumps(rep['summary']), file=sys.stderr)
    return rep


if __name__ == '__main__':
    main()
