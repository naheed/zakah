import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { startWizard } from './helpers/wizard-helpers';

const MENU = ['Calculate', 'Reports', 'Donations', 'Accounts', 'Settings', 'Sign in'];
const TEXT_SIZES = [14, 16, 20, 28, 48];
const PAGES = [
    '/', '/?step=setup', '/?step=categories', '/?step=liquid-assets', '/?step=results', '/calculations', '/donations', '/assets',
    '/settings', '/auth', '/invite/ABC123', '/logout', '/methodology', '/methodology/zmcs', '/privacy', '/terms', '/about',
    '/changelog', '/no-such-page',
];

/** Text on the page that is shown in a size or font outside the design. Charts scale with their width, so they are left out. */
const strayText = (page: Page) => page.evaluate((sizes) => {
    const stray = new Set<string>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const element = walker.currentNode.parentElement!;
        const text = walker.currentNode.textContent!.trim();
        if (!text || element.closest('svg, script, style, noscript') || !element.checkVisibility()) continue;
        const { fontSize, fontWeight, fontFamily } = getComputedStyle(element);
        if (!sizes.includes(parseFloat(fontSize)) || !['400', '600'].includes(fontWeight) || !/^"?(Work Sans|Amiri|ui-monospace|monospace)/.test(fontFamily)) {
            stray.add(`${fontSize} ${fontWeight} ${fontFamily.split(',')[0]}: ${text.slice(0, 40)}`);
        }
    }
    return [...stray];
}, TEXT_SIZES);

const CHUNK_COUNT = 4;
const PAGE_CHUNKS = Array.from({ length: CHUNK_COUNT }, (_, i) =>
    PAGES.filter((_, idx) => idx % CHUNK_COUNT === i)
);

for (const [chunkIndex, paths] of PAGE_CHUNKS.entries()) {
    test(`shared menu and design text styles (batch ${chunkIndex + 1})`, async ({ page }) => {
        test.setTimeout(60_000);
        for (const path of paths) {
            await test.step(path, async () => {
                await page.goto(path);
                await expect(page.getByRole('heading').first()).toBeVisible();
                expect(await strayText(page), `${path} stray text`).toEqual([]);
                // Nothing may be wider than the screen
                expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${path} overflow`).toBeLessThanOrEqual(0);

                const header = page.locator('header').first();
                if (page.viewportSize()!.width < 768) {
                    await header.getByRole('button', { name: 'Menu' }).click();
                    await expect(page.getByRole('menuitem')).toHaveText(MENU);
                } else {
                    await expect(header.getByRole('link').filter({ hasText: /./ })).toHaveText(MENU);
                }
            });
        }
    });
}

test('the menu returns to the step that was open, and the logo leads home', async ({ page }) => {
    await startWizard(page);
    await page.goto('/?step=liquid-assets');
    await expect(page.getByRole('heading', { name: /liquid assets/i }).first()).toBeVisible();
    const openPage = async (name: string) => {
        if (page.viewportSize()!.width < 768) {
            await page.locator('header').getByRole('button', { name: 'Menu' }).click();
            await page.getByRole('menuitem', { name }).click();
        } else {
            await page.locator('header').getByRole('link', { name }).click();
        }
    };
    await openPage('Settings');
    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible();
    await openPage('Calculate');
    await expect(page).toHaveURL(/\?step=liquid-assets$/);

    await page.locator('header').first().getByRole('link', { name: 'ZakatFlow' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await openPage('Calculate');
    await expect(page).toHaveURL(/\?step=setup$/);
});
