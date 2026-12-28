/**
 * Saving on the report page for signed-in users.
 *
 * Every Supabase request is answered here, so this never reaches the real backend.
 */

import type { Page } from '@playwright/test';
import { test, expect, PRICES } from './fixtures';
import { signIn, USER_ID } from './helpers/sign-in';
import { reportLink, saveReport } from './helpers/wizard-helpers';

const REPORT = reportLink({ checkingAccounts: 50000, madhab: 'bradford' }, '');

interface SavedRow { id: string; user_id: string; [column: string]: unknown }

/** Answers like Supabase, keeping saved calculations in memory. */
async function mockSupabase(page: Page) {
    const rows: SavedRow[] = [];
    const saves: string[] = [];
    let profile: Record<string, unknown> | undefined;
    await page.route('**/*.supabase.co/**', async (route) => {
        const request = route.request();
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const reply = (body: unknown, status = 200) => route.fulfill({ status, headers: cors, json: body });
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });

        const url = new URL(request.url());
        if (url.pathname.endsWith('/report-link')) return route.fallback();
        if (url.pathname.endsWith('/rest/v1/user_profiles')) {
            if (request.method() === 'POST') profile ??= request.postDataJSON();
            return reply(profile ? [profile] : []);
        }
        if (!url.pathname.endsWith('/rest/v1/zakat_calculations')) return reply([]);
        // Only reports with an older kind of encryption. There are none.
        if (url.searchParams.has('encryption_version')) return reply([]);

        const now = new Date().toISOString();
        const id = url.searchParams.get('id')?.replace('eq.', '');
        if (request.method() === 'GET') return reply(rows);
        saves.push(request.method());
        if (request.method() === 'POST') {
            const row = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...request.postDataJSON() };
            const existing = rows.findIndex((r) => r.id === row.id);
            if (existing >= 0) rows[existing] = { ...rows[existing], ...row };
            else rows.push(row);
            return reply(row, 201);
        }
        const row = rows.find((r) => r.id === id);
        if (!row) return reply({ code: 'PGRST116', message: 'No rows' }, 406);
        Object.assign(row, request.postDataJSON());
        return reply(row);
    });
    return { rows, saves };
}

test.describe('Saving for signed-in users', () => {
    test('saves a report opened from a link to the account only when asked', async ({ page }) => {
        const { rows, saves } = await mockSupabase(page);
        await page.goto('/about');
        await signIn(page);

        await page.goto(REPORT);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
        await expect(page.getByText("This report came from a link, so it isn't in your Reports yet.")).toBeVisible();
        await expect(page.getByRole('button', { name: 'Save report' })).toBeEnabled();
        await page.reload(); // It is still not saved after a reload
        await expect(page.getByRole('button', { name: 'Save report' })).toBeEnabled({ timeout: 20000 });
        await page.waitForTimeout(3000);
        expect(saves).toEqual([]);

        await saveReport(page);
        await expect.poll(() => saves.length, { timeout: 10000 }).toBeGreaterThan(0);
        await expect(page.getByText('Encryption not ready', { exact: true })).toHaveCount(0);
        expect(rows).toHaveLength(1);
        expect(rows[0].user_id).toBe(USER_ID);
    });

    test('saves a report made as a guest once the person signs in', async ({ page }) => {
        const { rows, saves } = await mockSupabase(page);
        await page.goto(REPORT);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
        expect(await page.evaluate(() => localStorage.getItem('zakat-guest-history'))).toBeNull();
        await saveReport(page);
        await page.waitForFunction(() => localStorage.getItem('zakat-guest-history'));
        await page.waitForTimeout(500); // the session, with the saved report's id, is written just after
        expect(rows).toHaveLength(0);

        await signIn(page);
        await page.reload();
        await expect.poll(() => saves.length, { timeout: 20000 }).toBeGreaterThan(0);
        await expect(page.getByText('Could not save calculation.', { exact: true })).toHaveCount(0);
        expect(rows).toHaveLength(1);

        // Opening it again, unchanged, saves nothing
        const before = structuredClone(rows);
        const savesBefore = saves.length;
        await page.reload();
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
        await page.waitForTimeout(3000);
        expect(saves).toHaveLength(savesBefore);
        expect(rows).toEqual(before);
    });

    test('keeps a report in the browser for a person who chose "On this device only"', async ({ page }) => {
        const { saves } = await mockSupabase(page);
        await page.goto('/about');
        await signIn(page);
        await page.goto('/donations');
        await page.getByRole('radio', { name: 'On this device only' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
        await expect(page.getByRole('dialog')).toHaveCount(0);

        await page.goto(REPORT);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
        await saveReport(page);
        await page.waitForFunction(() => localStorage.getItem('zakat-guest-history')?.includes('vault:'));
        await page.goto('/calculations');
        await expect(page.getByText('$1,250')).toBeVisible();
        expect(saves).toEqual([]);
    });

    test("keeps a report's own prices when updating them can't be saved", async ({ page }) => {
        const { rows, saves } = await mockSupabase(page);
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const now = new Date().toISOString();
        let { silver_price } = PRICES;
        await page.route(/nisab_values/, route => route.fulfill({
            status: 200, headers, json: [{ date: now.slice(0, 10), currency: 'USD', updated_at: now, ...PRICES, silver_price }],
        }));
        await page.goto('/about');
        await signIn(page);
        await page.goto(REPORT);
        await saveReport(page);
        await expect.poll(() => saves.length, { timeout: 20000 }).toBeGreaterThan(0);
        await page.waitForTimeout(500); // the session, with the report's prices, is written just after
        const before = structuredClone(rows);

        silver_price = 40;
        let isOffline = true;
        await page.route(/rest\/v1\/zakat_calculations/, route => isOffline && route.request().method() === 'POST'
            ? route.fulfill({ status: 500, headers, json: { message: 'failed' } })
            : route.fallback());
        await page.reload();
        const update = page.getByRole('button', { name: "Update to today's prices" });
        await update.click({ timeout: 20000 });
        await expect(page.getByText('Could not save calculation.', { exact: true })).toBeVisible();
        await expect(update).toBeVisible();
        await expect(page.getByTestId('prices')).toContainText('silver $30.00');
        expect(rows).toEqual(before);

        isOffline = false;
        await update.click();
        await expect(page.getByTestId('prices')).toContainText('silver $40.00');
        await expect(update).toHaveCount(0);
        expect(rows).not.toEqual(before);
    });
});

test('a new account can start a calculation from its home page', async ({ page }) => {
    await mockSupabase(page);
    await page.goto('/about');
    await signIn(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Start Calculating' }).click();
    await expect(page).toHaveURL(/step=setup/);
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeVisible();
});

test('an account with a saved report opens it from home, without a second start button', async ({ page }) => {
    const { rows } = await mockSupabase(page);
    await page.goto('/about');
    await signIn(page);
    await page.goto(REPORT);
    await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
    await saveReport(page);
    await expect.poll(() => rows.length).toBe(1);
    // The report was saved to the account. A new visit has nothing open in the browser.
    await page.addInitScript(() => localStorage.removeItem('zakat-calculator-data'));
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'New calculation' })).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('button', { name: 'Start Calculating' })).toHaveCount(0);
});
