/** Links into the calculator: reports from ChatGPT and Claude, and links to a methodology or a step. */

import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectStep, expectZakatDue, LINK_POINT, reportLink } from './helpers/wizard-helpers';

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
        ['Ahmed, Hanafi', { ...AHMED, madhab: 'hanafi' }, '$7,888'],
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
        await expectZakatDue(page, '$7,888');
        await page.goto(reportLink({ checkingAccounts: 20000, madhab: 'hanafi' }));
        await expectZakatDue(page, '$500');
    });

    test('the report leaves the address before any other script runs, and is never sent', async ({ page }) => {
        const link = reportLink({ checkingAccounts: 20000, madhab: 'hanafi' });
        const encrypted = link.split('.').at(-1)!;
        // The address that the first script sees, after the ones in the page itself
        await page.route(/\/assets\/[^/]+\.js$/, async route => {
            const response = await route.fetch();
            await route.fulfill({ response, body: `window.firstAddress ??= location.href;\n${await response.text()}` });
        });
        const sent: string[] = [];
        page.on('request', request => sent.push(request.url() + (request.postData() ?? '')));

        await page.goto(link);
        await expectZakatDue(page, '$500');

        const address = await page.evaluate(() => (window as unknown as { firstAddress: string }).firstAddress);
        expect(address).toMatch(/\/\?utm_source=chatgpt&utm_medium=widget$/);
        expect(sent.some(text => text.includes(encrypted))).toBe(false);
    });

    for (const [problem, link] of [
        ['an older link', `/?data=${Buffer.from(JSON.stringify(AHMED)).toString('base64')}&utm_source=chatgpt&utm_medium=widget`],
        ['a link with a missing end', reportLink(AHMED).slice(0, -6)],
        ['a link that lost the part after the #', '/?data=1&utm_source=chatgpt&utm_medium=widget'],
    ]) {
        test(`${problem} opens the home page and says what to do`, async ({ page }) => {
            await page.goto(link);
            await expect(page.getByTestId('start-calculating-button')).toBeVisible();
            await expect(page.getByText("This report link doesn't work", { exact: true })).toBeVisible();
            expect(page.url()).not.toContain('data=');
        });
    }
});

test.describe('How long a report link opens', () => {
    const LINK = { day: '2026-12-26', point: LINK_POINT };
    const link = reportLink({ checkingAccounts: 20000, madhab: 'hanafi' });

    /** Answers like the function that keeps the keys, for a link that is turned off or has expired. */
    async function close(page: Page, status: 'off' | 'expired') {
        await page.route('**/functions/v1/report-link', route => route.request().method() === 'OPTIONS'
            ? route.fallback()
            : route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { status } }));
    }

    test('a link can be turned off, also after a reload', async ({ page }) => {
        await page.goto(link);
        await expectZakatDue(page, '$500');
        await page.reload();
        await expect(page.getByText('Anyone who has the link can open this report until March 26, 2027.')).toBeVisible();

        await close(page, 'off');
        const request = page.waitForRequest(request => request.url().endsWith('/report-link') && request.method() === 'POST');
        await page.getByRole('button', { name: 'Turn off the link' }).click();
        expect((await request).postDataJSON()).toEqual({ action: 'turn-off', ...LINK });
        await expect(page.getByText('The link no longer opens. This report stays here.')).toBeVisible();
    });

    for (const [status, title] of [['off', 'This report link was turned off'], ['expired', 'This report link has expired']] as const) {
        test(`"${title}" shows without the last report`, async ({ page }) => {
            await page.goto(reportLink({ checkingAccounts: 40000, madhab: 'hanafi' }));
            await expectZakatDue(page, '$1,000');
            await close(page, status);
            await page.goto(link);
            await expect(page.getByText(title, { exact: true })).toBeVisible();
            await expect(page.getByTestId('zakat-due-amount')).toHaveCount(0);
        });
    }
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
