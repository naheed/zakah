import { test as base, expect, type BrowserContext } from '@playwright/test';
import { LINK_KEY } from './helpers/wizard-helpers';

export { expect };

/** Metal prices every browser test runs with: a gold nisab of about $8,198 and a silver nisab of about $574. */
export const PRICES = { gold_price: 3000, silver_price: 30 };
/** The same day in pounds: a gold nisab of about £6,750 and a silver nisab of about £472, by NZF's weights. */
export const GBP_PRICES = { gold_price: 2400, silver_price: 24 };

/**
 * Test pages never reach the real backend or analytics. Without this, the results depend on the
 * day's metal prices, and every run is recorded in production usage statistics.
 */
export async function isolate(context: BrowserContext) {
    await context.route(/googletagmanager\.com|google-analytics\.com|cdn\.plaid\.com/, route => route.abort());
    await context.route('**/*.supabase.co/**', route => {
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const { pathname } = new URL(route.request().url());
        const now = new Date().toISOString();
        const period = { calculations: 120, totalAssets: 9_000_000, totalZakat: 200_000, uniqueSessions: 80 };
        let json: unknown = [];
        if (pathname.endsWith('/nisab_values')) json = [{ date: now.split('T')[0], currency: 'USD', updated_at: now, ...PRICES, meta: { gbp: GBP_PRICES } }];
        if (pathname.endsWith('/get-usage-metrics')) json = { allTime: period, currentMonth: period, currentYear: period, lastUpdated: now };
        if (pathname.endsWith('/report-link')) json = { status: 'open', key: LINK_KEY.toString('base64'), lastDay: '2027-03-26' };
        return route.fulfill({ status: 200, headers, json });
    });
}

export const test = base.extend({
    context: async ({ context }, provide) => {
        await isolate(context);
        await provide(context);
    },
});
