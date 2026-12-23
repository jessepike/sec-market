"""Check public file discovery locally and exercise the standalone prototype offline."""
import argparse
import json
from collections import Counter
from datetime import date, timedelta
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).resolve().parent
HTML = (HERE / "index.html").as_uri()
SNAPSHOT = json.loads((HERE / "snapshot.json").read_text())
DEAL = next(e for e in SNAPSHOT["feed"] if e["company"] == "crwd" and e["group"] == "ownership")
FUNDING = [e for e in SNAPSHOT["feed"] if e["group"] == "funding"]


def discover(origin):
    # Verify each representation against disk and against the evidence in the snapshot.
    docs = {}
    def readback(filename):
        with urlopen(origin + "/" + filename, timeout=6) as response:
            assert response.status == 200
            body = response.read()
        assert body == (HERE / (filename or "index.html")).read_bytes(), filename
        return body.decode()

    for filename in ("", "llms.txt", "index.md", "snapshot.json", "market-index.json", "market.json", "performance.json"):
        docs[filename] = readback(filename)
        if filename:
            assert f'href="./{filename}"' in docs[""].split("</head>")[0]
        if filename not in ("", "llms.txt"):
            assert f"](./{filename})" in docs["llms.txt"]
    index = json.loads(docs["market-index.json"])
    annual = json.loads(docs["market.json"])["events"]
    assert index["eventCount"] == len(annual) == 217
    monthly_ids = []
    assert len(index["months"]) == 13
    for month in index["months"]:
        assert month["dataUrl"] == f'./months/{month["id"]}.json'
        part = json.loads(readback(month["dataUrl"][2:]))
        assert part["scope"] == month["id"] and len(part["events"]) == month["eventCount"]
        assert part["events"] == [e for e in annual if e["month"] == month["id"]]
        monthly_ids.extend(e["id"] for e in part["events"])
    assert len(monthly_ids) == len(set(monthly_ids)) == len(annual)
    assert set(monthly_ids) == {e["id"] for e in annual}
    snapshot = json.loads(docs["snapshot.json"])
    assert snapshot["feed"] == SNAPSHOT["feed"]
    assert len(snapshot["feed"]) == 16 and len(FUNDING) == 2
    assert len(DEAL["items"]) == 3
    for event in snapshot["feed"]:
        assert event["date"] in docs["index.md"] and event["title"] in docs["index.md"]
        for item in event["items"]:
            assert item["url"] in docs["index.md"]
    assert "CC BY 4.0" in docs["index.md"] and "CC BY 4.0" in docs["llms.txt"]
    print("Read back all 20 static files. All 217 market events appeared exactly once across 13 months.")


def check_width(page):
    bounds = page.evaluate("""() => [innerWidth, document.body.scrollWidth,
        document.documentElement.scrollWidth, document.querySelector('main').scrollWidth]""")
    assert max(bounds) <= bounds[0]+1, (bounds, page.url)


def packet(page):
    return json.loads(page.locator(".agent-view pre").text_content())


def download(page):
    with page.expect_download() as request:
        page.locator("#ag-save").click()
    return request.value.path().read_text()


def inspect_watchlists(page, width):
    page.goto(HTML+"#home")
    expect(page.locator(".hp-watch")).to_have_text("Track suppliers")
    if width == 320:
        page.locator("#hp-menu").click()
        page.locator('#hp-nav a[href="#watchlists"]').click()
    else:
        page.locator(".hp-watch").click()
        expect(page.locator("#wl-name")).to_be_focused()
        expect(page.locator('[name=supplier]:checked')).to_have_count(0)
        page.locator("#wl-cancel").click()
    watch = lambda action: page.locator(f'[data-watch="{action}"]').first
    expect(watch("save")).to_be_visible()
    check_width(page)
    assert page.evaluate("pulseWatch.all()") == []
    watch("alerts").click()
    expect(page.locator(".wl-match")).to_have_count(3)
    expect(page.locator(".wl-feed")).to_contain_text("12.4%")
    check_width(page)
    if width != 390:
        page.locator('.wl-manage > summary').click()
        watch("edit").click()
        expect(page.locator("#wl-name")).to_be_visible()
        assert page.locator("#drawer").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
        page.locator("#wl-cancel").click()
        return

    # Opening a company starts a draft. It must not alter stored suppliers on its own.
    page.goto(HTML+"#company/okta")
    page.locator('[data-track="okta"]').click()
    expect(page.locator('[name=supplier]:checked')).to_have_count(1)
    expect(page.locator('[name=supplier][value=okta]')).to_be_checked()
    assert page.evaluate("pulseWatch.active()") is None
    name = 'Renewals <b>Q1</b> & "Q2"'
    page.locator("#wl-name").fill(name)
    page.locator("#wl-search").fill("F5")
    page.locator('[name=supplier][value=f5]').check()
    expect(page.locator('[name=group]:checked')).to_have_count(0)
    page.locator("#wl-growth").check()
    threshold = page.locator("#wl-number")
    preview = page.locator("#wl-preview-title")
    threshold.fill("12.4")
    expect(preview).to_contain_text("0 alerts")
    threshold.fill("15")
    expect(preview).to_contain_text("1 alert")
    expect(page.locator("#wl-preview-items")).to_contain_text("Okta")
    page.locator('[name=group][value=ownership]').check()
    expect(preview).to_contain_text("2 alerts")
    submit = page.locator('#drawer button[type=submit]')
    submit.click()
    expect(page.locator(".wl-heading h2")).to_have_text(name)
    watch("alerts").click()
    expect(page.locator(".wl-match")).to_have_count(2)
    report = next(e for e in SNAPSHOT["feed"] if e["company"] == "okta" and e["group"] == "results")
    expect(page.locator('.wl-feed a.hp-ext').last).to_have_attribute("href",report["url"])
    page.locator(f'[data-read="{report["id"]}"]').click()
    page.reload()
    expect(page.locator(".wl-unread")).to_contain_text("1 unread")
    page.locator(".hp-brand").click()
    expect(page.locator(".hp-watch")).to_have_attribute("title", name+" · 1 unread")
    check_width(page)
    page.goto(HTML+"#company/okta")
    page.locator('.pf-company-title a[href="#watchlists"]').click()
    expect(page.locator("#drawer")).not_to_be_visible()
    page.locator(".wl-more summary").click()
    watch("pause").click()
    page.reload()
    expect(page.locator(".wl-notice")).to_contain_text("paused")
    page.locator(".wl-more summary").click()
    watch("pause").click()
    watch("alerts").click()
    watch("read").click()
    expect(page.locator(".wl-unread")).to_have_count(0)
    page.locator(f'.wl-feed [data-save="{report["id"]}"]').click()
    page.locator(".hp-agent").click()
    exported = packet(page)
    assert [change["summary"] for change in exported["changes"]] == [report["title"]]
    assert "Renewals <b>" not in str(exported) and "watchlist" not in str(exported).lower()
    page.goto(HTML+"#watchlists")
    page.locator('.wl-manage > summary').click()
    watch("new").click()
    page.locator("#wl-name").fill("Contract review")
    page.locator("#wl-search").fill("Zenity")
    page.locator('[name=supplier][value=zenity]').check()
    submit.click()
    expect(page.locator(".wl-feed")).to_contain_text("F5 agreed to buy Zenity")
    switch = page.locator("[data-switch]")
    switch.select_option(label=name)
    expect(page.locator(".wl-unread")).to_have_count(0)
    switch.select_option(label="Contract review")
    page.locator(".wl-more summary").click()
    watch("remove").click()
    watch("confirm-remove").click()
    expect(page.locator(".wl-heading h2")).to_have_text(name)
    assert len(page.evaluate("pulseWatch.all()")) == 1
    print("Watchlist drafts, strict growth threshold, alert reasons, sources, saved state, pause, read, brief privacy, list switching and deletion passed.")


