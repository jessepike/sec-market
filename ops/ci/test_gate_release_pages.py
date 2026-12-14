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


if __name__ == '__main__':
    unittest.main()
