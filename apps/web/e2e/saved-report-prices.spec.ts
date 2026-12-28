/** A saved report keeps the gold and silver prices, and so the amount, that it was calculated with. */

import type { Page } from '@playwright/test';
import { defaultFormData } from '@zakatflow/core';
import { expect, test } from './fixtures';
import { expectZakatDue, reportLink, saveReport } from './helpers/wizard-helpers';

interface Row { date: string; gold_price: number; silver_price: number }

/** From now on, the price service has these rows and answers with the latest one that is not after the day asked for. */
async function setPrices(page: Page, ...rows: Row[]) {
    await page.context().route(/nisab_values/, route => {
        const day = new URL(route.request().url()).searchParams.get('date')!.replace('lte.', '');
        const row = rows.filter(({ date }) => date <= day).sort((a, b) => b.date.localeCompare(a.date))[0];
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
        return route.fulfill({ status: 200, headers, json: row ? [{ currency: 'USD', updated_at: new Date().toISOString(), ...row }] : [] });
    });
}

const today = () => new Date().toISOString().slice(0, 10);
// The Hanafi nisab is 612.36 g of silver: $590.64 at the usual test price of $30 an ounce, and $787.52 at $40.
const dearSilver = (): Row => ({ date: today(), gold_price: 4000, silver_price: 40 });
const answers = { checkingAccounts: 600, madhab: 'hanafi' };

/** Saves a report with $15 of Zakat due, as a guest, then opens the list of saved reports after silver went up. */
async function saveThenRaisePrices(page: Page) {
    await page.goto(reportLink(answers));
    await expectZakatDue(page, '$15');
    await saveReport(page);
    await page.waitForFunction(() => localStorage.getItem('zakat-guest-history'));
    await page.waitForTimeout(500); // the session is written just after
    await setPrices(page, dearSilver());
    await openList(page);
    await expect(page.getByText('$15', { exact: true })).toBeVisible();
    // The prices of the report, not today's
    await expect(page.getByText(/^Method: Hanafi\. Gold \$[\d,.]+ and silver \$30\.00 per ounce on /)).toBeVisible();
}

async function openList(page: Page) {
    await page.goto('/calculations');
    const close = page.getByRole('dialog').getByRole('button', { name: 'Close' });
    await close.click({ timeout: 5000 }).catch(() => {}); // The storage question, the first time only
}

test('a report from a link shows the prices of the chat, and can change to today\'s', async ({ page }) => {
    await setPrices(page, dearSilver());
    // Zakat is due at $30 an ounce, and not at today's $40
    await page.goto(reportLink({ ...answers, prices: { gold: 4000, silver: 30, asOf: '2026-12-26', currency: 'USD' } }));
    await expectZakatDue(page, '$15');
    await expect(page.getByText(/This report uses gold and silver prices from Dec 26, 2026/)).toBeVisible();

    await page.getByRole('button', { name: "Update to today's prices" }).click();
    await expectZakatDue(page, '$0');
});

test('a saved report from a link keeps the prices of the chat', async ({ page }) => {
    await setPrices(page, dearSilver());
    await page.goto(reportLink({ ...answers, prices: { gold: 4000, silver: 30, asOf: '2026-12-26', currency: 'USD' } }));
    await expectZakatDue(page, '$15');
    await saveReport(page);
    await page.waitForFunction(() => localStorage.getItem('zakat-guest-history'));
    await openList(page);
    await page.getByText('$15', { exact: true }).click();
    await expect(page.getByText(/This report uses gold and silver prices from Dec 26, 2026/)).toBeVisible({ timeout: 20000 });
    await expectZakatDue(page, '$15');
});

test('opening a saved report after prices changed shows and keeps its amount', async ({ page }) => {
    await saveThenRaisePrices(page);
    const stored = await page.evaluate(() => localStorage.getItem('zakat-guest-history'));
    await page.getByText('$15', { exact: true }).click();
    await expect(page.getByText(/This report uses gold and silver prices from/)).toBeVisible({ timeout: 20000 });
    await expectZakatDue(page, '$15');
    await expect(page.getByText(/It was saved with/)).toHaveCount(0);
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => localStorage.getItem('zakat-guest-history'))).toBe(stored);

    await page.reload();
    await expect(page.getByText(/This report uses gold and silver prices from/)).toBeVisible({ timeout: 20000 });
    await expectZakatDue(page, '$15');
});

test('correcting an amount in a saved report keeps its prices', async ({ page }) => {
    await saveThenRaisePrices(page);
    await page.getByText('$15', { exact: true }).click();
    await expect(page.getByText(/This report uses/)).toBeVisible({ timeout: 20000 });
    await page.waitForTimeout(500);
    await page.goto('/?step=liquid-assets');
    await page.getByTestId('checking-accounts-input').fill('680');
    await page.getByTestId('checking-accounts-input').blur();
    await page.waitForTimeout(500);
    await page.goto('/?step=results');
    await expectZakatDue(page, '$17'); // Below the nisab at the new prices
    await page.waitForTimeout(1000);
    await openList(page);
    await expect(page.getByText('$17', { exact: true })).toBeVisible();
    await expect(page.getByText('$15', { exact: true })).toHaveCount(0);
});

test("a saved report changes to today's prices only when asked", async ({ page }) => {
    await saveThenRaisePrices(page);
    await page.getByText('$15', { exact: true }).click();
    await page.getByRole('button', { name: "Update to today's prices" }).click({ timeout: 20000 });
    await expectZakatDue(page, '$0');
    await expect(page.getByText(/This report uses/)).toHaveCount(0);
    await page.waitForTimeout(500);
    await openList(page);
    await expect(page.getByText('No Zakat Due')).toBeVisible();
    await expect(page.getByText('$15', { exact: true })).toHaveCount(0);
});

test('a report saved before prices were kept opens at the prices of the day it was saved', async ({ page }) => {
    await setPrices(page, { date: '2026-03-01', gold_price: 3000, silver_price: 30 }, dearSilver());
    await page.addInitScript(form_data => {
        if (sessionStorage.getItem('opened')) return;
        sessionStorage.setItem('opened', 'yes');
        localStorage.setItem('zakat-load-calculation', JSON.stringify({
            id: '11111111-1111-4111-8111-111111111111', name: 'My 2026 zakat', form_data, updated_at: '2026-03-02T20:00:00Z',
        }));
    }, { ...defaultFormData, ...answers });
    await page.goto('/');
    await expectZakatDue(page, '$15');
    await expect(page.getByText(/prices from Mar 1, 2026/)).toBeVisible({ timeout: 20000 });
});
