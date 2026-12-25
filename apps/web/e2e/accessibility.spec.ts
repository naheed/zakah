import { expect, test } from './fixtures';
import { checkA11y } from './utils/a11y-helper';

const report = `/?data=${Buffer.from(JSON.stringify({
    madhab: 'bradford', checkingAccounts: 50000, passiveInvestmentsValue: 20000, goldJewelryValue: 5000, hasPreciousMetals: true, monthlyMortgage: 500,
})).toString('base64')}`;

/** Every public page and wizard step, with text that shows the page itself loaded and not the 404 page. */
const PAGES: Record<string, [path: string, text: string | RegExp]> = {
    'Home': ['/', /Start Calculating/i],
    'Preferences step': ['/?step=setup', 'Personalize Your Calculation'],
    'Categories step': ['/?step=categories', 'What assets do you have?'],
    'Quick Estimate step': ['/?step=simple-mode', 'Total Cash & Savings'],
    'Cash step': ['/?step=liquid-assets', 'What are your liquid assets?'],
    'Investments step': ['/?step=investments', 'Active Investments'],
    'Retirement step': ['/?step=retirement', /over 59/i],
    'Precious metals step': ['/?step=precious-metals', 'Investment Gold (Coins/Bars)'],
    'Crypto step': ['/?step=crypto', /Staked/],
    'Trusts step': ['/?step=trusts', 'Can you access the principal?'],
    'Real estate step': ['/?step=real-estate', /Rental/],
    'Business step': ['/?step=business', 'Service Business?'],
    'Illiquid assets step': ['/?step=illiquid-assets', /Livestock/],
    'Debts owed to you step': ['/?step=debt-owed-to-you', /Recovered/],
    'Debts step': ['/?step=liabilities', 'Monthly Mortgage Payment'],
    'Taxes step': ['/?step=tax', /Property Tax/],
    'Report': [report, 'Portfolio Composition'],
    'Sign in': ['/auth', /sign in/i],
    'Settings': ['/settings', /Settings/],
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
                // It opens after a moment. Checked halfway through its fade, its text has too little contrast.
                if (name === 'Report') await expect(page.getByText('Save your progress?')).toBeVisible();
                await page.waitForTimeout(1200); // fades run on scroll and mount
                await checkA11y(page, `${name} (${theme})`);
                const extraWidth = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
                expect(extraWidth, 'pixels the page is wider than the screen').toBeLessThanOrEqual(0);
            });
        }
    });
}
