"""Pages without a date tag are dated by the date they print (Dec 9 2026: F5's Zenity deal was held)."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'web/scripts/pipeline'))
from discovery import Page, text_publication_date
from documents import article_input, verify_article_input
import engine

BODY = 'F5 (NASDAQ: FFIV) today announced its intent to acquire Zenity for approximately $700 million. ' * 3


def page(html, url='https://www.f5.com/company/news/press-releases/f5-to-acquire-ai-agent-security-leader-zenity'):
    return Page(html, source_url=url)


class PrintedPublicationDateTests(unittest.TestCase):
    def test_published_line_dates_an_untagged_page(self):
        p = page('<main><h1>F5 to Acquire Zenity</h1><p>Published December 3, 2026</p><p>' + BODY + '</p></main>')
        self.assertEqual(p.published, '2026-12-03')
        self.assertTrue(p.published_from_text)

    def test_wire_and_dash_datelines_with_short_months(self):
        self.assertEqual(text_publication_date('SANTA CLARA, Calif. , Sept. 1, 2026 /PRNewswire/ -- Palo Alto Networks today'), '2026-09-01')
        self.assertEqual(text_publication_date('RALEIGH, NORTH CAROLINA – Oct. 14, 2026 – Sysdig today announced'), '2026-10-14')
        self.assertEqual(text_publication_date('Offering of Notes November 16, 2026 CHANDLER, Ariz.--(BUSINESS WIRE)-- Insight'), '2026-11-16')

    def test_two_different_dates_or_a_range_give_no_date(self):
        self.assertIsNone(text_publication_date('Published May 1, 2026 and Published June 2, 2026'))
        self.assertIsNone(text_publication_date('for the period January 1, 2026 - March 31, 2026 revenue grew'))
        self.assertIsNone(text_publication_date('No dates here at all.'))

    def test_future_printed_date_is_ignored(self):
        self.assertIsNone(text_publication_date('Published December 3, 2999'))

    def test_tagged_pages_are_unchanged(self):
        tagged = page('<head><meta property="article:published_time" content="2026-11-30"></head><main><p>Published December 3, 2026</p><p>' + BODY + '</p></main>')
        self.assertEqual(tagged.published, '2026-11-30')
        self.assertFalse(tagged.published_from_text)
        timed = page('<main><div class="press-release-details__date"><time datetime="2025-12-10">Dec 10</time></div><p>Published December 3, 2026</p><p>' + BODY + '</p></main>')
        self.assertEqual(timed.published, '2025-12-10')
        self.assertFalse(timed.published_from_text)

    def test_untagged_undated_page_keeps_its_old_extractor(self):
        html = ('<main><p>' + BODY + '</p></main>').encode()
        view = article_input(html, {'requestedUrl': 'https://example.com/a', 'contentType': 'text/html'})
        self.assertEqual(view['extractor'], 3)
        self.assertNotIn('Source publication date metadata', view['modelText'])

    def test_printed_date_gets_its_own_extractor_so_old_caches_are_not_reused(self):
        html = ('<main><p>Published December 3, 2026</p><p>' + BODY + '</p></main>').encode()
        view = article_input(html, {'requestedUrl': 'https://example.com/a', 'contentType': 'text/html'})
        self.assertEqual(view['extractor'], 6)
        self.assertTrue(view['modelText'].startswith('Source publication date metadata: 2026-12-03\n'))


class FreshNewsReserveTests(unittest.TestCase):
    def pipeline(self, fresh):
        p = engine.Pipeline.__new__(engine.Pipeline)
        p.windowed = True
        p._spend_context().fresh = fresh
        p._spend_context().source = 'f5:official:2'
        return p

    def test_older_work_stops_short_of_the_news_slice(self):
        self.assertEqual(self.pipeline(False)._held_slice('documents', 80), 40)
        self.assertEqual(self.pipeline(False)._held_slice('calls', 160), 80)

    def test_news_can_spend_the_whole_budget(self):
        self.assertEqual(self.pipeline(True)._held_slice('documents', 80), 0)

    def test_slice_never_exceeds_half_of_a_small_budget(self):
        self.assertEqual(self.pipeline(False)._held_slice('documents', 8), 4)

    def test_unwindowed_policy_keeps_no_slice(self):
        p = self.pipeline(False); p.windowed = False
        self.assertEqual(p._held_slice('documents', 80), 0)


class OldRecordReplayTests(unittest.TestCase):
    """Validations made before extractor 6 replay with the old parser, exactly."""
    HTML = ('<main><p>Published December 3, 2026</p><p>' + BODY + '</p></main>').encode()
    OBS = {'requestedUrl': 'https://example.com/a', 'contentType': 'text/html'}

    def test_old_record_replays_without_printed_date(self):
        view = verify_article_input({'inputContext': {'extractor': 3}}, self.HTML, self.OBS)
        self.assertEqual(view['extractor'], 3)
        self.assertIsNone(view['page'].published)

    def test_record_without_extractor_replays_without_printed_date(self):
        self.assertEqual(verify_article_input({}, self.HTML, self.OBS)['extractor'], 3)

    def test_new_record_replays_with_printed_date(self):
        view = verify_article_input({'inputContext': {'extractor': 6}}, self.HTML, self.OBS)
        self.assertEqual(view['page'].published, '2026-12-03')


class FreshNewsSelectionTests(unittest.TestCase):
    NOW = '2026-12-11T03:20:00Z'
    MODIFIED = {'zenity': '2026-12-03T23:49:24Z', 'old': '2018-10-26T17:24:26Z', 'new': '2026-12-02T13:45:27Z'}

    def fresh(self, history, revalidation):
        return engine.fresh_news(['zenity', 'old', 'new'], history, revalidation, self.MODIFIED, self.NOW, 30)

    def test_never_reviewed_pages_in_the_window_are_news(self):
        self.assertEqual(self.fresh({}, set()), {'zenity', 'new'})

    def test_page_due_for_a_new_read_in_the_window_is_news(self):
        # Dec 11: the newly dated Zenity release waited behind older revalidation work.
        self.assertEqual(self.fresh({'zenity': {}, 'old': {}, 'new': {}}, {'zenity', 'old'}), {'zenity'})

    def test_settled_pages_are_not_news(self):
        self.assertEqual(self.fresh({'zenity': {}, 'new': {}}, set()), set())


if __name__ == '__main__':
    unittest.main()