def inspect_pulse(page, width):
    page.goto(HTML+"#watchlists")
    page.locator('[data-watch="save"]').click()
    watchlist = page.evaluate("pulseWatch.active()")
    assert watchlist and watchlist["ids"]
    page.locator(".hp-brand").click()
    rows = page.locator("#events article")
    reset = page.get_by_role("button", name="Reset view", exact=True)
    wave = page.get_by_role("button", name="Wave", exact=True)
    by_type = page.get_by_role("button", name="By type", exact=True)
    day = page.locator('#signal [data-day="2026-12-09"]')
    search = page.locator("#ask")
    event_type = page.locator("#type")
    expected = Counter((e["date"], e["group"]) for e in SNAPSHOT["feed"])

    def full_market():
        expect(page.locator('[data-feed=new]')).to_have_attribute("aria-pressed","true")
        expect(rows).to_have_count(page.evaluate("pulseWatch.events(pulseWatch.active()).length"))
        page.locator('[data-feed=market]').click()
        expect(rows).to_have_count(len(SNAPSHOT["feed"]))

    def check_reset():
        reset.click()
        expect(reset).to_be_hidden()
        expect(search).to_have_value("")
        expect(search).to_have_attribute("aria-expanded", "false")
        expect(event_type).to_have_value("")
        expect(wave).to_have_attribute("aria-pressed", "true")
        expect(page.locator('#signal [aria-pressed="true"], .mp-tracing, .hp-comp')).to_have_count(0)
        expect(page.locator("#hp-number")).to_have_text("1")
        expect(page.locator('#events [data-save][aria-pressed="true"]')).to_have_count(0)
        page.wait_for_function("window.scrollY === 0")
        full_market()
        expect(page.locator('#events [data-save][aria-pressed="true"]')).to_have_count(1)
        assert page.evaluate("pulseWatch.active()") == watchlist
        page.wait_for_function("window.scrollY === 0")
        check_width(page)

    expect(page.locator('#hp-search')).to_be_hidden()
    expect(reset).to_be_hidden()
    full_market()
    day.click()
    expect(reset).to_be_visible()
    expect(rows).to_have_count(2)
    rows.first.locator("[data-save]").click()
    check_reset()
    by_type.click()
    check_width(page)
    bars = page.locator("#signal [data-day]")
    expect(bars).to_have_count(len({date for date, group in expected}))
    segments = bars.locator("[data-group][data-count]").evaluate_all("""nodes => nodes.map(node =>
        [node.closest('[data-day]').dataset.day, node.dataset.group, +node.dataset.count])""")
    assert sorted(segments) == sorted([date, group, count] for (date, group), count in expected.items())
    day.click()
    expect(rows).to_have_count(2)
    expect(day).to_have_attribute("aria-pressed", "true")
    breakdown = day.locator(".hp-breakdown")
    expect(breakdown).to_be_visible()
    expect(breakdown).to_contain_text("Funding 1")
    expect(breakdown).to_contain_text("Results & guidance 1")
    check_width(page)
    wave.click()
    expect(day).to_have_attribute("aria-pressed", "true")
    assert rows.locator("time").evaluate_all("nodes=>nodes.map(n=>n.dateTime)") == ["2026-12-09"]*2
    check_reset()

    by_type.click()
    funding = page.locator('[data-pulse-group="funding"]')
    funding.click()
    expect(event_type).to_have_value("funding")
    expect(rows).to_have_count(len(FUNDING))
    day.click()
    expect(rows).to_have_count(1)
    funding.click()
    expect(event_type).to_have_value("")
    expect(rows).to_have_count(len(SNAPSHOT["feed"]))
    page.keyboard.press('/')
    expect(search).to_be_focused()
    search.fill("funding")
    search.press("Enter")
    expect(event_type).to_have_value("funding")
    page.locator('[data-pulse-group="ownership"]').click()
    expect(search).to_have_value("")
    expect(event_type).to_have_value("ownership")
    expect(rows).to_have_count(sum(e["group"] == "ownership" for e in SNAPSHOT["feed"]))
    expect(page.locator(".hp-match")).to_contain_text("Acquisitions")
    page.locator('#search-opener').click()
    search.fill("F5")
    search.press("Enter")
    event_type.select_option("ownership")
    page.locator('#signal [data-day="2026-12-03"]').click()
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text("Zenity")
    check_width(page)
    check_reset()

    for query in ("identity", "no match zzqq"):
        page.keyboard.press('/')
        search.fill(query)
        search.press("Enter")
        if query == "identity":
            assert 0 < rows.count() < len(SNAPSHOT["feed"])
        else:
            expect(rows).to_have_count(0)
        expect(reset).to_be_visible()
        check_reset()
    print(f"{width}px: daily segment counts, view switching, filters and reset with saved brief and watchlist passed.")


