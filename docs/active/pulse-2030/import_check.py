"""Exercise the local contract review flow in the built prototype with mock terms."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright

from overlay_check import AUDIT
from smoke import HTML, check_width, packet


ROUTE = HTML + '#diligence/pro/decide/okta/crwd'
TOPICS = ['exit', 'renewal', 'incident', 'data', 'deletion', 'support']
PRIVATE = 'Unrelated invoice reference 6353'
UNSELECTED = 'Support desk reference 9187'
EXIT = 'Customer may export records tagged 5149 for 35 days after termination.'
TERMS = f"""{PRIVATE}.

§1 Exit. {EXIT}
§2 Renewal. This agreement automatically renews on 2027-12-31 unless either party gives 60 days’ written notice.
§3 Support. {UNSELECTED}."""
PASTE = 'The provider must report a security incident within 14 hours of discovery.'
IMPORT_AUDIT = AUDIT.replace("const parts = '", "const parts = '.ci-dialog,")


def review(page):
    return page.evaluate("termReview.read(['okta','crwd'])")


def audit(page):
    page.evaluate('document.fonts.ready')
    check_width(page)
    dialog = page.locator('.ci-dialog[open]')
    expect(dialog).to_be_visible()
    assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    result = page.evaluate(IMPORT_AUDIT)
    assert result['controls'] and result['min'] >= 4.5, result
    assert not any(result[key] for key in ('small', 'faint', 'moving')), result


def select(page, topic):
    checkbox = page.locator(f'[data-ci-use={topic}]')
    expect(checkbox).not_to_be_checked()
    checkbox.check()
    expect(checkbox).to_be_checked()


def sample(page, sample_pdf):
    page.goto(HTML + '#diligence/free/decide/okta/crwd')
    expect(page.locator('[data-import-contract]')).to_have_count(0)
    page.goto(HTML + '#diligence/pro/import/okta/crwd')
    find = page.locator
    audit(page)
    find('[data-ci-example]').tap()
    expect(find('#ci-stage')).to_be_visible()
    expect(find('#ci-stage')).to_contain_text('6 of 6 topics matched')
    if sample_pdf:
        find('[data-ci-back]').tap()
        find('#ci-file').set_input_files(sample_pdf)
        expect(find('#ci-stage')).to_contain_text('6 of 6 topics matched')
        for field, value in dict(days='30', auto='yes', renewal='2027-12-31', notice='60').items():
            expect(find(f'#ci-stage [name={field}]')).to_have_value(value)
    expect(find('[data-ci-use]:checked')).to_have_count(0)
    expect(find('[data-ci-apply]')).to_be_disabled()
    for topic in TOPICS:
        expect(find(f'[data-ci-use={topic}]')).to_be_enabled()
    find('[data-ci-topic=renewal] summary').tap()
    audit(page)
    select(page, 'exit')
    find('#ci-stage [data-ci-cancel]').first.tap()
    expect(find('.ci-dialog[open]')).to_have_count(0)
    assert review(page)['terms'] == {'okta': {}, 'crwd': {}}


def draft(page, path):
    find = page.locator
    page.goto(ROUTE)
    find('#tr-need').fill('45')
    find('[data-tr-edit=okta]').first.tap()
    find('#tr-editor [name=support]').fill('Existing help desk 7101')
    find('#tr-editor button[type=submit]').tap()
    find('[data-tr-save]').tap()
    original = review(page)
    storage = page.evaluate('JSON.stringify(localStorage)')
    find('a[data-import-contract]').tap()
    find('#ci-supplier').select_option('crwd')
    find('#ci-file').set_input_files(dict(name='unreadable.csv', mimeType='text/csv', buffer=b'a,b'))
    expect(find('.ci-dialog')).to_contain_text('Choose a PDF, DOCX, TXT or Markdown')
    expect(find('#ci-stage')).to_be_hidden()
    find('#ci-file').set_input_files(path)
    expect(find('#ci-stage')).to_be_visible()
    for field, value in dict(days='35', auto='yes', renewal='2027-12-31', notice='60').items():
        expect(find(f'#ci-stage [name={field}]')).to_have_value(value)
    for topic in ('exit', 'renewal'):
        select(page, topic)
    assert review(page) == original
    assert page.evaluate('JSON.stringify(localStorage)') == storage
    find('[data-ci-apply]').tap()
    expect(find('[data-tr-gap=crwd]')).to_contain_text('10 days short')
    expect(find('[data-tr-deadline=crwd]')).to_contain_text('Nov 1, 2027')
    current = review(page)
    assert current['terms']['okta'] == original['terms']['okta']
    assert EXIT in current['terms']['crwd']['exitQuote']
    assert PRIVATE not in str(current) and UNSELECTED not in str(current)
    assert page.evaluate('JSON.stringify(localStorage)') == storage
    find('[data-tr-edit=okta]').first.tap()
    find('#tr-editor [data-import-contract]').tap()
    find('#ci-text').fill(PASTE)
    find('[data-ci-review]').tap()
    expect(find('[data-ci-topic=support] .ci-old')).to_contain_text('Existing help desk 7101')
    expect(find('#ci-stage [name=support]')).to_have_value('')
    select(page, 'incident')
    find('[data-ci-apply]').tap()
    expect(find('#tr-editor [name=incidentQuote]')).to_have_value(PASTE)
    assert review(page) == current
    find('#tr-editor button[type=submit]').tap()
    updated = review(page)
    assert updated['terms']['crwd'] == current['terms']['crwd']
    assert updated['terms']['okta']['support'] == 'Existing help desk 7101'
    find('[data-tr-save]').tap()
    stored = page.evaluate('JSON.stringify([localStorage,sessionStorage])')
    assert all(token not in stored for token in (PRIVATE, UNSELECTED, path.name))
    page.reload()
    assert review(page)['terms'] == updated['terms']
    expect(find('[data-tr-deadline=crwd]')).to_contain_text('Nov 1, 2027')
    find('[data-dd-tab=brief]').tap()
    with page.expect_download() as request:
        find('[data-tr-download]').click()
    brief = request.value.path().read_text()
    assert all(token in brief for token in (EXIT, PASTE, 'Existing help desk 7101'))
    assert PRIVATE not in brief and UNSELECTED not in brief
    find('.hp-agent').tap()
    public = str(packet(page))
    assert all(token not in public for token in (EXIT, PRIVATE, PASTE, UNSELECTED, 'Existing help desk 7101'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--sample-pdf', type=Path, help='Local copy of the six-clause fictional agreement')
    args = parser.parse_args()
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        path = Path(folder) / 'fictional-terms-5149.txt'
        path.write_text(TERMS, encoding='utf-8')
        browser = pw.chromium.launch()
        for width, height in ((1280, 800), (728, 800), (390, 844), (320, 720)):
            errors = []
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    has_touch=True, reduced_motion='reduce')
            page.set_default_timeout(3500)
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
            sample(page, args.sample_pdf)
            draft(page, path)
            assert not errors, errors
            page.close()
            print(f'{width}px contract review, file, paste, confirmation, brief and privacy passed.', flush=True)
        browser.close()
