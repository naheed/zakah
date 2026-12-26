import { defaultFormData } from '@zakatflow/core';
import { test, expect } from './fixtures';
import { clickNext, expectStep, expectZakatDue } from './helpers/wizard-helpers';

test.describe('UK settings', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/?step=setup');
        await page.getByRole('button', { name: 'Change', exact: true }).click();
        await page.getByRole('combobox', { name: 'Country' }).click();
        await page.getByRole('option', { name: /United Kingdom/ }).click();
    });

    const enterPension = async (page: import('@playwright/test').Page) => {
        await page.waitForTimeout(1000); // Choices are saved to the browser after a short delay
        await page.goto('/?step=liquid-assets');
        await expect(page.getByText('Current accounts', { exact: true })).toBeVisible();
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
        await expect(page.getByTestId('prices')).toContainText('Gold is £2,400.00');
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

test('a calculation made after Start Over does not replace the saved report', async ({ page }) => {
    test.slow(); // Walks through every step
    const savedReports = () => page.evaluate(() => JSON.parse(localStorage.getItem('zakat-guest-history') ?? '[]').length);
    await page.addInitScript(form_data => {
        if (sessionStorage.getItem('opened')) return;
        sessionStorage.setItem('opened', 'yes');
        localStorage.setItem('zakat-load-calculation', JSON.stringify({
            id: '11111111-1111-4111-8111-111111111111', name: 'My saved report', form_data,
        }));
    }, { ...defaultFormData, checkingAccounts: 20000 });
    await page.goto('/');
    await expectZakatDue(page, '$500');
    await expect.poll(savedReports).toBe(1);
    await page.getByRole('button', { name: 'Start over' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Start over' }).click();

    await page.getByRole('button', { name: 'Start New Calculation' }).click();
    await expectStep(page, 'What do you have?');
    const cash = page.getByTestId('checking-accounts-input');
    for (let i = 0; i < 5 && !(await cash.isVisible()); i++) {
        await clickNext(page);
        await page.waitForTimeout(300);
    }
    await cash.fill('40000');
    const due = page.getByTestId('zakat-due-amount');
    for (let i = 0; i < 15 && !(await due.isVisible()); i++) {
        await clickNext(page);
        await page.waitForTimeout(300);
    }
    await expectZakatDue(page, '$1,000');
    await expect.poll(savedReports).toBe(2);
});
