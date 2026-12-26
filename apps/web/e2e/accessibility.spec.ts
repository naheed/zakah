import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { reportLink } from './helpers/wizard-helpers';
import { checkA11y } from './utils/a11y-helper';

const report = reportLink({
    madhab: 'bradford', checkingAccounts: 50000, passiveInvestmentsValue: 20000, goldJewelryValue: 5000, hasPreciousMetals: true, monthlyMortgage: 500,
}, '');

/** Every public page and wizard step, with text that shows the page itself loaded and not the 404 page. */
const PAGES: [name: string, path: string, text: string | RegExp][] = [
    ['Home', '/', /Start Calculating/i],
    ['First step', '/?step=setup', 'What do you have?'],
    ['Quick Estimate step', '/?step=simple-mode', 'All your cash and savings'],
    ['Cash step', '/?step=liquid-assets', 'Checking accounts'],
    ['Investments step', '/?step=investments', 'Shares you trade'],
    ['Retirement step', '/?step=retirement', /over 59/i],
    ['Precious metals step', '/?step=precious-metals', 'Gold coins and bars'],
    ['Crypto step', '/?step=crypto', 'Staked coins'],
    ['Trusts step', '/?step=trusts', 'Trusts you can change or cancel'],
    ['Real estate step', '/?step=real-estate', 'Rent you still have'],
    ['Business step', '/?step=business', 'Goods for sale'],
    ['Illiquid assets step', '/?step=illiquid-assets', 'Livestock for sale'],
    ['Debts owed to you step', '/?step=debt-owed-to-you', 'Money you expect to get back'],
    ['Debts step', '/?step=liabilities', 'Monthly mortgage payment'],
    ['Taxes step', '/?step=tax', 'Property tax due now'],
    ['Report', report, 'How it was worked out'],
    ['Share', '/share', /Share ZakatFlow/],
    ['Sign in', '/auth', /sign in/i],
    ['Settings', '/settings', 'Include my spouse'],
    ['Reports', '/calculations', 'No reports yet'],
    ['Donations', '/donations', 'Work out your Zakat first'],
    ['Donations with an amount', '/donations?zakatDue=1250', 'Left to give'],
    ['Add a donation', '/donations?zakatDue=1250&add=1', 'Who received it'],
    ['Accounts', '/assets', 'Sign in to link your bank'],
    ['About', '/about', /ZakatFlow/],
    ['Methodology', '/methodology', 'The Ahmed Family'],
    ['ZMCS specification', '/methodology/zmcs', 'ZMCS Specification'],
    ['ZMCS contributing guide', '/methodology/zmcs/contributing', 'Contributing a New Methodology'],
    ['Privacy', '/privacy', 'In short'],
    ['Terms', '/terms', /Last updated/i],
    ["What's new", '/changelog', /Version \d/],
    ['Jurisprudence', '/jurisprudence', 'The Maliki school'],
    ['Invite', '/invite/ABC123', 'Someone invited you'],
    ['Account deleted', '/account-deleted', 'Your account is deleted'],
    ['Not found', '/no-such-page', "This page doesn't exist"],
    ['Signed out', '/logout', "You're signed out"],
];

/** Split pages into 4 batches per theme so CI's 4 workers run in parallel without 52 cold context boots. */
const CHUNK_COUNT = 4;
const CHUNKS = Array.from({ length: CHUNK_COUNT }, (_, i) =>
    PAGES.filter((_, idx) => idx % CHUNK_COUNT === i)
);

/** Wait for finite CSS/WAAPI animations and framer-motion opacity fades to settle before axe contrast checks. */
async function waitForFades(page: Page) {
    await page.evaluate(async () => {
        const running = document.getAnimations().filter(a => {
            if (a.playState !== 'running') return false;
            const timing = a.effect?.getComputedTiming();
            return typeof timing?.endTime === 'number' && Number.isFinite(timing.endTime);
        });
        if (running.length > 0) {
            await Promise.race([
                Promise.all(running.map(a => a.finished.catch(() => {}))),
                new Promise(resolve => setTimeout(resolve, 1200)),
            ]);
        }
    });
    await expect.poll(
        () => page.evaluate(() => {
            for (const el of document.querySelectorAll<HTMLElement>('[style*="opacity"]')) {
                const op = parseFloat(getComputedStyle(el).opacity);
                if (op > 0 && op < 1) return false;
            }
            return true;
        }),
        { timeout: 1500, intervals: [50] }
    ).toBe(true);
}

for (const theme of ['light', 'dark'] as const) {
    test.describe(`Accessibility in ${theme} mode`, () => {
        test.use({ colorScheme: theme, contextOptions: { reducedMotion: 'reduce' } });

        for (const [chunkIndex, pages] of CHUNKS.entries()) {
            test(`batch ${chunkIndex + 1} (${pages.map(([n]) => n).join(', ')})`, async ({ page }) => {
                test.setTimeout(90_000);
                for (const [name, path, text] of pages) {
                    await test.step(name, async () => {
                        await page.goto(path);
                        await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible({ timeout: 20000 });
                        if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/dark/);
                        else await expect(page.locator('html')).not.toHaveClass(/dark/);
                        await waitForFades(page);
                        await checkA11y(page, `${name} (${theme})`);
                        const extraWidth = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
                        expect(extraWidth, `${name}: pixels the page is wider than the screen`).toBeLessThanOrEqual(0);
                        await page.evaluate(() => localStorage.clear());
                    });
                }
            });
        }
    });
}
