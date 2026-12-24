import { expect, test } from './fixtures';
import { startWizard } from './helpers/wizard-helpers';

test('the calculator says where data is kept', async ({ page }) => {
    await startWizard(page);
    await page.getByRole('button', { name: /Device Only|Local Vault/i }).filter({ visible: true }).first().click();
    await expect(page.getByText('Your data is on this device')).toBeVisible();
    await page.getByRole('button', { name: /Got it/i }).click();
    await expect(page.getByText('Your data is on this device')).toHaveCount(0);
});

test('a link followed from far down a page opens the next page at the top', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('footer a[href="/privacy"]').first();
    await link.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await link.click();
    await expect(page.getByText('Key Privacy Highlights')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('an unknown address shows the not-found page', async ({ page }) => {
    await page.goto('/calculator');
    await expect(page.getByText('404')).toBeVisible();
});
