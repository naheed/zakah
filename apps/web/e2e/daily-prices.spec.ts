/**
 * The day's metal prices reach the report. The amounts here give a different result at the app's
 * built-in backup prices, so these tests fail if the site stops using the prices it loads.
 */

import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, PRICES, test } from './fixtures';
import { expectZakatDue, reportLink } from './helpers/wizard-helpers';

const NOTICE = /couldn't load today's metal prices/;

async function withoutPrices(page: Page) {
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    await page.route(/nisab_values|fetch-daily-nisab/, route => route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 200, headers })
        : route.fulfill({ status: 500, headers, json: { message: 'failed' } }));
}

/** The gold and silver lines of the downloaded CSV report. */
async function csvPrices(page: Page): Promise<string[]> {
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download as a spreadsheet' }).click();
    const text = readFileSync(await (await downloading).path(), 'utf8');
    return text.split('\n').filter(line => line.startsWith('Gold,') || line.startsWith('Silver,'));
}

// At the test prices the Hanafi nisab, 612.36 g of silver, is $590.64. Qaradawi's, 85 g of gold, is $8,198.43.
for (const [madhab, nisabStandard, cash, zakatDue, reason] of [
    ['hanafi', 'silver', 585, '$0', 'below the nisab, $591'],
    ['hanafi', 'silver', 600, '$15', '2.5% of $600'],
    ['qaradawi', 'gold', 8160, '$0', 'below the nisab, $8,198'],
    ['qaradawi', 'gold', 8240, '$206', '2.5% of $8,240'],
] as const) {
    test(`${madhab}: ${cash} dollars in cash is "${reason}" at the day's prices`, async ({ page }) => {
        await page.goto(reportLink({ checkingAccounts: cash, madhab, nisabStandard }));
        await expect(page.getByTestId('zakat-formula')).toContainText(reason, { timeout: 20000 });
        await expectZakatDue(page, zakatDue);
        await expect(page.getByText(NOTICE)).toHaveCount(0);
    });
}

test("gold entered by weight is valued at the day's price", async ({ page }) => {
    await page.goto('/?step=precious-metals');
    await page.getByLabel('Gold coins and bars').first().fill('100');
    await expect(page.getByText(/9,645.*at \$96\.45 a gram/)).toBeVisible({ timeout: 15000 });
});

test("a weight typed before the day's price loads gets that price once it does", async ({ page }) => {
    let sendPrices = () => {};
    const held = new Promise<void>(resolve => { sendPrices = resolve; });
    await page.route(/nisab_values/, async route => {
        await held;
        await route.fallback();
    });
    await page.goto('/?step=precious-metals');
    await page.getByLabel('Gold coins and bars').first().fill('100');
    await expect(page.getByText(/ a gram/)).toBeVisible();
    await expect(page.getByText(/at \$96\.45 a gram/)).toHaveCount(0);
    sendPrices();
    await expect(page.getByText(/9,645.*at \$96\.45 a gram/)).toBeVisible();
    await expect(page.getByLabel('Gold coins and bars').first()).toHaveValue('100');
});

test('the CSV report lists the prices that the calculation used', async ({ page }) => {
    await page.goto(reportLink({ checkingAccounts: 20000, madhab: 'hanafi' }));
    await expectZakatDue(page, '$500');
    const today = new Date().toISOString().slice(0, 10);
    expect(await csvPrices(page)).toEqual([
        `Gold,"${PRICES.gold_price}.00","${today}"`,
        `Silver,"${PRICES.silver_price}.00","${today}"`,
    ]);
});

test("when the day's prices can't be loaded, the page and the CSV say so", async ({ page }) => {
    await withoutPrices(page);
    await page.goto(reportLink({ checkingAccounts: 20000, madhab: 'hanafi' }));
    await expectZakatDue(page, '$500');
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 20000 });
    const prices = await csvPrices(page);
    expect(prices).toHaveLength(2);
    for (const line of prices) expect(line).toContain('Approximate');

    await page.goto('/?step=precious-metals');
    await expect(page.getByText(NOTICE)).toBeVisible({ timeout: 20000 });
});

test("when pound prices can't be loaded, the UK report uses pound backup prices and says so", async ({ page }) => {
    await withoutPrices(page);
    await page.goto(reportLink({ checkingAccounts: 20000, madhab: 'hanafi', currency: 'GBP' }));
    await expectZakatDue(page, '£500');
    await expect(page.getByText(NOTICE)).toContainText('gold £2,840.00 and silver £33.26', { timeout: 20000 });
    for (const line of await csvPrices(page)) expect(line).toContain('Approximate');
});
