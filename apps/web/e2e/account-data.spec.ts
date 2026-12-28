/** What leaves the browser: deleting data and accounts, and counting estimates. Nothing here reaches the real backend. */

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { signIn, USER_ID } from './helpers/sign-in';
import { reportLink } from './helpers/wizard-helpers';

/** Records each write to the server. Reads find one saved portfolio with one account and statement, until they are deleted.
 * The server keeps the rows in `saved` even then. */
async function recordWrites(page: Page, failing = '', saved: Record<string, unknown[]> = {}) {
    const writes: string[] = [];
    const bodies: Record<string, unknown> = {};
    const encrypted_payload = 'v1:x'; // Rows without it would be encrypted when the person signs in
    await page.route('**/*.supabase.co/**', async (route) => {
        const request = route.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
        const { pathname, search } = new URL(request.url());
        const table = pathname.match(/\/rest\/v1\/(\w+)$/)?.[1];
        const fn = pathname.match(/\/functions\/v1\/([\w-]+)$/)?.[1];
        if (fn === 'report-link') return route.fallback();
        if (fn) bodies[fn] = request.postDataJSON();
        const write = fn ?? `${request.method()} ${table}${decodeURIComponent(search)}`;
        if (fn || (table && request.method() !== 'GET')) writes.push(write);
        if (failing && write.startsWith(failing)) return route.fulfill({ status: 500, headers, json: { message: 'failed' } });
        const found = ({ portfolios: [{ id: 'portfolio-1' }], asset_accounts: [{ id: 'account-1', encrypted_payload }], asset_snapshots: [{ id: 'snapshot-1', encrypted_payload }], ...saved } as Record<string, unknown>)[table ?? ''];
        const deleted = writes.some(earlier => earlier.startsWith(`DELETE ${table}?`));
        return route.fulfill({ status: 200, headers, json: deleted ? saved[table ?? ''] ?? [] : found ?? [] });
    });
    return { bodies, writes, deletes: () => writes.filter(write => write.startsWith('DELETE')) };
}

/** Opens a settings row, reads its warning, and confirms it. */
async function confirm(page: Page, row: string, warning: string, button: string) {
    await page.goto('/settings');
    await page.getByRole('button', { name: row }).click();
    await expect(page.getByRole('alertdialog')).toContainText(warning);
    await page.getByRole('alertdialog').getByRole('button', { name: button }).click();
}

const DELETE_ALL = ['Delete all data', 'Your account stays active', 'Delete all data'] as const;

test.describe('a signed-in person', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/about');
        await signIn(page);
        await page.evaluate(() => localStorage.setItem('zakat-guest-history', '["v2:x"]'));
    });

    test('clears this device without touching their account', async ({ page }) => {
        const server = await recordWrites(page);
        await confirm(page, 'Clear this device', 'What is saved in your account stays', 'Clear this device');
        await expect(page.getByText('This device is cleared', { exact: true })).toBeVisible();
        expect(await page.evaluate(() => localStorage.getItem('zakat-guest-history'))).toBeNull();
        expect(server.deletes()).toEqual([]);
        // Without this key, the data in the account could no longer be read
        expect(server.writes.filter(write => write.includes('user_profiles'))).toEqual([]);
    });

    test('deletes all data, and only their own', async ({ page }) => {
        const server = await recordWrites(page);
        await confirm(page, ...DELETE_ALL);
        await expect(page.getByText('All your data is deleted')).toBeVisible();
        expect(server.deletes().map(write => write.replace(/^DELETE /, ''))).toEqual([
            `donations?user_id=eq.${USER_ID}`,
            `portfolios?user_id=eq.${USER_ID}`, // Also deletes the accounts in it
            `zakat_years?user_id=eq.${USER_ID}`,
            `hawl_settings?user_id=eq.${USER_ID}`,
            `zakat_calculation_shares?owner_id=eq.${USER_ID}`,
            `zakat_calculations?user_id=eq.${USER_ID}`,
        ]);
        expect(server.writes).not.toContain('delete-account');
        // They have no bank connection
        expect(server.writes).not.toContain('disconnect-banks');
    });

    test('is told when their data could not be deleted', async ({ page }) => {
        await recordWrites(page, 'DELETE zakat_calculations?');
        await confirm(page, ...DELETE_ALL);
        await expect(page.getByText('Could not delete all of your data')).toBeVisible();
        await expect(page.getByText('All your data is deleted')).toHaveCount(0);
    });

    test('has their bank connections ended by the server, which can read the tokens', async ({ page }) => {
        const server = await recordWrites(page, '', { plaid_items: [{ id: 'item-1' }] });
        await confirm(page, ...DELETE_ALL);
        await expect(page.getByText('All your data is deleted')).toBeVisible();
        expect(server.writes).toContain('disconnect-banks');
        expect(server.deletes().filter(write => write.includes('plaid'))).toEqual([]);
    });

    test('is told when a bank connection could not be ended', async ({ page }) => {
        await recordWrites(page, 'disconnect-banks', { plaid_items: [{ id: 'item-1' }] });
        await confirm(page, ...DELETE_ALL);
        await expect(page.getByText('Could not delete all of your data')).toBeVisible();
    });

    for (const table of ['zakat_years', 'portfolios']) test(`is told when the server kept rows of ${table} without an error`, async ({ page }) => {
        await recordWrites(page, '', { [table]: [{ id: 'kept', encrypted_payload: 'v1:x' }] });
        await confirm(page, ...DELETE_ALL);
        await expect(page.getByText('Could not delete all of your data')).toBeVisible();
    });

    test('deletes their account and is signed out', async ({ page }) => {
        const server = await recordWrites(page);
        await confirm(page, 'Delete account', 'We keep anonymous totals', 'Delete account');
        await expect(page).toHaveURL(/\/account-deleted$/);
        expect(server.writes).toContain('delete-account');
        expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.includes('auth-token')))).toEqual([]);
    });

    test('stays signed in when the account could not be deleted', async ({ page }) => {
        await recordWrites(page, 'delete-account');
        await confirm(page, 'Delete account', 'We keep anonymous totals', 'Delete account');
        await expect(page.getByText('Your account could not be deleted')).toBeVisible();
        await expect(page).toHaveURL(/\/settings$/);
    });
});

test('a guest is offered only what applies to them', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('button', { name: 'Clear this device' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Delete all data|Delete account/ })).toHaveCount(0);
});

test.describe('counting an estimate', () => {
    const report = { checkingAccounts: 50432.1, madhab: 'bradford' };
    const open = async (page: Page, address: string) => {
        const server = await recordWrites(page);
        await page.goto(address);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,261', { timeout: 20000 });
        return server;
    };

    test('sends rounded totals and the method once, without the exact amounts', async ({ page }) => {
        const server = await open(page, reportLink(report, ''));
        await expect.poll(() => server.writes).toContain('track-zakat-calculation');
        expect(server.bodies['track-zakat-calculation']).toEqual({ sessionHash: expect.stringMatching(/^[0-9a-f]{64}$/), totalAssets: 50000, zakatDue: 1300, methodology: 'bradford', country: 'us', isAboveNisab: true });
        await page.waitForTimeout(500);
        expect(server.writes.filter(write => write === 'track-zakat-calculation')).toHaveLength(1);
    });

    test('does not count a report again that was already counted in ChatGPT', async ({ page }) => {
        const server = await open(page, reportLink(report));
        await page.waitForTimeout(1000);
        expect(server.writes).not.toContain('track-zakat-calculation');
    });
});
