#!/usr/bin/env python3
"""Build a local public-data snapshot. Run in OrbStack. No packages or credentials."""
import concurrent.futures, datetime as dt, json, math, pathlib, re, subprocess, sys
P = pathlib.Path(__file__).resolve().parent
DAY = dt.timedelta(days=1)
ASOF = dt.date(2026, 12, 22)

def get(url):
    raw = subprocess.check_output(['curl','--fail','-sL','--max-time','25','-A','Mozilla/5.0',url])
    return json.loads(raw)

def returns(series, cutoff):
    def before(day):
        candidates = [v for v in series if v['date'] <= day.isoformat()]
        return candidates[-1] if candidates else None
    latest = before(cutoff)
    out = {}
    for days in (30,90,365):
        target = cutoff - days * DAY
        prior = before(target)
        # Reject stale/missing observations rather than manufacture a baseline.
        valid = latest and prior and prior['value'] > 0 and (target-dt.date.fromisoformat(prior['date'])).days <= 7
        out[str(days)] = round((latest['value']/prior['value']-1)*100,1) if valid else None
    return out

def stock(ticker):
    url = f'https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval=1d&range=2y'
    r = get(url)['chart']['result'][0]
    if r['meta']['symbol'] != ticker or r['meta']['instrumentType'] != 'EQUITY':
        raise ValueError('Stock identity mismatch')
    series = []
    for t, v in zip(r['timestamp'], r['indicators']['quote'][0]['close']):
        date = dt.datetime.fromtimestamp(t,dt.timezone.utc).date()
        if v is not None and math.isfinite(v) and v>0 and date<=ASOF:
            series.append({'date':date.isoformat(),'value':round(v,4)})
    series = sorted({v['date']:v for v in series}.values(),key=lambda v:v['date'])
    if not series or (ASOF-dt.date.fromisoformat(series[-1]['date'])).days>7:
        raise ValueError('No recent close by cutoff')
    return {'date':series[-1]['date'],'ticker':ticker,'currency':r['meta']['currency'],
            'url':f'https://finance.yahoo.com/quote/{ticker}/history/','source':'Yahoo Finance daily closing prices',
            'series':[v for v in series if v['date'] >= (ASOF-365*DAY).isoformat()],
            'returns':returns(series,ASOF)}

def cohorts(dates, cutoff):
    end = cutoff+DAY
    count = lambda lo,hi:sum(lo<=d<hi for d in dates)
    return {'recent':count(end-30*DAY,end),'previous':count(end-60*DAY,end-30*DAY),
            'weeks':[{'date':(end-(84-i*7)*DAY).isoformat(),
                      'value':count(end-(84-i*7)*DAY,end-(77-i*7)*DAY)} for i in range(12)]}

# Employer identity evidence is retained alongside each API source.
BOARDS = {
 '7ai':('ashby','sevenai','https://7ai.com/careers','7AI'),
 'okta':('greenhouse','okta','https://www.okta.com/company/careers/job-listing/','Okta'),
 'cloudflare':('greenhouse','cloudflare','https://www.cloudflare.com/careers/','Cloudflare'),
 'rubrik':('greenhouse','rubrik','https://boards-api.greenhouse.io/v1/boards/rubrik','Rubrik'),
 'zscaler':('greenhouse','zscaler','https://boards-api.greenhouse.io/v1/boards/zscaler','Zscaler'),
 'axonius':('greenhouse','axonius','https://boards-api.greenhouse.io/v1/boards/axonius','Axonius'),
 'jfrog':('greenhouse','jfrog','https://boards-api.greenhouse.io/v1/boards/jfrog','JFrog'),
 'netskope':('greenhouse','netskope','https://boards-api.greenhouse.io/v1/boards/netskope','Netskope'),
 'bigid':('greenhouse','bigid','https://boards-api.greenhouse.io/v1/boards/bigid','BigID'),
 'wiz':('greenhouse','wizinc','https://boards-api.greenhouse.io/v1/boards/wizinc','Wiz'),
 'tenable':('greenhouse','tenableinc','https://www.tenable.com/careers','Tenable'),
 'semgrep':('ashby','semgrep','https://semgrep.dev/about/careers/','Semgrep'),
 'snyk':('ashby','Snyk','https://snyk.io/careers/all-jobs/','Snyk'),
}

