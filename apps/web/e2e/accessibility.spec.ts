import { expect, test } from './fixtures';
import { checkA11y } from './utils/a11y-helper';

const report = `/?data=${Buffer.from(JSON.stringify({
    madhab: 'bradford', checkingAccounts: 50000, passiveInvestmentsValue: 20000, goldJewelryValue: 5000, hasPreciousMetals: true, monthlyMortgage: 500,
})).toString('base64')}`;

/** Every public page and wizard step, with text that shows the page itself loaded and not the 404 page. */
const PAGES: Record<string, [path: string, text: string | RegExp]> = {
    'Home': ['/', /Start Calculating/i],
    'First step': ['/?step=setup', 'What do you have?'],
    'Quick Estimate step': ['/?step=simple-mode', 'All your cash and savings'],
    'Cash step': ['/?step=liquid-assets', 'Checking accounts'],
    'Investments step': ['/?step=investments', 'Shares you trade'],
    'Retirement step': ['/?step=retirement', /over 59/i],
    'Precious metals step': ['/?step=precious-metals', 'Gold coins and bars'],
    'Crypto step': ['/?step=crypto', 'Staked coins'],
    'Trusts step': ['/?step=trusts', 'Trusts you can change or cancel'],
    'Real estate step': ['/?step=real-estate', 'Rent you still have'],
    'Business step': ['/?step=business', 'Goods for sale'],
    'Illiquid assets step': ['/?step=illiquid-assets', 'Livestock for sale'],
    'Debts owed to you step': ['/?step=debt-owed-to-you', 'Money you expect to get back'],
    'Debts step': ['/?step=liabilities', 'Monthly mortgage payment'],
    'Taxes step': ['/?step=tax', 'Property tax due now'],
    'Report': [report, 'How it was worked out'],
    'Share': ['/share', /Share ZakatFlow/],
    'Sign in': ['/auth', /sign in/i],
    'Settings': ['/settings', 'Include my spouse'],
    'Reports': ['/calculations', 'No reports yet'],
    'Donations': ['/donations', 'Work out your Zakat first'],
    'Donations with an amount': ['/donations?zakatDue=1250', 'Left to give'],
    'Add a donation': ['/donations?zakatDue=1250&add=1', 'Who received it'],
    'Accounts': ['/assets', 'Sign in to link your bank'],
    'About': ['/about', /ZakatFlow/],
    'Methodology': ['/methodology', 'The Ahmed Family'],
    'ZMCS specification': ['/methodology/zmcs', 'ZMCS Specification'],
    'ZMCS contributing guide': ['/methodology/zmcs/contributing', 'Contributing a New Methodology'],
    'Privacy': ['/privacy', 'Key Privacy Highlights'],
    'Terms': ['/terms', /Last updated/i],
    'Signed out': ['/logout', "You're signed out"],
};

for (const theme of ['light', 'dark'] as const) {
    test.describe(`Accessibility in ${theme} mode`, () => {
        test.use({ colorScheme: theme, contextOptions: { reducedMotion: 'reduce' } });

        for (const [name, [path, text]] of Object.entries(PAGES)) {
            test(name, async ({ page }) => {
                await page.goto(path);
                await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible({ timeout: 20000 });
                if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/);
                else await expect(page.locator('html')).not.toHaveClass(/dark/);
                await page.waitForTimeout(1200); // fades run on scroll and mount
                await checkA11y(page, `${name} (${theme})`);
                const extraWidth = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
                expect(extraWidth, 'pixels the page is wider than the screen').toBeLessThanOrEqual(0);
            });
        }
    });
}
