/** Saved assets and donations, from the page to the stored row and back. The server here is a small stand-in for the database's API. */

import type { Browser, BrowserContextOptions, Page } from '@playwright/test';
import { expect, isolate, test } from './fixtures';
import { signIn, USER_ID } from './helpers/sign-in';
import { expectZakatDue, reportLink, saveReport } from './helpers/wizard-helpers';
import { checkA11y } from './utils/a11y-helper';

type Row = Record<string, unknown>;
type Tables = Record<string, Row[]>;

/** Keeps rows, and understands the filters that the website sends. An unknown filter fails the test. */
async function serve(page: Page, tables: Tables, state = { down: false }) {
    await page.route('**/*.supabase.co/**', async (route) => {
        const request = route.request();
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const url = new URL(request.url());
        const table = url.pathname.match(/\/rest\/v1\/(\w+)$/)?.[1];
        if (url.pathname.endsWith('/report-link')) return route.fallback();
        if (request.method() === 'OPTIONS' || !table) return route.fulfill({ status: 200, headers, json: [] });
        if (state.down) return route.fulfill({ status: 500, headers, json: { message: 'down' } });

        const rows = (tables[table] ??= []);
        const fits = (row: Row) => [...url.searchParams].every(([name, filter]) => {
            if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(name)) return true;
            const value = row[name] ?? null;
            if (name === 'or' && filter === '(encrypted_payload.is.null,encrypted_payload.not.like."v1:%")') return !String(row.encrypted_payload ?? '').startsWith('v1:');
            if (filter === 'is.null') return value === null;
            if (filter.startsWith('eq.')) return String(value) === filter.slice(3);
            if (filter.startsWith('lt.')) return Number(value) < Number(filter.slice(3));
            if (filter.startsWith('gt.')) return String(value) > filter.slice(3);
            if (filter.startsWith('in.(')) return filter.slice(4, -1).split(',').includes(String(value));
            throw new Error(`Unknown filter ${name}=${filter}`);
        });
        let found = rows.filter(fits);
        if (request.method() === 'POST') {
            const prefer = request.headers()['prefer'] ?? '';
            const conflict = url.searchParams.get('on_conflict') ?? 'id';
            found = [request.postDataJSON()].flat().map((sent: Row) => {
                const existing = prefer.includes('resolution=') ? rows.find(row => row[conflict] === sent[conflict]) : undefined;
                if (existing) return prefer.includes('ignore-duplicates') ? existing : Object.assign(existing, sent);
                const now = new Date().toISOString();
                const row = { id: crypto.randomUUID(), created_at: now, updated_at: now, ...sent };
                rows.push(row);
                return row;
            });
        }
        if (request.method() === 'PATCH') found.forEach(row => Object.assign(row, request.postDataJSON()));
        if (request.method() === 'DELETE') tables[table] = rows.filter(row => !found.includes(row));
        const single = request.headers()['accept']?.includes('pgrst.object');
        if (single && found.length !== 1) return route.fulfill({ status: 406, headers, json: { code: 'PGRST116', message: 'no single row' } });
        return route.fulfill({ status: 200, headers, json: single ? found[0] : found });
    });
    return state;
}

/** A browser that has never been here. */
async function newDevice(browser: Browser, options: BrowserContextOptions, tables: Tables) {
    const context = await browser.newContext(options);
    await isolate(context);
    const page = await context.newPage();
    const server = await serve(page, tables);
    await page.goto('/about');
    await signIn(page);
    return { page, server, close: () => context.close() };
}

async function addAccount(page: Page) {
    await page.goto('/assets/add');
    await page.getByRole('radio', { name: 'In my account' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /continue/i }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await checkA11y(page, 'Add an account');
    await page.getByRole('link', { name: 'Type it in' }).click();
    await page.getByLabel('Bank or company').fill('Marigold Bank');
    await page.getByLabel('Name (optional)').fill('Rainy day');
    await page.getByLabel('Balance').fill('8123.45');
    await page.getByRole('button', { name: /save/i }).click();
    await expect(page).toHaveURL(/\/assets$/);
}
const SECRET = /Marigold|Rainy|:8123\b|CHECKING/;

test('an account is stored unreadable, and opens on a second device', async ({ browser, contextOptions, baseURL }) => {
    const tables: Tables = {};
    const options = { ...contextOptions, baseURL };
    const first = await newDevice(browser, options, tables);
    await addAccount(first.page);
    await expect(first.page.getByText('Marigold Bank').first()).toBeVisible();
    expect(tables.asset_line_items).toHaveLength(1);
    expect(JSON.stringify(tables)).not.toMatch(SECRET);
    const [{ managed_key: key }] = tables.user_profiles;
    await first.close();

    const second = await newDevice(browser, options, tables);
    await second.page.goto('/assets');
    await expect(second.page.getByText('Marigold Bank').first()).toBeVisible();
    await expect(second.page.getByText('$8,123').first()).toBeVisible();
    await expect(second.page.getByRole('dialog')).toHaveCount(0);

    // A lost connection must not look like a new account
    second.server.down = true;
    await second.page.reload();
    await expect(second.page.getByRole('alert').filter({ hasText: "can't be opened right now" })).toBeVisible();
    await expect(second.page.getByRole('dialog')).toHaveCount(0);
    expect(tables.user_profiles).toEqual([expect.objectContaining({ managed_key: key })]);
    await second.close();
});

test('a report is stored unreadable, and opens on a phone', async ({ browser, contextOptions, baseURL }) => {
    const tables: Tables = {};
    const first = await newDevice(browser, { ...contextOptions, baseURL }, tables);
    await first.page.goto(reportLink({ checkingAccounts: 50432, madhab: 'bradford' }, ''));
    await saveReport(first.page);
    await expect.poll(() => tables.zakat_calculations?.length).toBe(1);
    expect(JSON.stringify(tables)).not.toMatch(/50432|1260|1,26|bradford/);
    await first.close();

    const phone = await newDevice(browser, { ...contextOptions, baseURL, viewport: { width: 360, height: 740 } }, tables);
    await phone.page.goto('/calculations');
    // Saving a report did not decide where their accounts are kept
    await phone.page.getByRole('radio', { name: 'In my account' }).click();
    await phone.page.getByRole('dialog').getByRole('button', { name: /continue/i }).click();
    await phone.page.getByRole('button', { name: /^Calculation/ }).click();
    await expectZakatDue(phone.page, '$1,261');
    await phone.page.waitForTimeout(1000);
    expect(tables.zakat_calculations).toHaveLength(1);
    await phone.close();
});

test('a report that only another browser can open is counted, and can be deleted', async ({ browser, contextOptions, baseURL }) => {
    // Encrypted with a key that only one browser had
    const earlier = Buffer.from('not for this browser, and long enough to look like a report').toString('base64');
    const tables: Tables = { zakat_calculations: [{ id: 'old', user_id: USER_ID, name: '🔒', encryption_version: 3, form_data: earlier, created_at: '2026-01-01', updated_at: '2026-01-01' }] };
    const { page, close } = await newDevice(browser, { ...contextOptions, baseURL }, tables);
    await page.goto('/calculations');
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByText('1 report opens only in the browser you saved it with.')).toBeVisible();
    await expect(page.getByText('No reports yet')).toHaveCount(0);
    await checkA11y(page, 'Reports saved in another browser');
    await page.getByRole('button', { name: "I can't use that browser any more" }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('No reports yet')).toBeVisible();
    expect(tables.zakat_calculations).toEqual([]);
    await close();
});