def hiring(kind, board, evidence, employer, captured):
    url = f'https://api.ashbyhq.com/posting-api/job-board/{board}' if kind=='ashby' else f'https://boards-api.greenhouse.io/v1/boards/{board}/jobs'
    payload = get(url)
    if kind=='greenhouse':
        identity = get(f'https://boards-api.greenhouse.io/v1/boards/{board}')
        if employer.lower() not in identity['name'].lower():
            raise ValueError('Board identity mismatch')
    jobs = payload['jobs']
    if kind=='ashby': jobs=[j for j in jobs if j.get('isListed',False)]
    jobs = list({j['id']:j for j in jobs}.values())
    dates=[]
    for j in jobs:
        value=j.get('publishedAt' if kind=='ashby' else 'first_published')
        if value:
            date=dt.datetime.fromisoformat(value.replace('Z','+00:00')).astimezone(dt.timezone.utc).date()
            if date<=captured: dates.append(date)
    return {'date':captured.isoformat(),'url':url,'count':len(jobs),**cohorts(dates,captured),
            'source':f'{employer} public {kind.title()} board; still-open posting cohorts',
            'employerUrl':evidence,'datedCount':len(dates)}

def funding_millions(funding):
    if not funding:return None
    text=funding['amount']
    if re.search(r'\+|at least|more than|over |up to|about|approximately|nearly',text,re.I):return None
    m=re.match(r'^\$([\d,.]+)\s*(billion|million|B\b|M\b)',text,re.I)
    if not m:
        raw=re.fullmatch(r"\$([\d,]+)(?:\s*\(.*\))?",text)
        return float(raw[1].replace(",",""))/1_000_000 if raw else None
    return float(m[1].replace(',',''))*(1000 if m[2].lower() in ('billion','b') else 1)

def main():
    snapshot=json.loads((P/'snapshot.json').read_text())
    edgar=json.loads((P/'../../../web/src/data/generated/edgarFacts.json').resolve().read_text())
    facts={s['id']:s for s in edgar['suppliers']}
    captured=dt.datetime.now(dt.timezone.utc).date()
    # Extend today's saved capture without fetching existing measurements again.
    cached = json.loads((P/'performance.json').read_text()) if '--extend' in sys.argv else {}
    if cached and cached['asOf'] != ASOF.isoformat():
        raise ValueError('Cannot extend a different cutoff')
    companies={}
    failures=[]
    work=[]
    for c in snapshot['companies']:
        cid=c['id']; company=c['kind']=='Company'
        row={'quarters':None,'stock':None,'hiring':None,'fundingMillions':funding_millions(c['funding']) if company else None,
             'revenue':c['revenue'] if company else None,'funding':c['funding'] if company else None}
        if c['certified'] and cid in facts:
            f=facts[cid]
            q=sorted([q for q in f['quarters'] if q['periodEnd']<=ASOF.isoformat() and q['filedDate']<=ASOF.isoformat()],key=lambda q:q['periodEnd'])[-8:]
            if q:
                assert int(str(c['revenue']['value']).replace('$','').replace(',',''))==q[-1]['value'],cid
                assert f"/data/{int(f['cik'])}/" in q[-1]['sourceUrl'],cid
                row['quarters']=[{'date':q['periodEnd'],'value':q['value'],'url':q['sourceUrl']} for q in q]
        companies[cid]=row
        old = cached.get('companies',{}).get(cid,{})
        if old.get('stock'):
            row['stock']=old['stock']
        if old.get('hiring') and old['hiring']['date']==captured.isoformat():
            row['hiring']=old['hiring']
        ticker=c['ticker']
        if not row['stock'] and company and (re.fullmatch(r'[A-Z]{1,5}',ticker) or cid=='trend-micro'):
            work.append((cid,'stock',lambda t=('4704.T' if cid=='trend-micro' else ticker):stock(t)))
        if cid in BOARDS and not row['hiring']:
            work.append((cid,'hiring',lambda b=BOARDS[cid]:hiring(*b,captured)))
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        futures={pool.submit(fn):(cid,section) for cid,section,fn in work}
        for future in concurrent.futures.as_completed(futures):
            cid,section=futures[future]
            try:companies[cid][section]=future.result()
            except Exception as e:failures.append(f'{cid} {section}: {type(e).__name__}: {e}')
    result={'asOf':ASOF.isoformat(),'collectedAt':dt.datetime.now(dt.timezone.utc).isoformat(),
            'method':{'quarters':'USD quarterly revenue, existing certified EDGAR facts',
              'stock':'Daily closing price returns; excludes dividends; currencies separate',
              'hiring':'Open listings at capture; recent/prior 30-day publication cohorts; twelve 7-day bins; no historical open-role or hires claim'},
            'companies':companies,'failures':sorted(failures)}
    (P/'performance.json').write_text(json.dumps(result,indent=2)+'\n')
    # Read back the saved artifact before reporting success.
    saved=json.loads((P/'performance.json').read_text())
    print(json.dumps({'coverage':{key:sum(c[key] is not None for c in saved['companies'].values()) for key in ('quarters','stock','hiring')},'failures':failures}))

if __name__=='__main__':main()