def inspect_phone(page):
    rows = page.locator("#events article")
    drawer = page.locator("#drawer")
    day = page.locator('[data-day="2026-12-09"]')
    day.click()
    expect(rows).to_have_count(2)
    assert rows.locator("time").evaluate_all("(all)=>all.every(t=>t.dateTime==='2026-12-09')")
    page.locator("#hp-all").click()
    expect(rows).to_have_count(len(SNAPSHOT["feed"]))
    page.locator("[data-coverage]").first.click()
    expect(drawer).to_contain_text("84 of 130")
    expect(drawer).to_contain_text("80")
    page.keyboard.press("Escape")
    page.locator('#search-opener').click()
    page.locator('[data-query="0"]').click()
    expect(rows).to_have_count(2)
    for event in FUNDING:
        expect(rows.filter(has_text=event["title"])).to_have_count(1)
    page.locator('#search-opener').click()
    page.locator('[data-query="2"]').click()
    expect(rows).to_have_count(sum(e["company"] == "f5" for e in SNAPSHOT["feed"]))
    page.locator('#search-opener').click()
    page.locator('[data-query="1"]').click()
    expect(page.locator(".hp-comp")).to_contain_text("CrowdStrike")
    expect(page.locator(".hp-comp")).to_contain_text("Zscaler")
    expect(page.locator(".hp-comp")).to_contain_text("+28.3%")
    check_width(page)
    deal = rows.filter(has_text=DEAL["title"])
    deal.locator("[data-event]").click()
    expect(drawer).to_contain_text("until closing")
    expect(drawer).to_contain_text("after closing")
    expect(drawer).to_contain_text("Falcon Flex")
    q = drawer.locator("#hp-meeting ul")
    renewal = q.inner_text()
    drawer.locator('[data-mode="1"]').click()
    assert q.inner_text() != renewal
    question = q.locator("li").first.inner_text()
    expect(drawer).to_contain_text("until closing")
    drawer.locator("[data-save]").click()
    drawer.locator("[data-brief]").click()
    expect(drawer).to_contain_text(DEAL["title"])
    drawer.locator('a[href="#agents"]').click()
    expect(page.locator(".agent-view")).to_be_visible()
    check_width(page)
    saved = packet(page)
    assert saved["scope"] == "Meeting brief" and len(saved["changes"]) == 1
    assert saved["purpose"] == "Customer meeting" and question in saved["openQuestions"]
    assert saved["partialCoverage"] and saved["window"]["through"] == SNAPSHOT["date"]
    change = saved["changes"][0]
    assert (change["companyId"], change["groupId"]) == ("crwd", "ownership")
    assert change["summary"] == DEAL["title"] and change["date"] == DEAL["date"]
    assert [e["url"] for e in change["evidence"]] == [e["url"] for e in DEAL["items"]]
    assert json.loads(download(page)) == saved
    page.locator('[data-format="md"]').click()
    markdown = download(page)
    assert markdown == page.locator(".agent-view pre").text_content()
    assert all(item["url"] in markdown for item in DEAL["items"])
    assert question in markdown and "Open questions for the customer meeting" in markdown
    assert "Coverage is partial" in markdown and "CC BY 4.0" in markdown
    page.locator('[data-format="json"]').click()
    page.locator("#ag-scope").select_option(index=1)
    assert "openQuestions" not in packet(page) and "purpose" not in packet(page)
    assert len(packet(page)["changes"]) == 3 and "Zscaler" in packet(page)["scope"]
    page.locator("#ag-scope").select_option(index=2)
    assert [c["summary"] for c in packet(page)["changes"]] == [e["title"] for e in SNAPSHOT["feed"]]
    page.locator(".hp-brand").click()
    page.locator('#search-opener').click()
    page.locator("#ask").fill("no match zzqq")
    page.locator("#ask").press("Enter")
    expect(rows).to_have_count(0)
    page.locator(".hp-agent").click()
    page.locator("#ag-scope").select_option(index=1)
    assert packet(page)["changes"] == []
    print("Day focus, 3 question presets, conditional agreement, meeting prompts, saved brief, JSON and Markdown downloads, filtered, full and empty views passed.")


