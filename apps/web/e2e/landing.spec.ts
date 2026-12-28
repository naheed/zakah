import { expect, test } from './fixtures';

test('the landing page always shows one Start button, and it opens the calculator', async ({ page }) => {
    await page.goto('/');
    const start = page.getByRole('button', { name: 'Start Calculating' });
    await expect(start).toHaveCount(1);
    await expect(start).toBeInViewport({ ratio: 1 });

    await page.getByRole('heading', { name: 'Where your amounts are kept' }).scrollIntoViewIfNeeded();
    const headerStart = page.locator('header').getByRole('button', { name: 'Start Calculating' });
    await expect(headerStart).toBeInViewport({ ratio: 1 });
    await headerStart.click();
    await expect(page).toHaveURL(/\?step=setup$/);
});

test('the landing page example matches the methodology page, and its chart labels are not cut off', async ({ page }) => {
    await page.goto('/');
    const chart = page.getByLabel(/^Flow of each asset/).first();
    await chart.scrollIntoViewIfNeeded();
    await expect(chart.getByText(/^Zakat/)).toBeVisible();
    expect(await chart.evaluate(svg => {
        const box = svg.getBoundingClientRect();
        return [...svg.querySelectorAll('text')].filter(text => {
            const { left, right } = text.getBoundingClientRect();
            return left < box.left - 1 || right > box.right + 1;
        }).map(text => text.textContent);
    })).toEqual([]);

    const amount = (await page.getByText(/^A family with/).textContent())!.match(/owes (\$[\d,]+)/)![1];
    await page.getByRole('link', { name: 'See the same family by every method' }).click();
    await expect(page).toHaveURL(/\/methodology#case-study$/);
    await expect(page.locator('#case-study')).toContainText(amount);
});

test('the menu stays inside the window when the button joins it', async ({ page }) => {
    for (const width of [320, 375, 768, 1024]) {
        await page.setViewportSize({ width, height: 700 });
        await page.goto('/');
        await page.getByRole('heading', { name: 'Where your amounts are kept' }).scrollIntoViewIfNeeded();
        await expect(page.getByRole('banner').getByText('Start Calculating')).toBeAttached();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
});
