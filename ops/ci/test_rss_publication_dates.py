"""D-158: versioned publication dates, historical manifests, and contract inversion."""
import copy
import gzip
import json
import os
from unittest.mock import patch
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'web/scripts/pipeline'))
from contracts import ContractError, RSS_DATE_MODE, digest, validate_contract
from discovery import discover, xml_links
from selection import date_partitions
from separation import compatible
import roster_transition as roster
import retained_audit

BASE = 'https://example.test/feed'
URL = 'https://example.test/news/current'
OLD = 'https://example.test/news/old'
UNKNOWN = 'https://example.test/news/unknown'
OUTSIDE = 'https://outside.test/news/other'
NOW = '2026-12-04T22:00:00Z'
BODY = b"""<rss version="2.0"><channel>
  <pubDate>Fri, 04 Dec 2026 12:00:00 GMT</pubDate>
  <item><link>https://example.test/news/current</link><pubDate>Thu, 03 Dec 2026 23:30:00 -0800</pubDate></item>
  <item><link>https://example.test/news/old</link><pubDate>Thu, 01 Oct 2026 12:00:00 GMT</pubDate></item>
  <item><link>https://example.test/news/unknown</link><pubDate>invalid</pubDate></item>
  <item><link>https://outside.test/news/other</link><pubDate>Fri, 04 Dec 2026 12:00:00 GMT</pubDate></item>
</channel></rss>"""

def source(**extra):
    return dict(id='synthetic:official:1', kind='rss', registration='verified',
                url=BASE, allowedHosts=['example.test'], scopePrefixes=['/news/'],
                maxPages=2, **extra)

def replay(registered, body=BODY):
    return discover(registered, lambda url: (
        {'status': 'fetched', 'requestedUrl': url, 'finalUrl': url, 'fetchedAt': NOW}, body))


