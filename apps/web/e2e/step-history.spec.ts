/** Each calculator step has an address, so the browser's Back button moves between steps. */

import type { Locator } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickNext, expectStep, expectZakatDue, reportLink, startWizard, tick } from './helpers/wizard-helpers';

test('Back and Forward move between steps and keep the amounts', async ({ page }) => {
    await startWizard(page);
    await expect(page).toHaveURL(/\?step=setup$/);
    await tick(page, 'Investments');
    await clickNext(page);
    await page.getByTestId('checking-accounts-input').fill('12345');
    await clickNext(page);
    await expect(page).toHaveURL(/\?step=investments$/);

    await page.goBack();
    await expect(page).toHaveURL(/\?step=liquid-assets$/);
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');
    await page.goBack();
    await expectStep(page, 'What do you have?');
    await page.goForward();
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');

    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
});

test('reloading stays on the step, and Back from another page returns to it', async ({ page }) => {
    await startWizard(page);
    await clickNext(page);
    await expectStep(page, 'Cash and bank accounts');
    await page.waitForTimeout(500); // saved shortly after the step changes
    await page.reload();
    await expectStep(page, 'Cash and bank accounts');

    await page.getByRole('button', { name: 'Why? Cash and bank accounts' }).click();
    await page.getByRole('link', { name: 'Compare what each method says' }).click();
    await expect(page).toHaveURL(/\/methodology\?methodology=bradford#liquid$/);
    await page.goBack();
    await expectStep(page, 'Cash and bank accounts');
    await page.goBack();
    await expectStep(page, 'What do you have?');
});

test('Back to a step that a later choice removed opens the closest earlier one', async ({ page }) => {
    await startWizard(page);
    await tick(page, 'Crypto');
    await clickNext(page);
    await clickNext(page);
    await expectStep(page, 'Crypto');
    await page.getByRole('button', { name: /Go to a page/ }).click();
    await page.getByRole('button', { name: 'What do you have?' }).click();
    await expectStep(page, 'What do you have?');
    await tick(page, 'Crypto', false);
    await page.goBack(); // to crypto, which is no longer there
    await expect(page).toHaveURL(/\?step=liquid-assets$/);
    await expectStep(page, 'Cash and bank accounts');
});

test('the logo returns to the home page', async ({ page }) => {
    await startWizard(page);
    await page.getByRole('link', { name: 'ZakatFlow' }).first().click();
    await expect(page.getByTestId('start-calculating-button')).toBeVisible();
});

test('the first page works with the keyboard', async ({ page }) => {
    await startWizard(page);
    const crypto = page.getByRole('checkbox', { name: 'Crypto' });
    const change = page.getByRole('button', { name: 'Change' });
    const tabTo = async (target: Locator) => {
        for (let i = 0; i < 25 && !(await target.evaluate(el => el === document.activeElement)); i++) await page.keyboard.press('Tab');
        await expect(target).toBeFocused();
    };
    await tabTo(crypto);
    await page.keyboard.press('Space');
    await expect(crypto).toBeChecked();
    await tabTo(change);
    await page.keyboard.press('Enter');
    const bradford = page.getByRole('radio', { name: 'Sheikh Joe Bradford' });
    await tabTo(bradford);
    await page.keyboard.press('ArrowDown', { delay: 100 });
    await expect(page.getByRole('radio', { name: 'Imam Tahir Anwar' })).toBeChecked();
});

test('the results open on the amount, and show how it was worked out', async ({ page }) => {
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
    await expect(page.getByTestId('worked-out').locator('dd')).toHaveText(['$62,000', '$6,000', '$0', '$5,000', '$73,000', '$500', '$500', '$72,500']);
    await page.getByRole('button', { name: 'Edit amounts' }).click();
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('62,000');
});
