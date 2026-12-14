"""The release gate exposes archived PR Newswire release pages to the non-SEC results refresh (SEC-080)."""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'web/scripts/pipeline'))
from storage import LocalStore
import gate

INDEX = 'https://www.prnewswire.com/news/trend-micro-incorporated/'
ARTICLE = 'https://www.prnewswire.com/news-releases/trend-micro-reports-q3-2026-results-302938200.html'


class ReleasePagesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.store = LocalStore(self.temp.name)
        self.registrations = {
            'trend-micro:official:4': {'id': 'trend-micro:official:4', 'family': 'release_distribution', 'kind': 'html_index',
                                       'allowedHosts': ['www.prnewswire.com'], 'url': INDEX},
            'trend-micro:official:2': {'id': 'trend-micro:official:2', 'family': 'official_announcements', 'kind': 'rss',
                                       'allowedHosts': ['newsroom.trendmicro.com'], 'url': 'https://newsroom.trendmicro.com/rss'},
        }

    def observe(self, oid, source, url, body, fetched, status=200):
        record = {'observationId': oid * 64, 'sourceId': source, 'requestedUrl': url, 'finalUrl': url, 'httpStatus': status,
                  'status': 'fetched' if status == 200 else 'failed', 'fetchedAt': fetched, 'contentType': 'text/html'}
        if body is not None:
            record['body'] = self.store.put(body)
        self.store.write_once(f'observations/{oid * 64}.json', record)
        return oid * 64

    def test_index_and_articles_of_release_sources_only(self):
        ids = [self.observe('a', 'trend-micro:official:4', INDEX, b'index', '2026-12-14T01:54:26Z'),
               self.observe('b', 'trend-micro:official:4', ARTICLE, b'article', '2026-12-11T03:14:59Z'),
               self.observe('c', 'trend-micro:official:4', ARTICLE.replace('302938200', '302938201'), None, '2026-12-14T01:54:27Z', 403)]
        other = [self.observe('d', 'trend-micro:official:2', 'https://newsroom.trendmicro.com/rss', b'feed', '2026-12-14T01:54:20Z')]
        verified = {'receipts': [{'sourceId': 'trend-micro:official:4', 'outcome': 'not_checked', 'observationIds': ids},
                                 {'sourceId': 'trend-micro:official:2', 'outcome': 'updated', 'observationIds': other}]}
        pages = gate.release_pages(verified, self.registrations, self.store)
        self.assertEqual(sorted(pages), sorted([INDEX, ARTICLE]))
        self.assertFalse(pages[INDEX]['document'])
        self.assertTrue(pages[ARTICLE]['document'])
        self.assertEqual(Path(pages[ARTICLE]['path']).read_bytes(), b'article')
        self.assertEqual(pages[ARTICLE]['checkedAt'], '2026-12-11T03:14:59Z')

    def test_newest_copy_of_a_page_wins(self):
        first = self.observe('e', 'trend-micro:official:4', INDEX, b'old index', '2026-12-13T01:00:00Z')
        second = self.observe('f', 'trend-micro:official:4', INDEX, b'new index', '2026-12-14T01:00:00Z')
        verified = {'receipts': [{'sourceId': 'trend-micro:official:4', 'outcome': 'updated', 'observationIds': [second, first]}]}
        pages = gate.release_pages(verified, self.registrations, self.store)
        self.assertEqual(Path(pages[INDEX]['path']).read_bytes(), b'new index')

    def test_fed_rate_table_of_its_citation_source_only(self):
        # D-168: the archived Federal Reserve H.10 yen table, for this site's dollar conversion.
        fed = gate.FED_H10_JPY_URL
        self.registrations['trend-micro:citation:fed-h10-jpy'] = {
            'id': 'trend-micro:citation:fed-h10-jpy', 'family': 'citation_integrity', 'kind': 'citation',
            'allowedHosts': ['www.federalreserve.gov'], 'url': fed}
        self.registrations['other:citation:1'] = {
            'id': 'other:citation:1', 'family': 'citation_integrity', 'kind': 'citation',
            'allowedHosts': ['www.federalreserve.gov'], 'url': 'https://www.federalreserve.gov/newsevents.htm'}
        table = self.observe('g', 'trend-micro:citation:fed-h10-jpy', fed, b'table', '2026-12-08T05:20:00Z')
        unchanged = self.observe('h', 'trend-micro:citation:fed-h10-jpy', fed, b'table', '2026-12-14T05:20:00Z', 304)
        other = self.observe('i', 'other:citation:1', 'https://www.federalreserve.gov/newsevents.htm', b'news', '2026-12-14T05:20:00Z')
        verified = {'receipts': [{'sourceId': 'trend-micro:citation:fed-h10-jpy', 'outcome': 'updated', 'observationIds': [table, unchanged]},
                                 {'sourceId': 'other:citation:1', 'outcome': 'updated', 'observationIds': [other]}]}
        pages = gate.release_pages(verified, self.registrations, self.store)
        self.assertEqual(list(pages), [fed])
        self.assertTrue(pages[fed]['rates'])
        self.assertEqual(pages[fed]['checkedAt'], '2026-12-14T05:20:00Z')
        self.assertEqual(Path(pages[fed]['path']).read_bytes(), b'table')

    def test_contract_registers_the_fed_table_as_trend_micro_citation(self):
        import json
        contract = json.loads((Path(__file__).resolve().parents[2] / 'contracts/market.json').read_text())
        source = next(s for s in contract['sources'] if s['id'] == 'trend-micro:citation:fed-h10-jpy')
        self.assertEqual((source['url'], source['kind'], source['allowedHosts']), (gate.FED_H10_JPY_URL, 'citation', ['www.federalreserve.gov']))


if __name__ == '__main__':
    unittest.main()