class RSSPublicationDateTests(unittest.TestCase):
    def test_legacy_exact_manifest_and_xml_shape(self):
        result = replay(source())
        self.assertTrue(result['complete'])
        self.assertEqual(result['items'], sorted([URL, OLD, UNKNOWN]))
        self.assertEqual(result['itemDates'], {})
        self.assertEqual(result['itemModified'], {})
        self.assertEqual(xml_links(BODY, BASE), {
            'kind': 'rss', 'links': sorted([URL, OLD, UNKNOWN, OUTSIDE]),
            'indexes': [], 'modified': {}})

    def test_opt_in_dates_are_scheduling_signatures(self):
        result = replay(source(rssDateMode=RSS_DATE_MODE))
        self.assertEqual(result['items'], replay(source())['items'])
        self.assertEqual(result['itemDates'], {URL: '2026-12-04', OLD: '2026-10-01'})
        self.assertEqual(result['itemModified'], result['itemDates'])
        self.assertEqual(date_partitions(result['items'], result['itemModified'],
                                         {'currentWindowDays': 30}, NOW),
                         ({URL}, {OLD}, {UNKNOWN}))
        self.assertEqual(result, replay(source(rssDateMode=RSS_DATE_MODE), gzip.compress(BODY)))

    def test_atom_published_not_updated_and_missing_timezone(self):
        body = b"""<feed xmlns="http://www.w3.org/2005/Atom">
          <entry><link href="https://example.test/news/current"/><published>2026-12-03T23:30:00-08:00</published>
            <updated>2026-12-05T00:00:00Z</updated></entry>
          <entry><link href="https://example.test/news/unknown"/><updated>2026-12-04T00:00:00Z</updated></entry>
          <entry><link href="https://example.test/news/old"/><published>2026-10-01T00:00:00</published></entry>
        </feed>"""
        self.assertEqual(replay(source(rssDateMode=RSS_DATE_MODE), body)['itemDates'],
                         {URL: '2026-12-04'})
        self.assertEqual(replay(source(), body)['itemDates'], {})

    def test_conflicting_duplicate_keeps_inventory(self):
        duplicate = b'<item><link>https://example.test/news/current</link><pubDate>Thu, 01 Oct 2026 12:00:00 GMT</pubDate></item>'
        body = BODY.replace(b'</channel>', duplicate + b'</channel>')
        result = replay(source(rssDateMode=RSS_DATE_MODE), body)
        self.assertIn(URL, result['items'])
        self.assertNotIn(URL, result['itemDates'])
        self.assertNotIn(URL, result['itemModified'])

    def test_invalid_mode_refused_and_xml_guard_unchanged(self):
        with self.assertRaises(ContractError):
            replay(source(rssDateMode='unreviewed'))
        for mode in (None, RSS_DATE_MODE):
            with self.assertRaises(ContractError):
                xml_links(b'<!DOCTYPE rss><rss/>', BASE, mode)

    def test_sitemap_legacy_modified_unchanged(self):
        body = b'<urlset><url><loc>https://example.test/news/current</loc><lastmod>2026-12-03</lastmod></url></urlset>'
        self.assertEqual(xml_links(body, BASE), {'kind': 'urlset', 'links': [URL],
                                                'indexes': [], 'modified': {URL: '2026-12-03'}})

    def test_original_discovery_replays_under_pinned_source_mode(self):
        from types import SimpleNamespace
        old_source = source()
        new_source = source(rssDateMode=RSS_DATE_MODE)
        original = {'sources': [old_source], 'collection': {'mode': 'daily_intake_with_separate_history'},
                    'schedule': {'overdueHours': 30}}
        current = dict(original, sources=[new_source])
        observation = {'status': 'fetched', 'requestedUrl': BASE, 'finalUrl': BASE,
                       'sourceId': old_source['id'], 'fetchedAt': NOW, 'body': 'fixture-body'}
        manifest = dict(replay(old_source), observations=['fixture-observation'])
        receipt = {'itemManifest': 'fixture-manifest', 'completedAt': NOW, 'discoveryComplete': True}
        store = SimpleNamespace(read=lambda key: observation, get=lambda key: BODY)
        with patch.object(retained_audit, 'resolve_origin', return_value=receipt), \
             patch.object(retained_audit, 'original_contract', return_value=original), \
             patch.object(retained_audit, '_object', return_value=manifest):
            found = retained_audit._original_discovery({'origin': {}}, current, new_source, store)
            self.assertEqual(found['items'], manifest['items'])
            self.assertEqual(found['itemDates'], {})
            self.assertEqual(found['itemModified'], {})
            manifest['itemDates'] = {URL: '2026-12-04'}
            with self.assertRaisesRegex(ContractError, 'Original discovery signature differs'):
                retained_audit._original_discovery({'origin': {}}, current, new_source, store)

    def test_future_publication_is_not_current(self):
        body = BODY.replace(b'Thu, 03 Dec 2026 23:30:00 -0800', b'Sat, 05 Dec 2026 12:00:00 GMT')
        result = replay(source(rssDateMode=RSS_DATE_MODE), body)
        self.assertEqual(date_partitions(result['items'], result['itemModified'],
                                         {'currentWindowDays': 30}, NOW),
                         (set(), {OLD}, {URL, UNKNOWN}))

    def test_conflicting_dates_across_pages_keep_inventory(self):
        next_url = BASE + '?page=2'
        body1 = BODY.replace(b'</channel>', b'<link rel="next" href="https://example.test/feed?page=2"/></channel>')
        body2 = b'<rss><channel><item><link>https://example.test/news/current</link><pubDate>Thu, 01 Oct 2026 12:00:00 GMT</pubDate></item></channel></rss>'
        pages = {BASE: body1, next_url: body2}
        registered = source(rssDateMode=RSS_DATE_MODE)
        result = discover(registered, lambda url: (
            {'status': 'fetched', 'requestedUrl': url, 'finalUrl': url, 'fetchedAt': NOW}, pages[url]))
        self.assertTrue(result['complete'])
        self.assertIn(URL, result['items'])
        self.assertNotIn(URL, result['itemModified'])

    @unittest.skipIf(os.environ.get('SMP_REHEARSAL_CONTRACT_SUBSTITUTED') == '1',
                     'The rehearsal intentionally substitutes the historical contract')
    def test_contract_transition_and_directional_semantic_bridge(self):
        current = json.loads((ROOT / 'contracts/market.json').read_bytes())
        validate_contract(copy.deepcopy(current))
        rss = [s for s in current['sources'] if s['kind'] == 'rss']
        self.assertTrue(rss)
        self.assertTrue(all(s['rssDateMode'] == RSS_DATE_MODE for s in rss))
        self.assertFalse(any('rssDateMode' in s for s in current['sources'] if s['kind'] != 'rss'))
        old = copy.deepcopy(current)
        for s in old['sources']:
            s.pop('rssDateMode', None)
        self.assertEqual(digest(old), 'd3c8a119be4371b00fbeb1c31b3632d06c4d2dfa690fdb8321ab73bb941b4a8f')
        self.assertEqual(digest(roster.base_contract(current)), roster.BASE_SHA256)
        transition = roster.load_transition()
        forged = dict(transition, rssDateModeSourceIds=transition['rssDateModeSourceIds'][:-1])
        with self.assertRaises(ContractError):
            roster.base_contract(current, forged)
        sid = rss[0]['id']
        self.assertTrue(compatible(old, current, sid))
        self.assertFalse(compatible(current, old, sid))
        tampered = copy.deepcopy(current)
        next(s for s in tampered['sources'] if s['id'] == sid)['maxPages'] += 1
        self.assertFalse(compatible(old, tampered, sid))
        tampered = copy.deepcopy(current)
        next(s for s in tampered['sources'] if s['kind'] != 'rss')['rssDateMode'] = RSS_DATE_MODE
        with self.assertRaises(ContractError):
            validate_contract(tampered)

if __name__ == '__main__':
    unittest.main()
