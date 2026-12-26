/** Each calculator step has an address, so the browser's Back button moves between steps. */

import { expect, test } from './fixtures';
import { clickNext, expectStep, expectZakatDue, reportLink, startWizard } from './helpers/wizard-helpers';

test('Back and Forward move between steps and keep the amounts', async ({ page }) => {
    await startWizard(page);
    await expect(page).toHaveURL(/\?step=setup$/);
    await clickNext(page);
    await expectStep(page, 'What assets do you have?');
    await clickNext(page);
    await page.getByTestId('checking-accounts-input').fill('12345');
    await clickNext(page);
    await expect(page).toHaveURL(/\?step=investments$/);

    await page.goBack();
    await expect(page).toHaveURL(/\?step=liquid-assets$/);
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');
    await page.goBack();
    await expectStep(page, 'What assets do you have?');
    await page.goForward();
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');

    await page.goBack();
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
});

test('reloading stays on the step, and Back from another page returns to it', async ({ page }) => {
    await startWizard(page);
    await clickNext(page);
    await expectStep(page, 'What assets do you have?');
    await page.waitForTimeout(500); // saved shortly after the step changes
    await page.reload();
    await expectStep(page, 'What assets do you have?');
    await page.goBack();
    await expectStep(page, 'Personalize Your Calculation');

    await page.getByRole('link', { name: /Learn about our methodology/ }).click();
    await expect(page).toHaveURL(/\/methodology$/);
    await page.goBack();
    await expectStep(page, 'Personalize Your Calculation');
});

test('Back to a step that a later choice removed opens the closest earlier one', async ({ page }) => {
    await startWizard(page);
    await clickNext(page);
    await expectStep(page, 'What assets do you have?');
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expectStep(page, 'Personalize Your Calculation');
    await page.getByRole('radio', { name: 'Quick Estimate' }).click({ force: true });
    await page.goBack(); // to the categories, which a quick estimate does not have
    await expect(page).toHaveURL(/\?step=setup$/);
    await expect(page.getByRole('radio', { name: 'Quick Estimate' })).toBeChecked();
});

test('the logo returns to the home page', async ({ page }) => {
    await startWizard(page);
    await page.getByRole('link', { name: 'ZakatFlow' }).first().click();
    await expect(page.getByTestId('start-calculating-button')).toBeVisible();
});

test('the setup choices work with the keyboard', async ({ page }) => {
    await startWizard(page);
    const manual = page.getByRole('radio', { name: 'Manual Entry' });
    for (let i = 0; i < 12 && !(await manual.evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(manual).toBeFocused();
    await page.keyboard.press('ArrowDown', { delay: 100 });
    await expect(page.getByRole('radio', { name: /Auto-Fill/ })).toBeChecked();
    await page.keyboard.press('ArrowUp', { delay: 100 });
    await expect(manual).toBeChecked();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('radio', { name: 'Detailed Breakdown' })).toBeFocused();
    await page.keyboard.press('ArrowDown', { delay: 100 });
    await expect(page.getByRole('radio', { name: 'Quick Estimate' })).toBeChecked();
    await clickNext(page);
    await expectStep(page, 'Total Cash & Savings');
});

test('the results open on the amount, and show one sum from what was entered', async ({ page }) => {
    await page.goto(reportLink({
        madhab: 'bradford', checkingAccounts: 62000, passiveInvestmentsValue: 20000, goldJewelryValue: 5000,
        hasPreciousMetals: true, monthlyMortgage: 500, fourOhOneKVestedBalance: 80000,
    }));
    await expectZakatDue(page, '$1,813');
    await page.waitForTimeout(2500); // nothing may cover the amount later either
    const amount = page.getByTestId('zakat-due-amount');
    await expect(amount).toBeInViewport({ ratio: 1 });
    expect(await amount.evaluate(el => {
        const { left, top, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left + 10, top + height / 2));
    })).toBe(true);
    await expect(page.getByTestId('report-sum').locator('dd')).toHaveText(['$167,000', '−$94,000', '−$500', '$72,500']);
    await page.getByRole('button', { name: 'Edit amounts' }).click();
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('62,000');
});
