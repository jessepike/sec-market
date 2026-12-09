import json, sys, tempfile, unittest
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import check  # noqa: E402

HERE = Path(__file__).parent
CFG = check.load_config()
MARKET = json.loads((check.ROOT / 'contracts/market.json').read_text())
SUPPLIERS = [s for s in MARKET['suppliers'] if s['kind'] != 'segment']


def source(supplier, items=(), pending=(), held=(), err='', outcome='not_checked', modified=None, history=None):
    return {'supplierId': supplier, 'outcome': outcome, 'errorCode': err, 'day': '2026-12-09', 'items': list(items),
            'modified': modified or {}, 'itemDates': {}, 'pending': set(pending), 'read': set(), 'held': list(held),
            'history': history or [('2026-12-09', outcome, err)]}


ZENITY_URL = 'https://www.f5.com/company/news/press-releases/f5-to-acquire-ai-agent-security-leader-zenity'


class Classify(unittest.TestCase):
    def test_types(self):
        cases = {
            'F5 to acquire AI agent security leader Zenity': 'acquisition',
            'Cyera raises $400M Series E at $9B valuation': 'funding',
            'Sophos lays off 6% of staff': 'layoff',
            'Okta names Jane Roe chief financial officer': 'exec-change',
            'Zscaler prices $1.5 billion convertible senior notes offering': 'debt',
            'F5 launches AI gateway': None,
            'Fortinet, Inc. $FTNT Shares Bought by Vanguard Group': None,
            'Analysts raise price target on CrowdStrike': None,
        }
        for title, want in cases.items():
            self.assertEqual(check.classify(title), want, title)

    def test_first_pass_false_alarms(self):
        # Real headlines from the 2026-12-09 first pass that are not news the site carries.
        noise = {
            'cloudflare': 'Cloudflare raises R2 Standard storage prices by 23% starting January 2027',
            'cyberark': 'Akeyless Appoints Former CyberArk Executive Andrea Benson As CMO Amid Growth In AI Agent Security',
            'netskope': 'William J.G. Griffith Acquires 636,945 Netskope Shares Through ICONIQ Fund Distributions',
            'panw': 'Wedbush Raises Its Palo Alto Networks Target to $525. Is It Still Too Low?',
            's1': 'SentinelOne Q3 Loss Narrows; Revenue Rises 22%, Raises FY27 Outlook',
            'rubrik': 'Cybersecurity Stock Rubrik Has Nearly Quadrupled Since Its IPO. Could It Still Make You a Millionaire?',
            'orca': 'Orca Security - 2026 Funding Rounds & List of Investors',
            'dragos': "Private links and login details exposed? Dragos investigation raises questions over MiniMax's AI security",
            'veeam': 'Veeam appoints Nitin Ahuja as VP of data and AI security for Asia Pacific and Japan',
            'veeam2': 'Veeam Appoints Nitin Ahuja as Vice President, Data and AI Security for Asia Pacific and Japan',
            'cdw': 'CDW Just Raised Its Dividend 8%. This Overlooked Tech Stock Deserves a Closer Look',
        }
        terms = {s['id']: check.company_terms(s, CFG) for s in SUPPLIERS}
        for sid, title in noise.items():
            self.assertIsNone(check.classify(title, terms[sid.rstrip('2')]), title)
        real = {
            ('panw', 'Palo Alto Networks to acquire Embrace for digital experience monitoring'): 'acquisition',
            ('crwd', 'CrowdStrike to acquire Fiddler AI and Dreadnode for $495 million'): 'acquisition',
            ('xage', 'Xage Security raises $65M Series C for AI-era identity security'): 'funding',
            ('aikido', 'Cybersecurity unicorn Aikido Security raises €342 million at a €3.6 billion valuation'): 'funding',
            ('black-duck', 'Black Duck Names Balaji Yelamanchili Chief Executive Officer'): 'exec-change',
            ('netskope', 'Netskope appoints Greg Kitchener CFO'): 'exec-change',
            ('checkpoint-sase', 'Check Point Software Appoints Former Meta CISO Guy Rosen to Board of Directors'): 'exec-change',
            ('trace3', "Trace3 completes acquisition of Calian Group's US commercial IT assets"): 'acquisition',
        }
        for (sid, title), want in real.items():
            self.assertEqual(check.classify(title, terms[sid]), want, title)

    def test_names_are_case_sensitive_whole_words(self):
        expel = next(s for s in SUPPLIERS if s['id'] == 'expel')
        terms = check.company_terms(expel, CFG)
        self.assertTrue(check.mentions('Expel names new CEO', terms))
        self.assertFalse(check.mentions('School may expel students', terms))
        self.assertFalse(check.mentions('F55 router', ['F5']))
        self.assertTrue(check.mentions("F5's deal", ['F5']))


