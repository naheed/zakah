import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';

/** Every section of the methodology page that the app links to, read from the source so new links are covered. */
const linkedSections = [...new Set(
    ['../src/content/zakatGuide.ts', '../../../packages/core/src/madhahRules.ts']
        .flatMap(file => [...readFileSync(new URL(file, import.meta.url), 'utf8').matchAll(/\/methodology#([\w-]+)/g)])
        .map(match => match[1]),
)];

test.describe('Methodology page', () => {
    test('has every section the app links to', async ({ page }) => {
        expect(linkedSections.length).toBeGreaterThan(8);
        await page.goto('/methodology');
        await expect(page.locator('#principles')).toBeAttached();
        for (const id of linkedSections) await expect(page.locator(`#${id}`), `#${id}`).toHaveCount(1);
    });

    test('"Compare what each method says" scrolls to its section', async ({ page }) => {
        await page.goto('/?step=investments');
        await page.getByRole('button', { name: 'Why? Investments' }).click();
        await page.getByRole('link', { name: 'Compare what each method says' }).click();
        await expect(page).toHaveURL(/\/methodology\?methodology=\w+#stocks$/);
        await expect(page.locator('#stocks')).toBeInViewport({ timeout: 10000 });
    });

    test('lists the methods, and opens the rules of the one you choose', async ({ page }) => {
        await page.goto('/methodology');
        await page.locator('#methods').getByRole('link', { name: /^Maliki/ }).click();
        await expect(page).toHaveURL(/\?methodology=maliki#explorer$/);
        await expect(page.locator('#explorer')).toBeInViewport({ timeout: 10000 });
    });

    test('compares two methods, and keeps them in the address', async ({ page }) => {
        await page.goto('/methodology?methodology=hanafi&compare=shafii');
        const rules = page.locator('#explorer');
        await expect(rules.getByRole('combobox', { name: 'Compare with' })).toContainText("Shafi'i");
        await rules.getByRole('button', { name: /^Why\? What you owe, Hanafi/ }).click();
        await expect(rules.getByText(/^Sources?:/).first()).toBeVisible();
        await rules.getByRole('combobox', { name: 'Compare with' }).click();
        await page.getByRole('option', { name: 'No other method' }).click();
        await expect(page).toHaveURL(/\?methodology=hanafi$/);
    });

    test('shows the Ahmed example, with their Zakat by each method', async ({ page }) => {
        await page.goto('/methodology');
        const example = page.locator('#case-study');
        await expect(example.locator('h2')).toContainText('The Ahmed Family');
        await expect(example.getByRole('row', { name: /Total they own/ })).toContainText('$700,000');
        await expect(example.getByRole('row', { name: /Total they owe/ })).toContainText('$241,000');
        await expect(example.getByRole('table', { name: 'Their Zakat by each method' }).getByRole('row')).toHaveCount(9);
    });
});

test('ZMCS page lists every methodology and switches schema tabs', async ({ page }) => {
    await page.goto('/methodology/zmcs');
    for (const name of ['Bradford', 'Hanafi', "Shafi'i", 'Maliki', 'Hanbali', 'AMJA', 'Tahir Anwar', 'Qaradawi']) {
        await expect(page.locator('#registry').getByText(name).first()).toBeAttached();
    }
    await page.getByRole('tab', { name: 'Thresholds' }).click();
    await expect(page.getByRole('heading', { name: /Thresholds/ }).first()).toBeVisible();
});

test('a link to a ZMCS field opens its tab at the field, and another tab can be chosen after it', async ({ page }) => {
    await page.goto('/methodology/zmcs#thresholds.nisab.gold_grams');
    await expect(page.getByRole('tab', { name: 'Thresholds' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[id="thresholds.nisab.gold_grams"]')).toBeInViewport();
    await expect(page).toHaveURL(/#thresholds\.nisab\.gold_grams$/);
    await page.getByRole('tab', { name: 'Liabilities' }).click();
    await expect(page.getByRole('tab', { name: 'Liabilities' })).toHaveAttribute('aria-selected', 'true');
});

test('an unknown method in the address falls back to the first one', async ({ page }) => {
    await page.goto('/methodology?methodology=constructor&compare=toString');
    await expect(page.locator('#explorer').getByRole('combobox', { name: 'Compare with' })).toContainText('No other method');
});
