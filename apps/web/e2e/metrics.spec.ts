import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { signIn } from './helpers/sign-in';
import { checkA11y } from './utils/a11y-helper';

const DAY_MS = 24 * 60 * 60 * 1000;
const day = (daysAgo: number) => new Date(Date.now() - daysAgo * DAY_MS).toISOString().slice(0, 10);
const month = `${day(0).slice(0, 7)}-01`;
const used = { event_date: day(1), surface: 'claude', metric_name: 'tool_call', dim_1: 'calculate_zakat', dim_2: 'ok', count: 1, error_count: 0, average_ms: 120 };
const METRICS = {
    v_health: [{ problem: 'old_prices', is_now: true }, { problem: 'chat_errors', is_now: false }],
    v_daily_calculations_by_surface: Array.from({ length: 28 }, (_, n) => ({ event_date: day(n), surface: n % 3 ? 'web' : 'chatgpt', estimates: 10 + ((n * 7) % 23) })),
    v_monthly_north_star: [{ month, surface: 'web', estimates: 1200, zakat_due_usd: 1_500_000 }, { month, surface: 'claude', estimates: 3, zakat_due_usd: null }],
    v_monthly_estimate_choices: [
        { month, surface: 'web', choice: 'method', value: 'bradford', estimates_at_least: 80 }, { month, surface: 'web', choice: 'method', value: 'hanafi', estimates_at_least: 25 },
        { month, surface: 'web', choice: 'country', value: 'gb', estimates_at_least: 15 }, { month, surface: 'web', choice: 'nisab', value: 'reached', estimates_at_least: 70 },
    ],
    v_daily_usage: [
        { ...used, count: 90 }, { ...used, surface: 'chatgpt', dim_2: 'error', count: 10, error_count: 10, average_ms: 300 }, { ...used, dim_1: 'start_session', count: 20 },
        { ...used, metric_name: 'tool_signal', dim_1: 'report_link', dim_2: 'calculate_zakat', count: 40 }, { ...used, metric_name: 'rate_limited', dim_1: '', dim_2: '', count: 6 },
        { ...used, surface: 'web', metric_name: 'report_link', dim_1: 'open', dim_2: 'open', count: 25 },
        { ...used, surface: 'web', metric_name: 'document_read', dim_1: 'checking', count: 30, average_ms: 4200 },
        { ...used, surface: 'web', metric_name: 'bank_link', dim_1: 'linked', dim_2: '', count: 4, average_ms: null },
    ],
    v_storage_and_encryption_modes: [{ storage_mode: 'managed', accounts_at_least: 60 }, { storage_mode: 'sovereign', accounts_at_least: 5 }],
    v_monthly_feature_adoption: [{ month, feature: 'reports_saved', records_at_least: 40, accounts_at_least: 35 }],
    v_annual_hawl_retention: [{ year: 2026, accounts_at_least: 60, returning_at_least: 0 }],
    v_monthly_invites: [{ month, people_at_least: 5 }],
};

const open = async (page: Page, address: string, answer: { status?: number; json: unknown }) => {
    await page.route('**/functions/v1/metrics', route => route.request().method() === 'OPTIONS' ? route.fallback()
        : route.fulfill({ headers: { 'access-control-allow-origin': '*' }, ...answer }));
    await page.goto('/terms');
    await signIn(page);
    await page.goto(address);
};

test('metrics ask a guest to sign in, and come back after it', async ({ page }) => {
    await page.goto('/metrics');
    await page.getByRole('main').getByRole('link', { name: 'Sign in' }).click();
    await signIn(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/metrics$/);
});

test('metrics stay closed to an account that is not on the list', async ({ page }) => {
    await open(page, '/metrics', { status: 403, json: { error: 'Forbidden' } });
    await expect(page.getByText('test@example.com is not on the list')).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(0);
});

test('metrics say when they could not be loaded', async ({ page }) => {
    await open(page, '/metrics', { status: 500, json: { error: 'Internal server error' } });
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
    test(`metrics show the totals, and each view has its own address (${theme})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await open(page, '/metrics', { json: METRICS });
        await expect(page.getByText('Gold and silver prices are more than a day old')).toBeVisible();
        await expect(page.getByText('chat tool calls fail')).toHaveCount(0);
        await expect(page.getByRole('row', { name: '1,203 $1,500,000+' })).toBeVisible();
        await checkA11y(page);

        await page.getByRole('tab', { name: 'Website' }).click();
        await expect(page.getByRole('row', { name: 'Checking 30 0.0% 4.2 s' })).toBeVisible();
        await checkA11y(page);

        await page.getByRole('tab', { name: 'Chat' }).click();
        await expect(page.getByRole('row', { name: 'ChatGPT 10 100.0% 0.3 s' })).toBeVisible();
        await expect(page.getByText('6 more were refused')).toBeVisible();
        await checkA11y(page);

        await page.getByRole('tab', { name: 'Methods' }).click();
        await expect(page).toHaveURL(/view=methods/);
        await page.reload();
        await expect(page.getByText('United Kingdom')).toBeVisible();
        await expect(page.getByText('80+')).toBeVisible();
        await checkA11y(page);
    });
}

test('metrics without any count say so on every view', async ({ page }) => {
    await open(page, '/metrics', { json: Object.fromEntries(Object.keys(METRICS).map(name => [name, []])) });
    for (const view of ['Overview', 'Website', 'Chat', 'Methods']) {
        await page.getByRole('tab', { name: view }).click();
        await expect(page.getByText('Nothing counted yet').first()).toBeVisible();
    }
});
