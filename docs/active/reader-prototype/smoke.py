"""Check the packaged file offline in Chromium. Optionally save opening screens in a directory."""
import argparse
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

ARTIFACT = Path(__file__).resolve().with_name("index.html").as_uri()


def fits(page, element):
    box = element.bounding_box()
    viewport = page.viewport_size
    assert box and box["x"] >= 0 and box["y"] >= 0, box
    assert box["x"] + box["width"] <= viewport["width"] + 1, box
    assert box["y"] + box["height"] <= viewport["height"] + 1, box
    return round(box["y"] + box["height"])


def check_width(page):
    excess = page.evaluate("""() => Math.max(document.body.scrollWidth,
        document.documentElement.scrollWidth) - innerWidth""")
    assert excess <= 1, f"Page overflows by {excess}px at {page.url}"


def opening(page, width, output):
    page.goto(ARTIFACT, wait_until="networkidle")
    rows = page.locator("#sp-list article")
    expect(rows).to_have_count(16)
    expect(rows.first).to_contain_text("Padmanabhan Srinivasan")
    expect(rows.nth(1)).to_contain_text("$1B")
    check_width(page)
    if width in (1440, 390):
        if output:
            page.screenshot(path=output / f"prototype-{width}.png")
        for i in [0, 1]:
            row = rows.nth(i)
            source = row.locator("a[target='_blank']")
            expect(source).to_have_attribute("href", re.compile(r"^https://"))
            expect(source).to_contain_text(["Okta", "Cyera"][i])
            fits(page, source)
            bottom = fits(page, row)
        print(f"{width}px: second complete sourced row ends at y={bottom}")
    else:
        print(f"{width}px: no horizontal overflow")


def phone(page):
    rows = page.locator("#sp-list article")
    drawer = page.locator("#drawer")

    def close(trigger):
        page.keyboard.press("Escape")
        expect(drawer).to_be_hidden()
        expect(trigger).to_be_focused()

    board = rows.first.locator("button[data-event]")
    board.click()
    expect(drawer).to_contain_text("Srinivasan")
    close(board)

    coverage = page.locator(".sp-date [data-coverage]")
    coverage.click()
    expect(drawer).to_contain_text(re.compile(r"84\s*(?:of|/)\s*130"))
    expect(drawer).to_contain_text(re.compile(r"63\s*(?:of|/)\s*64"))
    expect(drawer).to_contain_text("80")
    close(coverage)

    picker = page.locator("#sp-filter")
    picker.select_option("restructuring")
    expect(rows).to_have_count(0)
    expect(page.locator("#sp-list")).to_contain_text("sources checked")
    picker.select_option("funding")
    expect(rows).to_have_count(2)
    xage = rows.filter(has_text="Xage").locator("button[data-event]")
    xage.click()
    expect(drawer).to_contain_text("$65")
    expect(drawer).to_contain_text("$155")
    expect(drawer).to_contain_text(re.compile(r"total funding", re.I))
    close(xage)
    page.locator("[data-clear]").click()
    expect(rows).to_have_count(16)
    print("Company appointment, coverage, empty filter, funding and focus return passed")

    search = page.locator("#sp-find")
    search.fill("crowd")
    matches = page.locator("#sp-results")
    expect(matches).to_contain_text("Company")
    expect(matches).to_contain_text("Product")
    search.press("Enter")
    expect(page.locator("h1")).to_have_text("CrowdStrike")
    expect(page.locator(".xp-figures")).to_contain_text("+28.3%")
    expect(page.locator(".xp-figures")).to_contain_text("+2.5 percentage points")
    check_width(page)
    for section in ("peers", "filings", "events"):
        page.locator(f'[data-jump="xp-{section}"]').click()
        expect(page.locator(f"#xp-{section}")).to_be_focused()
    page.locator('.xp-sub a[href="#domain/endpoint-xdr"]').click()
    expect(page.locator("h1")).to_have_text("Endpoint and XDR")
    expect(page.locator("#xp-results")).to_contain_text("CrowdStrike")
    check_width(page)
    print("Company and product lookup, growth comparison, section jumps and domain passed")

    page.goto(ARTIFACT + "#market")
    latest = page.locator('#xp-grid button[data-month="2026-12"][data-type="funding"]')
    expect(latest).to_be_visible()
    expect(latest).to_have_text("2")
    expect(page.locator("#xp-month h2")).to_contain_text("December 2026")
    check_width(page)
    page.locator("#xp-older").click()
    expect(latest).to_have_count(0)
    page.locator("#xp-newer").click()
    latest.click()
    expect(page.locator("#xp-month .xp-unit")).to_have_count(2)
    expect(page.locator("#xp-month")).to_contain_text("Xage")
    print("Newest month visible, older and newer navigation and sourced drilldown passed")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots", type=Path)
    output = parser.parse_args().screenshots
    if output:
        output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as driver:
        browser = driver.chromium.launch(headless=True)
        errors = []
        unexpected = []
        try:
            for width, height in [(1440, 900), (320, 700), (390, 844)]:
                page = browser.new_page(viewport={"width": width, "height": height},
                                        reduced_motion="reduce", locale="en-US")
                page.set_default_timeout(5000)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                page.on("request", lambda req: unexpected.append(req.url)
                        if req.url.split("#")[0] != ARTIFACT else None)
                page.route(re.compile("^https?://"), lambda route: route.abort())
                opening(page, width, output)
                if width == 390:
                    phone(page)
                page.close()
        finally:
            browser.close()
            if errors or unexpected:
                print("Script or console errors:", errors, "Unexpected requests:", unexpected)
        assert not errors and not unexpected
        print("No JS errors or external loads during offline testing.")


if __name__ == "__main__":
    main()
