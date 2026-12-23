import datetime as dt
import importlib.util
import json
import pathlib
import unittest
P=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('performance',P/'prepare-performance.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

class PerformanceTests(unittest.TestCase):
    def test_returns_use_prior_close_and_calendar_window(self):
        s=[{'date':'2025-12-22','value':50},{'date':'2026-09-23','value':80},
           {'date':'2026-11-20','value':100},{'date':'2026-12-22','value':110}]
        self.assertEqual(m.returns(s,m.ASOF),{'30':10.0,'90':37.5,'365':120.0})
        self.assertIsNone(m.returns(s[1:],m.ASOF)['365'])
    def test_hiring_boundary_bins(self):
        end=dt.date(2026,12,24)
        days=[end-m.DAY,end-30*m.DAY,end-31*m.DAY,end-60*m.DAY,end-61*m.DAY,end-84*m.DAY,end-85*m.DAY]
        got=m.cohorts(days,end-m.DAY)
        self.assertEqual((got['recent'],got['previous']),(2,2))
        self.assertEqual(len(got['weeks']),12)
        self.assertEqual(sum(v['value'] for v in got['weeks']),6)
        self.assertEqual(got['weeks'][0]['date'],'2026-10-01')
    def test_funding_is_unambiguous(self):
        for text,value in [('$130 million',130),('$1 billion',1000),('$409 million (initial round)',409),('$500 million+',None),('more than $65 million',None),('€40 million',None)]:
            self.assertEqual(m.funding_millions({'amount':text}),value)
    def test_saved_data_identity_and_dates(self):
        data=json.loads((P/'performance.json').read_text())
        supplier={c['id']:c for c in json.loads((P/'snapshot.json').read_text())['companies']}
        self.assertEqual(set(data['companies']),set(supplier))
        stock_tickers=set()
        for cid,c in data['companies'].items():
            if c['quarters']:
                self.assertTrue(supplier[cid]['certified'])
                self.assertLessEqual(len(c['quarters']),8)
                for q in c['quarters']:
                    self.assertTrue(q['url'].startswith('https://www.sec.gov/Archives/edgar/data/'))
                    self.assertGreater(q['value'],0)
            if c['stock']:
                s=c['stock']
                self.assertEqual(supplier[cid]['kind'],'Company')
                self.assertNotIn(s['ticker'],stock_tickers);stock_tickers.add(s['ticker'])
                self.assertEqual(s['series'],sorted(s['series'],key=lambda x:x['date']))
                self.assertLessEqual(s['date'],data['asOf'])
                self.assertTrue(all(v['date']<=data['asOf'] for v in s['series']))
            if c['hiring']:
                h=c['hiring']
                self.assertEqual(len(h['weeks']),12)
                self.assertLessEqual(h['recent']+h['previous'],h['count'])
                self.assertLessEqual(h['datedCount'],h['count'])
                self.assertTrue(h['url'].startswith('https://'))
                starts=[dt.date.fromisoformat(w['date']) for w in h['weeks']]
                self.assertTrue(all((b-a).days==7 for a,b in zip(starts,starts[1:])))
                self.assertEqual(starts[-1]+7*m.DAY,dt.date.fromisoformat(h['date'])+m.DAY)
        for cid in ('7ai','okta','cloudflare','rubrik','zscaler'):
            self.assertIsNotNone(data['companies'][cid]['hiring'])
        for cid,value in [('7ai',130),('cyera',1000),('xage',65),('torq',140)]:
            self.assertEqual(data['companies'][cid]['fundingMillions'],value)

if __name__=='__main__':unittest.main()
