"""Check public file discovery locally and exercise the standalone prototype offline."""
import argparse
import json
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
    for filename in ("", "llms.txt", "index.md", "snapshot.json"):
        with urlopen(origin + "/" + filename, timeout=6) as response:
            assert response.status == 200
            body = response.read()
        assert body == (HERE / (filename or "index.html")).read_bytes(), filename
        docs[filename] = body.decode()
    for path in ("llms.txt", "index.md", "snapshot.json"):
        assert f'href="./{path}"' in docs[""]
    for path in ("index.md", "snapshot.json"):
        assert f"](./{path})" in docs["llms.txt"]
    snapshot = json.loads(docs["snapshot.json"])
    assert snapshot["feed"] == SNAPSHOT["feed"]
    assert len(snapshot["feed"]) == 16 and len(FUNDING) == 2
    assert len(DEAL["items"]) == 3
    for event in snapshot["feed"]:
        assert event["date"] in docs["index.md"] and event["title"] in docs["index.md"]
        for item in event["items"]:
            assert item["url"] in docs["index.md"]
    assert "CC BY 4.0" in docs["index.md"] and "CC BY 4.0" in docs["llms.txt"]
    print("Read back all four local files, verified discovery, event dates, headlines and evidence URLs.")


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
    watch = lambda action: page.locator(f'[data-watch="{action}"]').first
    expect(watch("save")).to_be_visible()
    check_width(page)
    assert page.evaluate("pulseWatch.all()") == []
    watch("alerts").click()
    expect(page.locator(".wl-match")).to_have_count(3)
    expect(page.locator(".wl-feed")).to_contain_text("12.4%")
    check_width(page)
    if width != 390:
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
    for box in page.locator('[name=group]:checked').all()[::-1]:
        box.uncheck()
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
    page.locator('.xp-crumb a[href="#watchlists"]').click()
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
    page.locator('[data-query="0"]').click()
    expect(rows).to_have_count(2)
    for event in FUNDING:
        expect(rows.filter(has_text=event["title"])).to_have_count(1)
    page.locator('[data-query="2"]').click()
    expect(rows).to_have_count(sum(e["company"] == "f5" for e in SNAPSHOT["feed"]))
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
    page.locator("#ask").fill("no match zzqq")
    page.locator("#ask").press("Enter")
    expect(rows).to_have_count(0)
    page.locator(".hp-agent").click()
    page.locator("#ag-scope").select_option(index=1)
    assert packet(page)["changes"] == []
    print("Day focus, 3 question presets, conditional agreement, meeting prompts, saved brief, JSON and Markdown downloads, filtered, full and empty views passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default="http://localhost:4177")
    parser.add_argument("--section", choices=("all","watchlists","reader"), default="all")
    args = parser.parse_args()
    if args.section != "watchlists":
        discover(args.origin.rstrip("/"))
    errors, external = [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for width, height in ((1440,900), (320,700), (390,844)):
                page = browser.new_page(viewport={"width":width, "height":height}, reduced_motion="reduce")
                page.set_default_timeout(5000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("request", lambda r: external.append(r.url) if r.url.startswith(("https:", "http:")) else None)
                page.route("**/*", lambda route: route.abort() if route.request.url.startswith(("http:", "https:")) else route.continue_())
                if args.section != "reader":
                    inspect_watchlists(page,width)
                if args.section == "watchlists":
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
