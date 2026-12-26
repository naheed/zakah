/** The Zakat year is one date, whether it is set in Settings or on Donations. */

import { expect, test } from './fixtures';

test('the date chosen in Settings is kept, and Donations uses it', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('button', { name: /Zakat year Not set yet/ })).toBeVisible();
    await page.getByRole('button', { name: /Zakat year/ }).click();
    await page.getByRole('radio', { name: 'Gregorian' }).click();
    await page.getByLabel('First day').fill('2025-03-01');
    await page.getByRole('button', { name: 'Save the date' }).click();
    await expect(page.getByText('Started March 1, 2025. Due since March 1, 2026.')).toBeVisible();
    await page.waitForTimeout(500); // encrypted and saved right after

    await page.reload();
    await expect(page.getByText('Started March 1, 2025. Due since March 1, 2026.')).toBeVisible();
    await page.goto('/donations?zakatDue=1250');
    await page.getByRole('button', { name: 'Use $1,250' }).click();
    await expect(page.getByText('Left to give')).toBeVisible();
    await expect(page.getByText(/Due since March 1, 2026/)).toBeVisible();
});

test('a first amount is due today, and a donation lowers what is left', async ({ page }) => {
    await page.goto('/donations?zakatDue=1250');
    await expect(page.getByText(/Due today/)).toBeVisible();
    await page.getByRole('button', { name: 'Add a donation' }).click();
    await page.getByLabel('Amount').fill('250');
    await page.getByLabel('Who received it').fill('Orchard Relief');
    await page.getByRole('button', { name: 'Save donation' }).click();
    await expect(page.getByText('You gave $250 of $1,250.')).toBeVisible();
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.getByRole('button', { name: /Orchard Relief/ })).toBeVisible();
});

test('after a change to the UK, dollars stay dollars and are left out of a pound total', async ({ page }) => {
    await page.goto('/donations?zakatDue=1250&currency=USD');
    await page.getByRole('button', { name: 'Add a donation' }).click();
    await page.getByLabel('Amount').fill('250');
    await page.getByLabel('Who received it').fill('Orchard Relief');
    await page.getByRole('button', { name: 'Save donation' }).click();
    await expect(page.getByText('You gave $250 of $1,250.')).toBeVisible();
    await page.waitForTimeout(500);

    await page.goto('/settings');
    await page.getByLabel('Country').click();
    await page.getByRole('option', { name: /United Kingdom/ }).click();
    await page.waitForTimeout(500);
    await page.goto('/donations?zakatDue=900&currency=GBP');
    await expect(page.getByText('You gave $250 of $1,250.')).toBeVisible();
    await page.getByRole('button', { name: 'Use £900' }).click();
    await expect(page.getByText('You gave £0 of £900.')).toBeVisible();
    await expect(page.getByText(/so \$250 is not counted above/)).toBeVisible();

    await page.getByRole('button', { name: /Orchard Relief/ }).click();
    await page.getByRole('button', { name: 'Enter it in pounds' }).click();
    await page.getByLabel('Amount').fill('200');
    await page.getByRole('button', { name: 'Save donation' }).click();
    await expect(page.getByText('You gave £200 of £900.')).toBeVisible();
});