def inspect_market(page, width):
    yearly = json.loads((HERE / "market.json").read_text())["events"]
    page.goto(HTML+"#market")
    expect(page.locator(".mk-trend-svg")).to_be_visible()
    expect(page.locator(".mk-trend-point")).to_have_count(13)
    month = "2026-11"
    page.locator(f'.mk-trend-point[data-month="{month}"]').click()
    expected_month = [e for e in yearly if e["month"] == month]
    expect(page.locator("#mk-trend-readout")).to_contain_text(f"{len(expected_month)} events")
    expect(page.locator("#mk-trend-month")).to_have_value(month)
    page.locator('[data-chart-mode="types"]').click()
    expect(page.locator(f'.mk-column[data-month="{month}"]')).to_have_attribute("aria-pressed","true")
    expect(page.locator(".mk-chart")).to_be_visible()
    page.locator('[data-chart-mode="trend"]').click()
    expect(page.locator(".mk-trend-svg")).to_be_visible()
    check_width(page)
    page.goto(HTML+"#market/domains")
    expect(page.locator(".mk-map")).to_be_visible()
    expect(page.locator("#mk-view [data-domain]")).to_have_count(len(SNAPSHOT["domains"]))
    check_width(page)
    tile = page.locator(".mk-tile").first
    domain = tile.get_attribute("data-domain")
    tile.click()
    expected = [e for e in yearly if domain in e["domainIds"]]
    expect(page.locator("#mk-domain-detail .mk-handoff")).to_contain_text(str(len(expected)))
    page.locator("#mk-domain-detail [data-market-event]").first.click()
    expect(page.locator("#drawer .mk-evidence a").first).to_have_attribute("href",expected[0]["evidence"][0]["url"])
    page.keyboard.press("Escape")
    tile.click()
    expect(page.locator(".mk-context .mk-handoff")).to_contain_text("217")
    page.locator('.mk-nav [href="#market/timeline"]').click()
    month = "2026-11"
    page.locator(f'.mk-trend-point[data-month="{month}"]').click()
    expect(page.locator('#hp-nav a[aria-current]')).to_have_attribute("href","#market")
    check_width(page)
    if width == 390:
        page.locator("#mk-month-detail .mk-handoff").click()
        expect(page.locator("#ag-scope option").first).to_contain_text("Market selection")
        result = packet(page)
        assert result["events"] == [e for e in yearly if e["month"] == month]
        assert result == json.loads(download(page))
        page.locator('[data-format="md"]').click()
        markdown = download(page)
        assert markdown == page.locator(".agent-view pre").text_content()
        assert all(i["url"] in markdown for e in result["events"] for i in e["evidence"])
        page.locator('[data-format="json"]').click()
        page.locator("#ag-scope").select_option(index=3)
        assert packet(page) == json.loads((HERE / "market.json").read_text())
        check_width(page)
        page.goto(HTML+"#market/domains")
    page.locator('.mk-nav [href="#market/suppliers"]').click()
    page.locator("#mk-activity").uncheck()
    expect(page.locator("#mk-suppliers [data-supplier]")).to_have_count(len(SNAPSHOT["companies"]))
    page.locator("#mk-search").fill("Okta")
    page.locator('[data-supplier="okta"]').click()
    expected = [e for e in yearly if "okta" in e["companyIds"]]
    expect(page.locator("#mk-supplier-panel .mk-handoff")).to_contain_text(str(len(expected)))
    check_width(page)
    page.keyboard.press("Escape")
    page.locator('.mk-nav [href="#market/calendar"]').click()
    expect(page.locator(".xp-calendar")).to_be_visible()
    check_width(page)
    page.goto(HTML+"#watchlists")
    alerts = page.locator('[data-watch="alerts"]')
    expect(alerts).to_have_attribute("aria-label","Alerts, 3 matches, 3 unread")
    assert alerts.evaluate("e=>e.getBoundingClientRect().bottom<=innerHeight")
    if width != 390:
        return

    page.locator('.wl-manage > summary').click()
    page.locator('[data-watch="new"]').click()
    expect(page.locator("[name=group]:checked")).to_have_count(0)
    name = "Confidential demo"
    page.locator("#wl-name").fill(name)
    page.locator("#wl-search").fill("Okta")
    page.locator('[name=supplier][value=okta]').check()
    page.locator("#wl-growth").check()
    page.locator("#wl-number").fill("14.347")
    page.locator('#drawer button[type=submit]').click()
    alerts.click()
    page.locator('.wl-wave > summary').click()
    expect(page.locator(".wl-chart-head")).to_contain_text("1 event alert")
    expect(page.locator(".wl-chart [data-day]")).to_have_count(1)
    page.locator('.wl-chart [data-day="2026-12-02"]').click()
    page.locator('[data-watch="agents"]').click()
    expect(page.locator("#ag-scope option").first).to_contain_text("Matching alerts")
    result = packet(page)
    assert len(result["changes"]) == 1
    change = result["changes"][0]
    assert change["matchCategories"] == ["quarterlyGrowth"]
    growth = change["reportedGrowth"]
    assert growth["yearOverYear"] == "+12.4%" and growth["period"] == "Quarter ended 2026-10-31"
    assert growth["url"] in [item["url"] for item in change["evidence"]]
    page.locator('[data-format="md"]').click()
    markdown = download(page)
    assert growth["yearOverYear"] in markdown and growth["period"] in markdown
    for value in (name,"14.347","unread"):
        assert value not in str(result) + markdown
    page.goto(HTML+"#market/domains")
    page.locator("#mk-watch").check()
    page.locator(".mk-context .mk-handoff").click()
    expect(page.locator("#ag-scope option").first).to_contain_text("Market selection")
    assert packet(page)["events"] == expected and name not in str(packet(page))
    page.locator(".hp-brand").click()
    page.locator(".hp-agent").click()
    expect(page.locator("#ag-scope option").first).to_contain_text("Current view")
    tracked = page.evaluate("pulseWatch.events(pulseWatch.active()).map(e=>e.title)")
    assert [change["summary"] for change in packet(page)["changes"]] == tracked
    assert name not in str(packet(page)) and "14.347" not in str(packet(page))
    page.locator("#ag-scope").select_option(index=1)
    assert len(packet(page)["changes"]) == len(SNAPSHOT["feed"])
    print("Market views, source links, annual and monthly data, filtered alerts and private settings passed.")


