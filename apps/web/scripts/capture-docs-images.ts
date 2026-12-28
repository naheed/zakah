/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/**
 * Makes the pictures of the website in docs/images, and the sample report that the home page links to.
 *
 *   npm run build && npm run preview -- --port 4173      (from the repository's root)
 *   npm --workspace=apps/web run capture:docs             (in another terminal)
 *
 * Every picture shows the Ahmed family of the Methodology page, at today's metal prices. Set CHROMIUM_PATH to use
 * another build of Chromium. Nothing is sent to the real database: the answers are made up here, except the prices.
 */
import { fileURLToPath } from 'node:url';
import { type Browser, type Locator, type Page, chromium } from '@playwright/test';
import { AHMED_PROFILE } from '../src/lib/caseStudyData';
import { LINK_KEY, expectZakatDue, reportLink, saveReport, startWizard, tick } from '../e2e/helpers/wizard-helpers';

const [site = 'http://127.0.0.1:4173'] = process.argv.slice(2);
const root = fileURLToPath(new URL('../../../', import.meta.url));
const image = (name: string) => ({ path: `${root}docs/images/${name}.png` });

interface Prices { goldPerOunce: number; silverPerOunce: number; asOf: string; updatedAt: string }

/** The prices that the live tools use today. The nisab is visible in the report, so old prices would be wrong. */
async function getPrices(): Promise<Prices> {
    const response = await fetch('https://mcp.zakatflow.org/mcp', {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_market_prices', arguments: {} } }),
    });
    const prices: Prices = (await response.json()).result.structuredContent;
    if (!(Date.now() - Date.parse(prices.asOf) < 3 * 86_400_000)) throw new Error(`The metal prices are from ${prices.asOf}. Update them first.`);
    return prices;
}

async function openPage(browser: Browser, prices: Prices, size: { width: number; height: number }): Promise<Page> {
    const context = await browser.newContext({ baseURL: site, viewport: size, deviceScaleFactor: 2, reducedMotion: 'reduce', acceptDownloads: true });
    await context.route(/googletagmanager\.com|google-analytics\.com|cdn\.plaid\.com/, (route) => route.abort());
    await context.route('**/*.supabase.co/**', (route) => {
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
        const { pathname } = new URL(route.request().url());
        let json: unknown = [];
        if (pathname.endsWith('/nisab_values')) json = [{ date: prices.asOf, currency: 'USD', updated_at: prices.updatedAt, gold_price: prices.goldPerOunce, silver_price: prices.silverPerOunce, meta: {} }];
        if (pathname.endsWith('/report-link')) json = { status: 'open', key: LINK_KEY.toString('base64'), lastDay: '2099-01-01' };
        return route.fulfill({ status: 200, headers, json });
    });
    return context.newPage();
}

const PHONE = { width: 390, height: 780 };
const COMPUTER = { width: 1100, height: 760 };
const REPORT = reportLink({ ...AHMED_PROFILE, madhab: 'bradford' });

/** One part of a page, with some space around it. A row of a list has its own space above and below. */
async function capture(part: Locator, name: string, space = 24) {
    await part.page().mouse.move(0, 0);
    await part.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await part.boundingBox())!;
    const scrolled = await part.page().evaluate(() => window.scrollY);
    await part.page().screenshot({ ...image(name), fullPage: true, clip: { x: x - 24, y: y + scrolled - space, width: width + 48, height: height + 2 * space } });
}

/** The report as someone sees it who entered the amounts: once it is saved, it no longer says that it came from a link. */
async function openReport(page: Page) {
    await page.goto(REPORT);
    await expectZakatDue(page, '$3,225');
    await saveReport(page);
    await page.mouse.move(0, 0); // so that no button looks pointed at
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500); // the message that it was saved moves the page
}

const prices = await getPrices();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
    const phone = await openPage(browser, prices, PHONE);
    await startWizard(phone);
    for (const name of ['Gold and silver', 'Investments', 'Retirement accounts']) await tick(phone, name);
    await phone.screenshot(image('web-choose'));
    await phone.goto('/?step=investments');
    await phone.getByRole('textbox', { name: 'Shares and funds you keep long term' }).fill('150000');
    await phone.evaluate(() => (document.activeElement as HTMLElement).blur());
    await phone.screenshot(image('web-amounts'));
    await openReport(phone);
    await phone.screenshot(image('web-report-phone'));

    const computer = await openPage(browser, prices, COMPUTER);
    await openReport(computer);
    await computer.screenshot(image('web-report'));
    await capture(computer.getByTestId('worked-out'), 'web-worked-out', 6);
    await capture(computer.locator('section').filter({ has: computer.getByRole('heading', { name: 'The same as a chart' }) }).last(), 'web-flow-chart');
    const downloading = computer.waitForEvent('download');
    await computer.getByRole('button', { name: 'Download report' }).click();
    await (await downloading).saveAs(`${root}apps/web/public/samples/sample-zakat-report.pdf`);

    await computer.goto('/methodology');
    await capture(computer.getByRole('table', { name: 'Their Zakat by each method' }), 'web-methodology-comparison');
    await computer.goto('/methodology?methodology=hanafi');
    await computer.getByRole('button', { name: 'Why? What you owe, Hanafi' }).click();
    await capture(computer.locator('#explorer dl > div').filter({ hasText: /^What you owe/ }), 'web-why', 0);
} finally {
    await browser.close();
}
