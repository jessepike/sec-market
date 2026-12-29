"""D-163: live PR Newswire issuer pages feed daily discovery; the sealed Cato/Chainguard layout stays exact."""
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "web/scripts/pipeline"), str(ROOT / "ops/ci")]
from contracts import ContractError, validate_contract
import discovery
import prnewswire_press_list as parser
from test_prnewswire_press_list import card

LIVE = "ping-identity:official:4"
AS_OF = "2026-12-09T12:00:00Z"


def live_page(cards, number=1, terminal=True, source_id=LIVE, head_suffix="&amp;pagesize=25", column="col-md-8 col-sm-8"):
    """The late-2026 layout: issuer-path pager links, pagesize in head links, col-sm-8 list column."""
    root = parser.index_url(source_id)
    path = "/news/" + parser.ISSUERS[source_id][0] + "/"
    def link(n): return path + "?page=" + str(n) + "&amp;pagesize=25"
    previous = ('<li class="disabled"><a aria-label="Previous"><span aria-hidden="true">«</span></a></li>' if number == 1 else
                '<li><a aria-label="Previous" href="' + link(number - 1) + '"><span aria-hidden="true">«</span></a></li>')
    numbered = "".join("<li" + (' class="active"' if n == number else "") + "><a" +
                       ("" if n == number else ' href="' + link(n) + '"') + ">" + str(n) + "</a></li>"
                       for n in range(1, (number if terminal else number + 1) + 1))
    following = ('<li class="disabled"><a aria-label="Next"><span aria-hidden="true">»</span></a></li>' if terminal else
                 '<li><a aria-label="Next" href="' + link(number + 1) + '"><span aria-hidden="true">»</span></a></li>')
    metadata = ('<link rel="prev" href="' + root + ("?page=" + str(number - 1) + head_suffix if number > 2 else "") + '">'
                if number > 1 else "")
    metadata += '<link rel="next" href="' + root + "?page=" + str(number + 1) + head_suffix + '">' if not terminal else ""
    canonical = root + ("?page=" + str(number) if number > 1 else "")
    return ('<html><head><link rel="canonical" href="' + canonical + '">' + metadata + '</head><body>'
            '<main id="main" class="headline-listing" role="main" tabindex="-1"><section class="container"><h1>News from ' +
            parser.ISSUERS[source_id][1] + '<small>Publisher boilerplate</small></h1></section><section class="container">'
            '<div class="row"><div class="' + column + '"><div class="card-list card-list-hr nativo-section">'
            '<h2 class="section-header">Latest<small></small></h2>' + "".join(cards) + '</div></div></div></section>'
            '<section class="container"><div class="row"><div class="col-sm-12"><div class="toolbar-container">'
            '<div class="pagination-bar"><div class="page-list pull-right"><nav aria-label="pagination"><ul class="pagination">' +
            previous + numbered + following + '</ul></nav></div></div></div></div></div></section></main></body></html>').encode()


def source(source_id=LIVE):
    market = json.loads((ROOT / "contracts/market.json").read_text())
    return next(s for s in market["sources"] if s["id"] == source_id)


def requester(pages):
    calls = []
    def request(url):
        calls.append(url)
        return ({"status": "fetched", "requestedUrl": url, "finalUrl": url, "fetchedAt": AS_OF}, pages[url])
    return request, calls