class Compare(unittest.TestCase):
    def stories(self):
        news = json.loads((HERE / 'fixtures/news.json').read_text())
        return check.news_candidates(SUPPLIERS, CFG, news, '2026-11-25')

    def test_one_story_for_both_parties_and_noise_dropped(self):
        st = self.stories()
        acq = [s for s in st if s['type'] == 'acquisition']
        self.assertEqual(len(acq), 1)
        self.assertEqual(sorted(acq[0]['parties']), ['f5', 'zenity'])
        self.assertEqual(len(acq[0]['headlines']), 2)
        self.assertNotIn('Zenity', acq[0]['distinct'])  # a tracked party, matched through partyTerms

    def test_match_needs_the_named_party(self):
        events = json.loads((HERE / 'fixtures/events.json').read_text())['events']
        st = {s['type']: s for s in self.stories()}
        # An older CalypsoAI acquisition does not cover the Zenity story.
        self.assertIsNone(check.published_match(st['acquisition'], events + [
            {'id': 'old', 'supplierId': 'f5', 'date': '2026-11-20', 'type': 'acquisition', 'text': 'F5 will acquire CalypsoAI'}]))
        self.assertIsNotNone(check.published_match(st['acquisition'], events + [
            {'id': 'new', 'supplierId': 'zenity', 'date': '2026-12-03', 'type': 'acquisition', 'text': 'F5 agreed to acquire Zenity'}]))
        self.assertIsNotNone(check.published_match(st['exec-change'], events))


class Diagnose(unittest.TestCase):
    story = {'supplierId': 'f5', 'type': 'acquisition', 'date': '2026-12-03', 'parties': ['f5', 'zenity'], 'distinct': ['Zenity'],
             'headlines': [{'title': 'F5 to acquire AI agent security leader Zenity'}]}

    def test_stages(self):
        held = {'reason': 'Fact date not grounded in source', 'predicate': 'acquisition', 'date': '2026-12-03', 'quote': 'q', 'url': ZENITY_URL}
        pipe = {'sources': {'f5:official:2': source('f5', [ZENITY_URL], held=[held])}}
        d = check.diagnose(self.story, pipe, MARKET['sources'])
        self.assertEqual((d['stage'], d['reason']), ('HELD', 'Fact date not grounded in source'))
        pipe = {'sources': {'f5:official:2': source('f5', [ZENITY_URL], pending=[ZENITY_URL], err='SUBSCRIPTION_CALL_BUDGET_EXHAUSTED')}}
        self.assertEqual(check.diagnose(self.story, pipe, MARKET['sources'])['stage'], 'NOT_READ')
        pipe = {'sources': {'f5:official:2': source('f5', [ZENITY_URL])}}
        self.assertEqual(check.diagnose(self.story, pipe, MARKET['sources'])['stage'], 'NOT_TAKEN')
        pipe = {'sources': {'f5:official:2': source('f5', ['https://www.f5.com/company/news/press-releases/earnings-q1-fy24'])}}
        self.assertEqual(check.diagnose(self.story, pipe, MARKET['sources'])['stage'], 'NOT_LISTED')
        self.assertEqual(check.diagnose(self.story, None, MARKET['sources'])['stage'], 'NO_ARCHIVE')


class InsideOut(unittest.TestCase):
    def test_alarms(self):
        today = date(2026, 12, 9)
        held = [{'reason': 'Fact date not grounded in source', 'predicate': 'acquisition', 'date': '2026-12-03', 'quote': 'q', 'url': ZENITY_URL},
                {'reason': 'Fact date missing', 'predicate': 'revenue', 'date': '2026-12-03', 'quote': 'q', 'url': ZENITY_URL},
                {'reason': 'Fact date missing', 'predicate': 'acquisition', 'date': '2014-05-01', 'quote': 'q', 'url': ZENITY_URL}]
        fresh = 'https://zenity.io/press-release/zenity-expands'
        pipe = {'sources': {
            'f5:official:2': source('f5', [ZENITY_URL], held=held),
            'zenity:official:2': source('zenity', [fresh], pending=[fresh], modified={fresh: '2026-11-17T19:42:37Z'},
                                        err='SUBSCRIPTION_CALL_BUDGET_EXHAUSTED',
                                        history=[(f'2026-12-0{n}', 'not_checked', 'SUBSCRIPTION_CALL_BUDGET_EXHAUSTED') for n in range(5, 10)]),
        }}
        io = check.inside_out(pipe, [], today, CFG)
        self.assertEqual([(h['supplierId'], h['type']) for h in io['heldRecent']], [('f5', 'acquisition')])
        self.assertEqual(io['unreadNewPages'][0]['sourceId'], 'zenity:official:2')
        self.assertEqual(io['sourcesNotRead'][0]['runs'], 5)
        # A published event of the same kind clears the held alarm.
        published = [{'supplierId': 'f5', 'type': 'acquisition', 'date': '2026-12-03'}]
        self.assertEqual(check.inside_out(pipe, published, today, CFG)['heldRecent'], [])


class EndToEnd(unittest.TestCase):
    def test_fixture_run(self):
        with tempfile.TemporaryDirectory() as out:
            rep = check.main([out, '--events', str(HERE / 'fixtures/events.json'), '--news-fixture', str(HERE / 'fixtures/news.json'),
                              '--today', '2026-12-09'], annotations=False)
            self.assertEqual(rep['summary']['missed'], 1)
            self.assertEqual(len(rep['matched']), 1)
            self.assertIn('Zenity', (Path(out) / 'missed-news.md').read_text())


if __name__ == '__main__':
    unittest.main()