test('a recovery phrase takes effect when it is confirmed, and then opens a new device', async ({ browser, contextOptions, baseURL }) => {
    const tables: Tables = {};
    const options = { ...contextOptions, baseURL };
    const first = await newDevice(browser, options, tables);
    await addAccount(first.page);
    const [{ managed_key: key }] = structuredClone(tables.user_profiles);

    const generate = async () => {
        await first.page.goto('/settings');
        await first.page.getByRole('button', { name: 'Hold the key myself' }).click();
        await first.page.getByRole('button', { name: 'Show my recovery phrase' }).click();
        return (await first.page.getByRole('dialog').locator('.select-all').innerText()).trim();
    };
    await generate();
    await first.page.keyboard.press('Escape');
    expect(tables.user_profiles).toEqual([expect.objectContaining({ managed_key: key })]);

    const phrase = await generate();
    await first.page.getByRole('button', { name: 'I saved the phrase' }).click();
    await expect(first.page.getByText('Only you hold the key', { exact: true })).toBeVisible();
    expect(tables.user_profiles).toEqual([expect.objectContaining({ managed_key: null, persistence_mode: 'sovereign' })]);
    expect(JSON.stringify(tables)).not.toContain(key as string);
    await first.close();

    const second = await newDevice(browser, options, tables);
    await second.page.goto('/assets');
    await second.page.getByRole('textbox', { name: 'Recovery phrase' }).fill(phrase);
    await expect(second.page.getByText('Marigold Bank')).toHaveCount(0);
    await second.page.getByRole('dialog').getByRole('button', { name: 'Open my data' }).click();
    await expect(second.page.getByText('Marigold Bank').first()).toBeVisible();
    await second.close();
});

test('rows from before encryption are encrypted after sign-in, and still shown', async ({ browser, contextOptions, baseURL }) => {
    const tables: Tables = {
        zakat_years: [{ id: 'year', user_id: USER_ID, hawl_start: '2026-01-01', hawl_end: '2027-01-01', calculated_amount: 1000, is_current: true, created_at: '2026-01-01' }],
        donations: [{ id: 'gift', user_id: USER_ID, zakat_year_id: 'year', amount: 250, recipient_name: 'Orchard Relief', recipient_category: 'AL_FUQARAA', donation_date: '2026-02-01', notes: null, receipt_url: null, created_at: '2026-02-01' }],
    };
    const { page, close } = await newDevice(browser, { ...contextOptions, baseURL }, tables);
    await page.goto('/about');
    await expect.poll(() => JSON.stringify(tables)).not.toMatch(/Orchard|:250\b|2026-01-01","hawl_end|"calculated_amount":1000/);
    await page.goto('/donations');
    await expect(page.getByText('Orchard Relief').first()).toBeVisible();
    await expect(page.getByText('$250').first()).toBeVisible();
    await close();
});

test('a guest who signs in is asked where to keep their data before anything is sent', async ({ browser, contextOptions, baseURL }) => {
    const context = await browser.newContext({ ...contextOptions, baseURL });
    const page = await context.newPage();
    const tables: Tables = {};
    await serve(page, tables);
    await page.goto('/donations');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await signIn(page);
    await page.goto('/donations');
    await expect(page.getByRole('radio', { name: 'In my account' })).toBeVisible();
    await checkA11y(page, 'Where to keep your data');
    expect(Object.values(tables).flat()).toEqual([]);

    await addAccount(page);
    await expect(page.getByText('Marigold Bank').first()).toBeVisible();
    expect(JSON.stringify(tables)).not.toMatch(SECRET);
    await context.close();
});
