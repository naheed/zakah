/** Sharing a report with a spouse, from the owner's result page to the spouse's browser. Nothing here reaches the real backend. */

import type { Browser, Page } from '@playwright/test';
import { expect, isolate, test } from './fixtures';
import { checkA11y } from './utils/a11y-helper';
import { signIn, USER_ID } from './helpers/sign-in';
import { reportLink, saveReport } from './helpers/wizard-helpers';

const REPORT = reportLink({ checkingAccounts: 50000, madhab: 'bradford' }, '');
const SPOUSE = { id: '00000000-0000-4000-8000-000000000002', email: 'spouse@example.com' };

type Row = Record<string, unknown>;
interface Server { tables: Record<string, Row[]>; sent: string[] }

/** A server that two people use, with the access rules of the shares table. */
async function connect(page: Page, server: Server) {
    page.on('request', request => server.sent.push(`${request.url()} ${request.postData() ?? ''}`));
    await page.route('**/*.supabase.co/**', async (route) => {
        const request = route.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        if (request.method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
        const url = new URL(request.url());
        const table = url.pathname.match(/\/rest\/v1\/(\w+)$/)?.[1] ?? '';
        if (!['zakat_calculations', 'zakat_calculation_shares', 'user_profiles'].includes(table)) return route.fallback();
        const token = request.headers().authorization?.split('.')[1];
        const me = token ? JSON.parse(Buffer.from(token, 'base64').toString()).sub as string : '';
        const isMine = (row: Row) => table === 'user_profiles' ? row.id === me
            : [row.user_id, row.owner_id].includes(me) || (me === SPOUSE.id && row.shared_with_email === SPOUSE.email);
        const filters = [...url.searchParams].filter(([, value]) => value.startsWith('eq.'));
        const before = url.searchParams.get('encryption_version')?.replace('lt.', '');
        const rows = server.tables[table] ??= [];
        const found = rows.filter(row => isMine(row) && filters.every(([column, value]) => String(row[column]) === value.slice(3)) && (!before || Number(row.encryption_version) < Number(before)));
        const one = request.headers().accept?.includes('pgrst.object');
        const answer = (result: Row[]) => one && result.length !== 1
            ? route.fulfill({ status: 406, headers, json: { code: 'PGRST116', message: 'No rows', details: 'The result contains 0 rows' } })
            : route.fulfill({ status: 200, headers, json: one ? result[0] : result });
        const now = new Date().toISOString();
        if (request.method() === 'POST') {
            const sent: Row = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...request.postDataJSON() };
            const existing = rows.find(row => row.id === sent.id);
            if (existing) Object.assign(existing, request.postDataJSON(), { updated_at: now }); else rows.push(sent);
            return answer([existing ?? sent]);
        }
        if (request.method() === 'PATCH') found.forEach(row => Object.assign(row, request.postDataJSON()));
        if (request.method() === 'DELETE') server.tables[table] = rows.filter(row => !found.includes(row));
        return answer(found);
    });
}

async function openReport(page: Page, server: Server) {
    await connect(page, server);
    await page.goto('/about');
    await signIn(page);
    await page.goto(REPORT);
    await saveReport(page);
    await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,250', { timeout: 20000 });
}

async function share(page: Page, email: string) {
    await page.getByRole('button', { name: 'Share report' }).click();
    await page.getByLabel('Their Google email address').fill(email);
    await page.getByRole('button', { name: 'Share', exact: true }).click();
}

/** The link as the owner copies it */
async function copyLink(page: Page) {
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { document.body.dataset.copied = text; } } });
    });
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByText('Link copied', { exact: true })).toBeVisible();
    const link = new URL((await page.evaluate(() => document.body.dataset.copied))!);
    return link.pathname + link.hash;
}

async function openAsSpouse(browser: Browser, server: Server) {
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:4173' });
    await isolate(context);
    const page = await context.newPage();
    await connect(page, server);
    return page;
}