def inspect_performance(page, width):
    for mode in ('stocks','hiring'):
        page.goto(HTML+'#market/performance/'+mode)
        expect(page.locator(f'[data-pf-mode="{mode}"]')).to_have_attribute('aria-pressed','true')
        if mode=='stocks':
            for period in ('30','365','90'):
                page.locator(f'[data-pf-range="{period}"]').click()
                expect(page.locator(f'[data-pf-range="{period}"]')).to_have_attribute('aria-pressed','true')
        check_width(page)
    for supplier in ('7ai','okta'):
        page.goto(HTML+'#company/'+supplier)
        expect(page.locator('.pf-dashboard')).to_be_visible()
        check_width(page)
    page.goto(HTML+"#watchlists")
    page.locator('[data-watch="performance"]').click()
    expect(page.locator('#wl-performance-view')).not_to_be_empty()
    check_width(page)
    page.get_by_role('button', name='Configure performance alerts').click()
    page.locator('#wl-name').fill('Private performance rules')
    page.locator('#wl-add-rule').click()
    row=page.locator('[data-rule]').last
    row.locator('[data-field="metric"]').select_option('growth')
    row.locator('[data-field="op"]').select_option('above')
    row.locator('[data-field="value"]').fill('-100')
    expect(page.locator('#wl-metric-preview')).to_contain_text('year over year')
    page.locator('#wl-add-rule').click()
    row=page.locator('[data-rule]').last
    row.locator('[data-field="metric"]').select_option('stock30')
    row.locator('[data-field="op"]').select_option('below')
    row.locator('[data-field="value"]').fill('1000')
    row.locator('[data-field="supplier"]').select_option('okta')
    page.locator('#drawer button[type=submit]').click()
    assert len(page.evaluate('pulseWatch.active().rules'))==2
    page.locator('[data-watch="alerts"]').click()
    expect(page.locator('.wl-metric-results article').first).to_be_visible()
    check_width(page)
    page.reload()
    page.locator('[data-watch="alerts"]').click()
    page.locator('[data-watch="read"]').click()
    assert all(m['id'] in page.evaluate('pulseWatch.active().read') for m in page.evaluate('pulseWatch.performance(pulseWatch.active()).matches'))
    page.locator('.wl-more summary').click()
    page.locator('[data-watch="pause"]').click()
    page.reload()
    expect(page.locator('.wl-notice')).to_contain_text('paused')
    assert page.evaluate('pulseWatch.performance(pulseWatch.active()).matches')==[]
    assert page.evaluate('pulseWatch.matches(pulseWatch.active())')==[]
    page.locator('.wl-manage > summary').click()
    page.locator('[data-watch="new"]').click()
    page.locator('#wl-name').fill('Hiring check')
    page.locator('#wl-search').fill('7AI')
    page.locator('[name=supplier][value="7ai"]').check()
    page.locator('#wl-add-rule').click()
    row=page.locator('[data-rule]').last
    row.locator('[data-field="metric"]').select_option('hiringTotal')
    row.locator('[data-field="op"]').select_option('above')
    row.locator('[data-field="value"]').fill('0')
    expect(page.locator('#wl-metric-preview')).to_contain_text('7AI')
    page.locator('#drawer button[type=submit]').click()
    page.locator('[data-watch="alerts"]').click()
    expect(page.locator('.wl-results .wl-metric-results')).to_contain_text('7AI')
    check_width(page)
    print(f'{width}px: deep links, periods, supplier charts, multi-rule preview, scope, persistence, read, pause and hiring rule passed.')