class IssuerDiscoveryTests(unittest.TestCase):
    def test_contract_binds_the_four_issuer_pages(self):
        market = json.loads((ROOT / "contracts/market.json").read_text())
        validate_contract(market)
        bound = {s["id"]: s["url"] for s in market["sources"]
                 if s.get("htmlCompleteness") == "prnewswire-issuer-calendar-window-v1"}
        self.assertEqual(bound, {sid: parser.index_url(sid) for sid in parser.LIVE_SOURCES})
        broken = json.loads(json.dumps(market))
        next(s for s in broken["sources"] if s["id"] == LIVE)["url"] = "https://www.prnewswire.com/news/other/"
        with self.assertRaises(ContractError):
            validate_contract(broken)

    def test_first_page_with_older_release_completes_with_dates(self):
        cards = [card(1, "Dec 08, 2026, 09:00 ET", href="/news-releases/ping-identity-new-1.html"),
                 card(2, "Oct 30, 2026, 09:00 ET", href="/news-releases/ping-identity-older-2.html")]
        request, calls = requester({parser.index_url(LIVE): live_page(cards)})
        result = discovery.discover(source(), request)
        self.assertTrue(result["complete"], result["reason"])
        self.assertEqual(calls, [parser.index_url(LIVE)])
        self.assertEqual(result["itemDates"], {
            "https://www.prnewswire.com/news-releases/ping-identity-new-1.html": "2026-12-08",
            "https://www.prnewswire.com/news-releases/ping-identity-older-2.html": "2026-10-30"})

    def test_reads_next_page_until_window_proved(self):
        first = [card(n, "Dec 0" + str(9 - n % 5) + ", 2026, 09:00 ET") for n in range(25)]
        first.sort(key=lambda c: c.split("<small>")[1], reverse=True)
        second = [card(30, "Oct 01, 2026, 09:00 ET")]
        pages = {parser.index_url(LIVE): live_page(first, terminal=False),
                 parser.index_url(LIVE, 2): live_page(second, number=2)}
        request, calls = requester(pages)
        result = discovery.discover(source(), request)
        self.assertTrue(result["complete"], result["reason"])
        self.assertEqual(calls, [parser.index_url(LIVE), parser.index_url(LIVE, 2)])
        self.assertEqual(len(result["items"]), 26)

    def test_window_never_proved_is_incomplete(self):
        cards = [card(1, "Dec 08, 2026, 09:00 ET")]
        request, _ = requester({parser.index_url(LIVE): live_page(cards, terminal=True)})
        result = discovery.discover(source(), request)
        self.assertTrue(result["complete"])  # terminal list: the whole history was read
        recent = [card(n, "Dec 08, 2026, 09:00 ET") for n in range(25)]
        pages = {parser.index_url(LIVE, n): live_page(recent if n == 1 else [card(100 + n * 30 + i, "Dec 07, 2026, 09:00 ET") for i in range(25)],
                                                     number=n, terminal=False) for n in range(1, 5)}
        request, _ = requester(pages)
        self.assertEqual(discovery.discover(source(), request)["reason"], "PRN_DAILY_WINDOW_UNPROVED")

    def test_redirect_or_layout_change_is_incomplete_not_raised(self):
        url = parser.index_url(LIVE)
        body = live_page([card(1, "Oct 01, 2026, 09:00 ET")])
        def moved(u): return ({"status": "fetched", "requestedUrl": u, "finalUrl": u + "x", "fetchedAt": AS_OF}, body)
        self.assertTrue(discovery.discover(source(), moved)["reason"].startswith("PRN_ISSUER_INCOMPLETE:"))
        request, _ = requester({url: body.replace(b"News from Ping Identity", b"News from Someone")})
        self.assertIn("PRN_ISSUER_HEADING_DIFFERS", discovery.discover(source(), request)["reason"])

    def test_regional_edition_card_is_listed_but_not_read(self):
        """Dec 29: Black Duck's issuer page listed a release from the /ae/ edition first."""
        cards = [card(1, "Dec 08, 2026, 09:00 ET", href="/ae/news-releases/ping-identity-riyadh-1.html"),
                 card(2, "Dec 07, 2026, 09:00 ET", href="/news-releases/ping-identity-new-2.html"),
                 card(3, "Oct 30, 2026, 09:00 ET", href="/news-releases/ping-identity-older-3.html")]
        request, _ = requester({parser.index_url(LIVE): live_page(cards)})
        result = discovery.discover(source(), request)
        self.assertTrue(result["complete"], result["reason"])
        self.assertEqual(result["items"], ["https://www.prnewswire.com/news-releases/ping-identity-new-2.html",
                                           "https://www.prnewswire.com/news-releases/ping-identity-older-3.html"])
        other = [card(1, "Dec 08, 2026, 09:00 ET", href="/xx/news-releases/ping-identity-other-1.html")]
        request, _ = requester({parser.index_url(LIVE): live_page(other)})
        self.assertIn("PRN_DETAIL_URL_INVALID", discovery.discover(source(), request)["reason"])

    def test_sealed_sources_keep_the_old_layout_exact(self):
        sealed = "cato:official:1"
        body = live_page([card(1)], terminal=False, source_id=sealed)
        with self.assertRaises(ValueError):
            parser.parse_page(sealed, parser.index_url(sealed), body, AS_OF)


if __name__ == "__main__":
    unittest.main()
