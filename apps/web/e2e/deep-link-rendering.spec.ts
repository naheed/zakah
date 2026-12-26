/** Links into the calculator: reports from ChatGPT and Claude, and links to a methodology or a step. */

import { createCipheriv, randomBytes } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectStep, expectZakatDue, privateReportLink, reportLink } from './helpers/wizard-helpers';

const AHMED = {
    checkingAccounts: 100000,
    fourOhOneKVestedBalance: 200000,
    passiveInvestmentsValue: 150000,
    goldJewelryValue: 10000,
    hasPreciousMetals: true,
    creditCardBalance: 5000,
    monthlyMortgage: 2000,
    monthlyLivingExpenses: 3000,
};

test.describe('Report links', () => {
    for (const [name, data, zakatDue] of [
        ['Ahmed, Hanafi', { ...AHMED, madhab: 'hanafi' }, '$10,700'],
        ['Ahmed, Shafi\'i', { ...AHMED, madhab: 'shafii' }, '$11,250'],
        ['Ahmed, Bradford', { ...AHMED, madhab: 'bradford', isOver59Half: false }, '$3,625'],
        ['Ahmed, Bradford over 59½', { ...AHMED, madhab: 'bradford', isOver59Half: true }, '$5,125'],
        ['Ahmed, AMJA', { ...AHMED, madhab: 'amja' }, '$5,500'],
        ['below the nisab', { checkingAccounts: 100, madhab: 'bradford' }, '$0'],
    ] as const) {
        test(`${name}: ${zakatDue}`, async ({ page }) => {
            await page.goto(reportLink(data));
            await expectZakatDue(page, zakatDue);
            expect(page.url()).not.toContain('data='); // amounts don't stay in the address bar
        });
    }

    test('each link opens its own report, in the same tab and in new ones', async ({ page, context }) => {
        const report = (cash: number) => reportLink({ checkingAccounts: cash, goldInvestmentValue: 10000, hasPreciousMetals: true, madhab: 'bradford' });
        await page.goto(report(20000));
        await expectZakatDue(page, '$750');
        await page.goto(report(100000));
        await expectZakatDue(page, '$2,750');

        const newTab = await context.newPage();
        await newTab.goto(report(20000));
        await expectZakatDue(newTab, '$750');
    });

    test('a link never mixes in amounts from the report opened before it', async ({ page }) => {
        await page.goto(reportLink({ ...AHMED, madhab: 'hanafi' }));
        await expectZakatDue(page, '$10,700');
        await page.goto(reportLink({ checkingAccounts: 20000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$500');
    });

    for (const [kind, link] of [['after the #', privateReportLink], ['in the query', reportLink]] as const) {
        test(`amounts ${kind} leave the address before any other script runs`, async ({ page }) => {
            const report = { checkingAccounts: 20000, madhab: 'hanafi' };
            const amounts = Buffer.from(JSON.stringify(report)).toString('base64').replace(/=+$/, '');
            // The first script after the ones in the page itself
            await page.route(/link-initialize\.js/, route => route.fulfill({
                contentType: 'text/javascript', body: 'window.firstAddress = location.href;',
            }));
            const sent: string[] = [];
            page.on('request', request => sent.push(request.url()));

            await page.goto(link(report));
            await expectZakatDue(page, '$500');

            const address = await page.evaluate(() => (window as unknown as { firstAddress: string }).firstAddress);
            expect(address).toMatch(/\/\?utm_source=chatgpt&utm_medium=widget$/);
            expect(sent.filter(url => url.includes(amounts))).toHaveLength(link === reportLink ? 1 : 0);
        });
    }

    test('a second link with the amounts after the # opens its own report in the same tab', async ({ page }) => {
        await page.goto(privateReportLink({ checkingAccounts: 20000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$500');
        await page.goto(privateReportLink({ checkingAccounts: 40000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$1,000');
        await page.reload();
        await expectZakatDue(page, '$1,000');
    });

    for (const [problem, link] of [
        ['a damaged link', '/?data=not-a-report'],
        ['a link that lost the part after the #', '/?data=1&utm_source=chatgpt&utm_medium=widget'],
    ]) {
        test(`${problem} opens the home page and says what to do`, async ({ page }) => {
            await page.goto(link);
            await expect(page.getByTestId('start-calculating-button')).toBeVisible();
            await expect(page.getByText("This report link doesn't work", { exact: true })).toBeVisible();
        });
    }
});

test.describe('Encrypted report links', () => {
    const LINK = { day: '2026-12-26', point: 'A'.repeat(43) };

    /** Encrypts a report as the MCP server does, and answers for the function that keeps the keys. */
    async function setUp(page: Page, state: { status: 'open' | 'off' | 'expired' }) {
        const key = randomBytes(32);
        const cipher = createCipheriv('aes-256-gcm', key, Buffer.alloc(12));
        const report = JSON.stringify({ checkingAccounts: 20000, madhab: 'hanafi' });
        const encrypted = Buffer.concat([cipher.update(report), cipher.final(), cipher.getAuthTag()]).toString('base64url');
        const asked: unknown[] = [];
        await page.route('**/functions/v1/report-link', route => {
            const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
            if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 200, headers });
            const body = route.request().postDataJSON();
            asked.push(body);
            if (body.action === 'turn-off') state.status = 'off';
            const { status } = state;
            return route.fulfill({ headers, json: status === 'open' ? { status, key: key.toString('base64'), lastDay: '2027-03-26' } : { status } });
        });
        return { link: `/?data=1&utm_source=claude&utm_medium=widget#data=20261226.${LINK.point}.${encrypted}`, encrypted, asked };
    }

    test('opens the report, and can be turned off after a reload', async ({ page }) => {
        const state: { status: 'open' | 'off' } = { status: 'open' };
        const { link, encrypted, asked } = await setUp(page, state);
        const sent: string[] = [];
        page.on('request', request => sent.push(request.url() + (request.postData() ?? '')));

        await page.goto(link);
        await expectZakatDue(page, '$500');
        expect(page.url()).toMatch(/\/\?utm_source=claude&utm_medium=widget$/);
        expect(sent.some(text => text.includes(encrypted))).toBe(false);

        await page.reload();
        await expect(page.getByText('Anyone who has the link can open this report until March 26, 2027.')).toBeVisible();
        await page.getByRole('button', { name: 'Turn off the link' }).click();
        await expect(page.getByText('The link no longer opens. This report stays here.')).toBeVisible();
        expect(asked).toEqual([{ action: 'open', ...LINK }, { action: 'turn-off', ...LINK }]);

        await page.goto(link);
        await expect(page.getByText('This report link was turned off', { exact: true })).toBeVisible();
    });

    test('says when it has expired', async ({ page }) => {
        const { link } = await setUp(page, { status: 'expired' });
        await page.goto(link);
        await expect(page.getByTestId('start-calculating-button')).toBeVisible();
        await expect(page.getByText('This report link has expired', { exact: true })).toBeVisible();
    });

    test('never shows the last report in place of one that does not open', async ({ page }) => {
        await page.goto(reportLink({ checkingAccounts: 40000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$1,000');
        const { link } = await setUp(page, { status: 'off' });
        await page.goto(link);
        await expect(page.getByText('This report link was turned off', { exact: true })).toBeVisible();
        await expect(page.getByTestId('zakat-due-amount')).toHaveCount(0);
    });

    test('a new calculation says nothing about the link before it', async ({ page }) => {
        const { link } = await setUp(page, { status: 'open' });
        await page.goto(link);
        await expect(page.getByText('This report came from a link')).toBeVisible();
        await page.goto(reportLink({ checkingAccounts: 40000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$1,000');
        await expect(page.getByText('This report came from a link')).toHaveCount(0);
    });
});

test.describe('Links to a methodology or step', () => {
    test('?step= opens that step, even for a category the person has not turned on', async ({ page }) => {
        await page.goto('/?step=crypto');
        await expect(page.getByTestId('crypto-currency-input')).toBeVisible({ timeout: 15000 });
    });

    test('?methodology= selects it', async ({ page }) => {
        await page.goto('/?methodology=tahir_anwar&step=setup');
        await expectStep(page, 'What do you have?');
        await expect(page.getByText('Method: Imam Tahir Anwar')).toBeVisible();
    });

    test('each step explains the rule of the chosen methodology', async ({ page }) => {
        for (const [step, source] of [['investments', 'NZF, Zakat on Stocks and Shares'], ['liabilities', 'NZF, Deductible Liabilities']]) {
            await page.goto(`/?methodology=uk_nzf&step=${step}`);
            await page.getByRole('button', { name: /^Why\? (Investments|What you owe)$/ }).click();
            await expect(page.getByRole('link', { name: source })).toBeVisible();
            await expect(page.getByRole('link', { name: /^Sheikh Joe Bradford/ })).toHaveCount(0);
        }
    });

    test('unknown values are ignored', async ({ page }) => {
        await page.goto('/?methodology=nonsense&step=nowhere');
        await expect(page.getByTestId('start-calculating-button')).toBeVisible();
    });
});
