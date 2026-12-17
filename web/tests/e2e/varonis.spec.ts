import { expect, test, type Page } from '@playwright/test'

const primaryRelease = 'https://www.proofpoint.com/us/newsroom/press-releases/proofpoint-acquire-varonis-creating-global-leader-data-and-ai-security'

for (const width of [1440, 390]) {
  test(`Varonis agreement is readable from acquisitions and supplier record at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/')
    await page.locator('.desk-counts').getByRole('button', { name: /Acquisitions & divestitures/ }).click()
    const agreement = page.locator('#tracker-changed .desk-line').filter({ hasText: 'Proofpoint acquiring Varonis' })
    // The front page keeps the last 30 days. The deal's newest dated entry is the 2026-11-16
    // proxy filing, so from 2026-12-17 the line is rightly gone (gate 49932501909 failed on
    // that alone). Then only the supplier record, which keeps every dated event, is checked.
    const note = await page.locator('.desk-counts-note').innerText()
    const lastChecked = note.match(/Last 30 days to (\d{4}-\d\d-\d\d)/)?.[1]
    expect(lastChecked).toBeTruthy()
    const inWindow = Date.parse(lastChecked!) - Date.parse('2026-11-16') <= 30 * 86400000
    if (!inWindow) {
      await expect(agreement).toHaveCount(0)
      await page.goto('/market/')
      await page.locator('#event-timeline summary').filter({ hasText: /Read all \d+ entries/ }).click()
      await page.locator('#event-timeline details li').filter({ hasText: 'DEFM14A' })
        .getByRole('button', { name: 'Varonis Systems', exact: true }).first().click()
      await expectRecord(page)
      return
    }
    await expect(agreement).toHaveCount(1)
    await expect(agreement).toBeVisible()
    await expect(agreement.locator('time').first()).toHaveAttribute('datetime', /^2026-1\d-\d\d$/)
    await expect(agreement.locator('.desk-line__status')).toHaveText('Announced')
    await expect(agreement.locator('.desk-line__amount')).toHaveText('$6.3B deal value')
    await expect(agreement.locator('.desk-line__source')).toHaveAttribute('href', primaryRelease)
    // The entry opens the full sourced text in the side panel.
    await agreement.locator('.desk-line__fact').click()
    const event = page.locator('.desk-event-dialog')
    await expect(event).toBeVisible()
    await expect(event).toContainText('approximately $6.3 billion, or $49.75 per share')
    await expect(event).toContainText('first half of 2027, subject to shareholder and regulatory approvals')
    await expect(event).toContainText('separate companies until closing')
    await expect(event.locator('.desk-dialog__events li').filter({ hasText: 'definitive agreement' }).locator('.desk-sources a')).toHaveAttribute('href', primaryRelease)
    await page.keyboard.press('Escape')
    await expect(event).toBeHidden()
    await agreement.getByRole('link', { name: 'Varonis Systems', exact: true }).click()
    await expectRecord(page)
  })
}

async function expectRecord(page: Page) {
    const record = page.getByRole('dialog', { name: 'Varonis Systems, Inc.' })
    await expect(record).toBeVisible()
    const ownership = record.locator('.desk-fact').filter({ hasText: 'Ownership' })
    await expect(ownership).toContainText('Publicly traded (Nasdaq: VRNS)')
    await expect(ownership).toContainText('Announced 2026-10-15')
    await expect(ownership).not.toContainText('Closed')
    const datedEvent = record.locator('.desk-dialog__events li').filter({ hasText: 'Proofpoint to acquire Varonis' })
    await expect(datedEvent).toBeVisible()
    await expect(datedEvent).toContainText('definitive agreement')
    await expect(datedEvent).toContainText('separate companies until closing')
    await expect(datedEvent.locator('.desk-sources a')).toHaveAttribute('href', primaryRelease)
}