def inspect_reviews(page, width):
    page.goto(HTML+"#home")
    check_width(page)
    page.locator('.arrival-more summary').click()
    page.locator('.rv-links [href="#since"]').click()
    expect(page.locator('.rv-status')).to_contain_text('first visit')
    expect(page.locator('[data-rv="new"]')).to_have_count(0)
    rows = page.locator('#rv-results article')
    expect(rows).to_have_count(2)
    page.locator('#rv-date').fill('2026-12-17')
    expect(rows).to_have_count(1)
    page.locator('[data-rv="30"]').click()
    expect(rows).to_have_count(len(SNAPSHOT['feed']))
    check_width(page)
    # Simulate an earlier snapshot. Only the two previously absent records count.
    page.evaluate("""() => {
        const key='pulse-2030-visit-v1', data=JSON.parse(localStorage.getItem(key))
        data.ids=data.ids.slice(2)
        localStorage.setItem(key, JSON.stringify(data))
    }""")
    page.reload()
    expect(page.locator('[data-rv="new"]')).to_have_attribute('aria-pressed','true')
    expect(rows).to_have_count(2)
    rows.first.locator('[data-save]').click()
    expect(page.locator('#hp-number')).to_have_text('1')
    page.locator('.hp-brand').click()
    expect(page.locator('.rv-links [href="#since"]')).to_contain_text('2 new')
    page.locator('.arrival-more summary').click()
    page.locator('.rv-links [href="#watchlists/renewals"]').click()
    page.locator('[data-watch="dates"]').click()
    today = date.fromisoformat(page.evaluate("pulseWatch.localDay()"))
    dates = {k:(today + timedelta(days=n)).isoformat()
             for k,n in [('okta',90),('f5',0),('crwd',91),('zscaler',-1)]}
    for supplier, day in dates.items():
        page.locator(f'[data-renewal="{supplier}"]').fill(day)
    submit = page.locator('#drawer button[type=submit]')
    submit.click()
    cards = page.locator('[data-renewal-id]')
    expect(cards).to_have_count(2)
    assert cards.evaluate_all("els=>els.map(e=>e.dataset.renewalId)") == ['f5','okta']
    check_width(page)
    page.locator('[data-renewal-id="okta"] summary').click()
    expect(page.locator('[data-renewal-id="okta"] .hp-event')).to_have_count(2)
    for bucket, supplier in [('past','zscaler'),('later','crwd')]:
        page.locator(f'[data-bucket="{bucket}"]').click()
        expect(cards).to_have_attribute('data-renewal-id',supplier)
    page.locator('.hp-brand').click()
    expect(page.locator('.rv-links [href="#watchlists/renewals"]')).to_contain_text('2 in 90 days')
    expect(page.locator('.rv-links [href="#since"]')).to_contain_text('1 new')
    page.locator('.rv-links [href="#since"]').click()
    expect(rows).to_have_count(1)
    page.locator('#rv-scope').select_option('all')
    expect(rows).to_have_count(2)
    page.reload()
    expect(rows).to_have_count(0)
    assert page.evaluate('pulseWatch.active().renewals') == dates
    page.goto(HTML+'#watchlists/renewals')
    page.locator('[data-edit-date="okta"]').click()
    page.locator('[data-clear-date="okta"]').click()
    changed=(today+timedelta(days=19)).isoformat()
    page.locator('[data-renewal="f5"]').fill(changed)
    submit.click()
    expect(cards).to_have_count(1)
    expect(cards.locator('.wl-due time')).to_have_attribute('datetime',changed)
    page.locator('[data-bucket="undated"]').click()
    expect(cards).to_have_attribute('data-renewal-id','okta')
    page.locator('[data-edit-date="okta"]').click()
    page.locator('[data-renewal="okta"]').fill((today+timedelta(days=120)).isoformat())
    submit.click()
    expect(page.locator('[data-bucket="later"]')).to_have_attribute('aria-pressed','true')
    page.goto(HTML+'#watchlists')
    page.locator('[data-watch="agents"]').click()
    exported = json.dumps(packet(page))
    assert changed not in exported and 'renewals' not in exported.lower()
    assert page.evaluate("JSON.parse(localStorage.getItem('pulse-2030-visit-v1')).at") not in exported
    page.goto(HTML+'#company/okta')
    page.locator('.rv-company').click()
    expect(page.locator('[data-cmp-pick="0"]')).to_have_value('okta')
    page.locator('[data-cmp-pick="1"]').select_option('cloudflare')
    expect(page.locator('[data-cmp-series]')).to_have_count(2)
    page.locator('[data-cmp-add]').select_option('7ai')
    expect(page.locator('[data-cmp-summary="7ai"]')).to_be_visible()
    for mode in ('stock','hiring','events'):
        page.locator(f'[data-cmp-mode="{mode}"]').click()
        if mode == 'stock':
            page.locator('[data-cmp-range="30"]').click()
            expect(page.locator('[data-cmp-series]')).to_have_count(2)
        if mode == 'events':
            expect(page.locator('[data-cmp-event]').first).to_be_visible()
        check_width(page)
    page.locator('[data-cmp-remove="2"]').click()
    page.locator('[data-cmp-reset]').click()
    expect(page.locator('[data-cmp-pick]')).to_have_count(2)
    print(f'{width}px: first and later visits, watchlist scope, renewal windows, date changes and supplier comparison passed.')


