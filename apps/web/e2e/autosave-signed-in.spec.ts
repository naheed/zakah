/**
 * Auto-save on the report page for signed-in users.
 *
 * Every Supabase request is answered here, so this never reaches the real backend.
 */

import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const USER_ID = '00000000-0000-4000-8000-000000000001';
const REPORT = `/?data=${Buffer.from(JSON.stringify({ checkingAccounts: 50000, madhab: 'bradford' })).toString('base64')}`;

interface SavedRow { id: string; user_id: string; [column: string]: unknown }

/** Answers like Supabase, keeping saved calculations in memory. */
async function mockSupabase(page: Page) {
    const rows: SavedRow[] = [];
    const saves: string[] = [];
    await page.route('**/*.supabase.co/**', async (route) => {
        const request = route.request();
        const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const reply = (body: unknown, status = 200) => route.fulfill({ status, headers: cors, json: body });
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: cors });

        const url = new URL(request.url());
        if (!url.pathname.endsWith('/rest/v1/zakat_calculations')) return reply([]);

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

async function signIn(page: Page) {
    await page.evaluate((userId) => {
        const encode = (value: unknown) => btoa(JSON.stringify(value)).replace(/=+$/, '');
        const expires = Math.floor(Date.now() / 1000) + 3600;
        const user = { id: userId, aud: 'authenticated', email: 'test@example.com', app_metadata: {}, user_metadata: {} };
        localStorage.setItem('sb-pcwdpsoheoiiavkeyeyx-auth-token', JSON.stringify({
            access_token: `${encode({ alg: 'HS256' })}.${encode({ sub: userId, exp: expires })}.x`,
            refresh_token: 'test',
            token_type: 'bearer',
            expires_in: 3600,
            expires_at: expires,
            user,
        }));
    }, USER_ID);
}

test.describe('Auto-save for signed-in users', () => {
    test('saves a report opened from a link to the account', async ({ page }) => {
        const { rows, saves } = await mockSupabase(page);
        await page.goto('/about');
        await signIn(page);

        await page.goto(REPORT);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });

        await expect.poll(() => saves.length, { timeout: 10000 }).toBeGreaterThan(0);
        await expect(page.getByText('Encryption not ready', { exact: true })).toHaveCount(0);
        expect(rows).toHaveLength(1);
        expect(rows[0].user_id).toBe(USER_ID);
    });

    test('saves a report made as a guest once the person signs in', async ({ page }) => {
        const { rows, saves } = await mockSupabase(page);
        await page.goto(REPORT);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
        await page.waitForFunction(() => localStorage.getItem('zakat-guest-history'));
        await page.waitForTimeout(500); // the session, with the saved report's id, is written just after
        expect(rows).toHaveLength(0);

        await signIn(page);
        await page.reload();
        await expect.poll(() => saves.length, { timeout: 20000 }).toBeGreaterThan(0);
        await expect(page.getByText('Could not save calculation.', { exact: true })).toHaveCount(0);
        expect(rows).toHaveLength(1);

        // Opening it again updates the same calculation
        const before = saves.length;
        await page.reload();
        await expect.poll(() => saves.length, { timeout: 20000 }).toBeGreaterThan(before);
        expect(rows).toHaveLength(1);
    });
});