test('a spouse opens the report from the link, and sees changes to it', async ({ page, browser }) => {
    const server: Server = { tables: {}, sent: [] };
    await openReport(page, server);
    const events: string[] = [];
    page.on('console', message => { if (message.text().startsWith('[Analytics]')) events.push(message.text()); });
    await share(page, 'Spouse@example.com');
    const link = await copyLink(page);
    // That something was shared, and not with whom
    expect(events.map(event => event.trim())).toEqual(['[Analytics] Event: [Share] share_report']);
    await checkA11y(page, 'Share this report');
    const key = link.split('#')[1];
    expect(key.length).toBeGreaterThan(40);

    // Signed out first. The page waits for the sign-in, and comes back to the report after it.
    const spouse = await openAsSpouse(browser, server);
    await spouse.goto(link);
    await expect(spouse.getByRole('heading', { name: 'Sign in to read this report' })).toBeVisible();
    expect(spouse.url()).not.toContain('#');
    await spouse.getByRole('link', { name: 'Sign in' }).last().click();
    await signIn(spouse, SPOUSE.id, SPOUSE.email);
    await spouse.goto('/'); // Where Google returns to
    await expect(spouse).toHaveURL(/\/shared\//);
    await expect(spouse.getByText('Shared by test@example.com')).toBeVisible();
    await expect(spouse.getByTestId('zakat-due-amount')).toHaveText('$1,250');
    await expect(spouse.getByTestId('worked-out')).toContainText('$50,000');
    await checkA11y(spouse, 'A shared report');

    // Reading it saves nothing and leaves their own calculation alone
    expect(server.tables.zakat_calculations).toHaveLength(1);
    expect(server.tables.zakat_calculations[0].user_id).toBe(USER_ID);
    await spouse.goto('/calculations');
    await expect(spouse.getByText('No reports yet')).toBeVisible();
    await expect(spouse.getByText('From test@example.com')).toBeVisible();

    // The owner changes the amounts
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'Edit amounts' }).click();
    await page.getByRole('textbox', { name: /checking/i }).fill('60000');
    await page.goto('/?step=results');
    await expect(page.getByTestId('zakat-due-amount')).toHaveText('$1,500', { timeout: 20000 });
    await expect(async () => {
        await spouse.reload();
        await expect(spouse.getByText('$1,500')).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });

    // Neither the key nor an amount was sent anywhere
    expect(server.sent.filter(text => text.includes(key) || text.includes(key.replace(/-/g, '+').replace(/_/g, '/')))).toEqual([]);
    expect(JSON.stringify(server.tables)).not.toMatch(/50000|60000|bradford/);

    await spouse.getByRole('dialog').getByRole('button', { name: 'Close' }).click(); // A new account is asked where to keep its data
    await spouse.getByRole('button', { name: /^Remove/ }).click();
    await spouse.getByRole('button', { name: 'Remove report' }).click();
    await expect(spouse.getByText('Shared with you')).toHaveCount(0);
    expect(server.tables.zakat_calculation_shares).toEqual([]);
});

test('says what to do without the link, and after the owner stops sharing', async ({ page, browser }) => {
    const server: Server = { tables: {}, sent: [] };
    await openReport(page, server);
    await share(page, SPOUSE.email);
    const link = await copyLink(page);

    const spouse = await openAsSpouse(browser, server);
    await spouse.goto('/about');
    await signIn(spouse, SPOUSE.id, SPOUSE.email);
    await spouse.goto(link.split('#')[0]);
    await expect(spouse.getByRole('heading', { name: 'Open the link you were sent' })).toBeVisible();
    // Opening the link in the same tab changes only the part after the #
    await spouse.evaluate(hash => { location.hash = hash; }, link.split('#')[1]);
    await expect(spouse.getByTestId('zakat-due-amount')).toHaveText('$1,250');
    expect(spouse.url()).not.toContain('#');

    await page.getByRole('button', { name: `Stop sharing with ${SPOUSE.email}` }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Stop sharing' }).click();
    await expect(page.getByRole('button', { name: 'Copy link' })).toHaveCount(0);
    await spouse.reload();
    await expect(spouse.getByRole('heading', { name: "This report isn't shared with you" })).toBeVisible();
    await expect(spouse.getByText(`You are signed in as ${SPOUSE.email}`)).toBeVisible();
});

test('is told when a report could not be shared', async ({ page }) => {
    await openReport(page, { tables: {}, sent: [] });
    await share(page, 'test@example.com');
    await expect(page.getByRole('alert').filter({ hasText: 'This is your own email address.' })).toBeVisible();
    await page.route(/zakat_calculation_shares/, route => route.request().method() === 'POST'
        ? route.fulfill({ status: 403, headers: { 'access-control-allow-origin': '*' }, json: { message: 'denied' } }) : route.fallback());
    await page.getByLabel('Their Google email address').fill(SPOUSE.email);
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.getByText('The report could not be shared. Please try again.')).toBeVisible();
});