def inspect_deadlines(page, width):
    page.goto(HTML+'#watchlists/renewals')
    today = date.fromisoformat(page.evaluate('pulseWatch.localDay()'))
    renewal = today + timedelta(days=120)
    deadline = renewal - timedelta(days=60)
    notice_label = deadline.strftime('%b %-d, %Y')
    watch = lambda action: page.locator(f'[data-watch="{action}"]')
    submit = page.locator('#drawer button[type=submit]')
    contract = page.locator('#drawer [data-contract="okta"]')
    lead = lambda n: contract.locator(f'[data-lead="{n}"]')
    basis = contract.locator('[data-basis="okta"]')
    auto = contract.locator('[data-auto="okta"]')
    notice = contract.locator('[data-notice="okta"]')
    due = page.locator('[data-notice-due="okta"]')
    alert = page.locator('[data-renewal-alert="okta"]')
    matches = lambda: page.evaluate('pulseWatch.renewalAlerts(pulseWatch.active())')

    # Keep a different renewal in the first window. Okta's notice deadline must
    # still be visible when the renewal itself is beyond the 90-day filter.
    watch('dates').click()
    page.locator('[data-renewal="f5"]').fill((today+timedelta(days=8)).isoformat())
    page.locator('[data-renewal="okta"]').fill(renewal.isoformat())
    auto.select_option('yes')
    notice.fill('60')
    for n in (30, 60, 90):
        lead(n).check()
    expect(basis).to_have_value('notice')
    expect(contract.locator('[data-preview="okta"]')).to_contain_text(notice_label)
    assert page.locator('#drawer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    submit.click()
    page.reload()
    expect(due).to_be_visible()
    expect(due).to_contain_text(notice_label)
    check_width(page)
    assert page.evaluate('pulseWatch.active().renewals.okta') == renewal.isoformat()
    saved = page.evaluate('pulseWatch.active().contracts.okta')
    assert saved['auto'] == 'yes' and saved['notice'] == 60
    assert saved['basis'] == 'notice' and sorted(saved['leads']) == [30, 60, 90]
    active, = matches()
    assert active['lead'] == active['daysLeft'] == 60 and active['target'] == deadline.isoformat()
    page.goto(HTML+'#home')
    expect(page.locator('.rv-links [href="#watchlists/renewals"]')).to_contain_text('1 notice')
    event_count = page.evaluate('pulseWatch.matches(pulseWatch.active()).length')
    expect(page.locator('.hp-watch')).to_contain_text(f'{event_count+1} unread')
    check_width(page)
    page.goto(HTML+'#watchlists')
    watch('alerts').click()
    expect(alert).to_be_visible()
    expect(alert).to_contain_text(notice_label)
    page.locator('.wl-wave > summary').click()
    expect(page.locator('.wl-chart-head')).to_contain_text(f'{event_count} event alerts')
    check_width(page)
    alert.locator('[data-read]').click()
    expect(watch('alerts')).to_have_attribute('aria-label', f'Alerts, {event_count+1} matches, {event_count} unread')
    page.reload()
    assert active['id'] in page.evaluate('pulseWatch.active().read')
    watch('alerts').click()
    for pause in (True, False):
        page.locator('.wl-more summary').click()
        watch('pause').click()
        expect(alert).to_have_count(0 if pause else 1)
        assert len(matches()) == (0 if pause else 1)
    assert active['id'] in page.evaluate('pulseWatch.active().read')
    watch('agents').click()
    exported = json.dumps(packet(page))
    assert all(value not in exported for value in (
        active['id'], renewal.isoformat(), deadline.isoformat(), '"contracts"', '"leads"', '"renewals"'
    ))

    # Change the basis from the full watchlist editor, then verify the alert
    # disappears while the derived notice date remains visible.
    page.goto(HTML+'#watchlists')
    page.locator('.wl-manage > summary').click()
    watch('edit').first.click()
    if not basis.is_visible():
        contract.locator('[data-settings="okta"]').click()
    basis.select_option('renewal')
    lead(60).uncheck()
    submit.click()
    assert matches() == []
    page.goto(HTML+'#watchlists/renewals')
    expect(due).to_contain_text(notice_label)
    watch('dates').click()
    if not basis.is_visible():
        contract.locator('[data-settings="okta"]').click()
    expect(basis).to_have_value('renewal')
    expect(lead(60)).not_to_be_checked()
    expect(lead(90)).to_be_checked()
    expect(lead(30)).to_be_checked()
    print(f'{width}px: renewal and notice alerts, date previews, editor sync, read, pause and agent privacy passed.')


def inspect_diligence(page, width):
    page.goto(HTML+'#home')
    if page.locator('#hp-menu').is_visible():
        page.locator('#hp-menu').click()
    page.locator('#hp-nav [href="#diligence/free"]').click()
    main = page.locator('main')
    expect(main.locator('h1')).to_contain_text('Supplier due diligence')
    expect(main).to_contain_text('Supplier A')
    expect(main).to_contain_text('Supplier B')
    expect(main.locator('#tr-need')).to_have_count(0)
    check_width(page)
    main.locator('[data-dd-cta]').click()
    expect(main.locator('[data-dd-stage="shortlist"]')).to_have_attribute('aria-current','page')
    expect(main.locator('.dd-requirements')).to_contain_text('30 days short')
    main.locator('[data-dd-next]').click()
    need = main.locator('#tr-need')
    expect(need).to_have_value('45')
    gap = main.locator('[data-tr-gap="sample-a"]')
    expect(gap).to_contain_text('30 days short')
    expect(main.locator('[data-tr-deadline="sample-a"]')).to_contain_text('Jul 2, 2027')
    need.fill('55')
    expect(gap).to_contain_text('40 days short')
    check_width(page)

    # Put a unique test term in a private review, then follow it through the
    # local save, reset, restore, and explicit decision-brief download.
    private_term = 'Trial clause 9705 & transfer schedule'
    main.locator('[data-tr-edit="sample-a"]').click()
    editor = page.locator('#drawer #tr-editor')
    expect(editor).to_be_visible()
    assert page.locator('#drawer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    editor.locator('[name="days"]').fill('35')
    editor.locator('[name="exit"]').fill(private_term)
    editor.locator('[type=submit]').click()
    expect(gap).to_contain_text('20 days short')
    main.locator('[data-tr-save]').click()
    main.locator('.tr-options > summary').click()
    main.locator('[data-tr-reset]').click()
    expect(need).to_have_value('45')
    page.reload()
    main.locator('.tr-options > summary').click()
    main.locator('[data-tr-saved]').click()
    page.locator('[data-tr-load]').first.click()
    expect(need).to_have_value('55')
    expect(gap).to_contain_text('20 days short')
    main.locator('[data-dd-tab="brief"]').click()
    main.locator('[data-tr-actions]').click()
    question = "Who verifies the handover?"
    page.locator('#tr-followups [name="ask"]').first.fill(question)
    page.locator('#tr-followups button[type="submit"]').click()
    with page.expect_download() as exported:
        main.locator('[data-tr-download]').click()
    report = exported.value.path().read_text()
    assert 'fictional' in report.lower() and 'Supplier A' in report and private_term in report
    assert question in report
    check_width(page)
    main.locator('[data-dd-free]').click()
    expect(need).to_have_count(0)
    expect(main.locator('[data-tr-download]')).to_have_count(0)
    expect(main).not_to_contain_text(private_term)

    # The real catalog and fictional example must stay separate.
    expect(main.locator('[data-dd-stage="decide"]')).to_have_attribute('aria-current','page')
    main.locator('[data-dd-stage="shortlist"]').click()
    main.locator('[data-dd-public]').click()
    for company in ['crwd', 'panw', 'zscaler']:
        expect(main.locator(f'[data-dd-record="{company}"]').first).to_be_visible()
    check_width(page)
    main.locator('[data-dd-pro]').click()
    expect(main.locator('.dd-requirements')).to_contain_text('Unknown exit window')
    main.locator('[data-dd-next]').click()
    expect(main.locator('[data-tr-edit="crwd"]')).to_be_visible()
    expect(main.locator('[data-tr-edit="sample-a"]')).to_have_count(0)
    expect(main).not_to_contain_text(private_term)
    check_width(page)
    page.goto(HTML+'#compare/okta/zscaler')
    page.locator('[data-cmp-add]').select_option('7ai')
    page.evaluate("""pulseWatch.save({name:'Private trial',ids:['okta','zscaler','7ai'],
        renewals:{okta:'2027-04-01'},contracts:{okta:{auto:'yes',notice:60}}})""")
    main.locator('.cmp-review').click()
    for company in ['okta', 'zscaler', '7ai']:
        expect(main.locator(f'[data-dd-record="{company}"]').first).to_be_visible()
    main.locator('[data-dd-pro]').click()
    expect(main.locator('.dd-requirements')).to_contain_text('Unknown exit window')
    main.locator('[data-dd-next]').click()
    main.locator('[data-tr-edit="7ai"]').click()
    expect(editor.locator('[name="days"]')).to_have_value('')
    expect(editor.locator('[name="exit"]')).to_have_value('')
    page.keyboard.press("Escape")
    main.locator('[data-tr-edit="okta"]').click()
    editor.locator('[data-tr-import]').click()
    expect(editor.locator('[name="renewal"]')).to_have_value('2027-04-01')
    expect(editor.locator('[name="notice"]')).to_have_value('60')
    editor.locator('[type=submit]').click()
    expect(need).to_have_value('')
    main.locator('[data-tr-save]').click()
    main.locator('.tr-options > summary').click()
    main.locator('[data-tr-reset]').click()
    expect(main.locator('[data-tr-deadline="okta"]')).to_have_count(0)
    main.locator('.tr-options > summary').click()
    main.locator('[data-tr-saved]').click()
    expect(page.locator('[data-tr-load]')).to_have_count(2)
    page.locator('#drawer fieldset').filter(has_text='Okta').locator('[data-tr-load]').click()
    expect(main.locator('[data-tr-deadline="okta"]')).to_contain_text('Jan 31, 2027')
    expect(need).to_have_value('')
    page.locator('.hp-agent').click()
    payload = json.dumps(packet(page))
    assert all(value not in payload for value in [private_term, question, 'sample-a','2027-04-01','Private trial'])
    print(f'{width}px: Free and Pro, editable exit terms, saved draft, brief export, agent privacy and shortlist transfer passed.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="http://localhost:4177")
    checks = {"pulse":inspect_pulse,"watchlists":inspect_watchlists,"market":inspect_market,"performance":inspect_performance,"reviews":inspect_reviews,"deadlines":inspect_deadlines,"diligence":inspect_diligence}
    parser.add_argument("--section", choices=("all","reader",*checks), default="all")
    args = parser.parse_args()
    if args.section in ("reader","all"):
        discover(args.origin.rstrip("/"))
    errors, external = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            sections = ("reader",*checks) if args.section == "all" else (args.section,)
            sizes = ((1440,900), (320,700), (390,844))
            for section, (width,height) in ((s,size) for s in sections for size in sizes):
                page = browser.new_page(viewport={"width":width, "height":height}, reduced_motion="reduce")
                page.set_default_timeout(5000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda r: external.append(r.url) if r.url.startswith(("https:", "http:")) else None)
                page.route("**/*", lambda route: route.abort() if route.request.url.startswith(("http:", "https:")) else route.continue_())
                if section != "reader":
                    checks[section](page,width)
                    page.close()
                    continue
                page.goto(HTML, wait_until="networkidle")
                expect(page.locator("#events article")).to_have_count(len(SNAPSHOT["feed"]))
                expect(page.locator(".hp-agent")).to_be_visible()
                check_width(page)
                print(f"{width}px: row two ends at y={page.locator('#events article').nth(1).evaluate('e=>Math.round(e.getBoundingClientRect().bottom)')}")
                if width == 390:
                    inspect_phone(page)
                else:
                    page.goto(HTML+"#agents")
                    expect(page.locator(".agent-view")).to_be_visible()
                    assert len(packet(page)["changes"]) == len(SNAPSHOT["feed"])
                    check_width(page)
                    page.goto(HTML+"#renewal")
                    expect(page.locator(".hp-deal")).to_contain_text("after closing")
                    check_width(page)
                page.close()
        finally:
            browser.close()
        assert not errors and not external, (errors, external)
        print("No uncaught browser errors or external requests.")
if __name__ == "__main__":
    main()
