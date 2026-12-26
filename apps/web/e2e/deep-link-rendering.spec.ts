/** Links into the calculator: reports from ChatGPT and Claude, and links to a methodology or a step. */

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
