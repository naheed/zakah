import { test, expect } from './fixtures';

test.describe('UK settings', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?step=setup');
        await page.getByRole('combobox', { name: 'Country' }).click();
        await page.getByRole('option', { name: /United Kingdom/ }).click();
    });

    const enterPension = async (page: import('@playwright/test').Page) => {
        await page.waitForTimeout(1000); // Choices are saved to the browser after a short delay
        await page.goto('/?step=liquid-assets');
        await expect(page.getByText('Current Accounts', { exact: true })).toBeVisible();
        await page.getByTestId('checking-accounts-input').fill('20000');
        await page.waitForTimeout(1000);
        await page.goto('/?step=retirement');
        await page.getByTestId('pension-equity').fill('100000');
        await page.waitForTimeout(1000);
        await page.goto('/?step=results');
    };

    test('counts a pension in pounds with the UK method', async ({ page }) => {
        await page.getByRole('button', { name: 'Use the UK method' }).click();
        await enterPension(page);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('£1,175'); // 2.5% of 20,000 + 27% of 100,000
        await expect(page.getByText('Gold: £2,400.00/oz')).toBeVisible();
        await expect(page.getByText('This is a subtotal.')).toHaveCount(0);
    });

    test('says when another method leaves the pension out', async ({ page }) => {
        await enterPension(page);
        await expect(page.getByTestId('zakat-due-amount')).toHaveText('£500');
        await expect(page.getByText('This is a subtotal.')).toBeVisible();
    });
});

test('Start Over clears the amounts after asking', async ({ page }) => {
    await page.goto('/?step=liquid-assets');
    await page.getByTestId('checking-accounts-input').fill('20000');
    await page.waitForTimeout(1000);
    await page.goto('/?step=results');
    await expect(page.getByTestId('zakat-due-amount')).toHaveText('$500');
    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Start over' }).click();
    await expect(page.getByTestId('zakat-due-amount')).toHaveCount(0);
    await page.goto('/?step=liquid-assets');
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('');
});
