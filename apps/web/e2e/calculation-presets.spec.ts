/**
 * One full walk through the calculator for each methodology. The rules themselves are tested in
 * packages/core; this checks that what a person types reaches the report.
 */

import { expect, test } from './fixtures';
import { chooseMethodology, clickBack, clickNext, expectStep, expectZakatDue, startWizard, tick } from './helpers/wizard-helpers';

/** Zakat on $20,000 cash, $5,000 investment gold and $10,000 stocks, with $2,000 on a credit card. */
const ZAKAT_DUE = {
    bradford: '$650',    // 30% of the stocks
    hanafi: '$638',      // 25% of the stocks: $637.50
    shafii: '$875',      // debts are not deducted
    maliki: '$575',      // stocks count once, when sold
    hanbali: '$650',     // 30% of the stocks
    amja: '$575',        // stocks are not counted
    tahir_anwar: '$825',
    qaradawi: '$650',    // 30% of the stocks
    uk_nzf: '$638',      // 25% of the stocks: $637.50
    nzf_australia: '$575', // stocks are not counted
};

for (const [madhab, zakatDue] of Object.entries(ZAKAT_DUE)) {
    test(`${madhab}: amounts typed in the calculator reach the report`, async ({ page }) => {
        test.setTimeout(60000);
        await startWizard(page);
        await tick(page, 'Investments');
        await tick(page, 'Gold and silver');
        await chooseMethodology(page, madhab);
        await clickNext(page);

        await expectStep(page, 'Cash and bank accounts');
        await page.getByTestId('checking-accounts-input').fill('20000');
        await clickNext(page);

        await expectStep(page, 'Investments');
        // These leave long-term stocks out, so they only ask for them to compare methods
        if (['amja', 'maliki', 'nzf_australia'].includes(madhab)) await page.getByRole('button', { name: 'Enter anyway' }).click();
        await page.getByTestId('passive-investments-value-input').fill('10000');
        await clickNext(page);

        await expectStep(page, 'Gold and silver');
        await page.getByRole('tab', { name: 'By value' }).click();
        await page.getByTestId('gold-investment-input').fill('5000');
        await clickNext(page);

        await expectStep(page, 'What you owe');
        if (madhab === 'shafii') await page.getByRole('button', { name: 'Enter anyway' }).click();
        await page.getByTestId('credit-card-debt-input').fill('2000');
        await clickNext(page);
        await expectZakatDue(page, zakatDue);
    });
}

test('someone with only cash gets to the result in four taps', async ({ page }) => {
    await startWizard(page); // the first tap
    await clickNext(page);
    const firstBox = page.getByTestId('checking-accounts-input');
    await expect(firstBox).toBeInViewport({ ratio: 1 }); // without scrolling, on a phone too
    await firstBox.fill('40000');
    await expect(page.getByTestId('counts-so-far')).toHaveText('$40,000');
    await clickNext(page);
    await expectStep(page, 'What you owe');
    await clickNext(page);
    await expectZakatDue(page, '$1,000');
});

test('the last page offers what was not ticked, and adding it opens its page', async ({ page }) => {
    await startWizard(page);
    await clickNext(page);
    await page.getByTestId('checking-accounts-input').fill('20000');
    await clickNext(page);
    await expectStep(page, 'What you owe');
    await expect(page.getByRole('button', { name: 'Add Cash and bank accounts' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Add Crypto' }).click();
    await expectStep(page, 'Crypto');
    await page.getByTestId('crypto-currency-input').fill('20000');
    await clickNext(page);
    await expectStep(page, 'What you owe');
    await expect(page.getByRole('button', { name: 'Add Crypto' })).toHaveCount(0);
    await clickNext(page);
    await expectZakatDue(page, '$1,000');
});

test('unticking something clears its amounts, and Undo brings them back', async ({ page }) => {
    await startWizard(page);
    await clickNext(page);
    await page.getByTestId('checking-accounts-input').fill('20000');
    await clickBack(page);
    await tick(page, 'Cash and bank accounts', false);
    await expect(page.getByText('We removed the amounts under Cash and bank accounts.')).toBeVisible();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByRole('checkbox', { name: 'Cash and bank accounts' })).toBeChecked();
    await clickNext(page);
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('20,000');
});

test('Quick Estimate goes from one page of totals to the report', async ({ page }) => {
    await startWizard(page);
    await page.getByRole('button', { name: 'Quick estimate' }).click();
    await expectStep(page, 'Quick estimate');
    await page.getByTestId('simple-cash-input').fill('40000');
    await expect(page.getByTestId('counts-so-far')).toHaveText('$40,000');
    await clickNext(page);
    await expectZakatDue(page, '$1,000');
});

test('going back and reloading keep what was entered', async ({ page }) => {
    await startWizard(page);
    await tick(page, 'Investments');
    await chooseMethodology(page, 'shafii');
    await clickNext(page);
    await expectStep(page, 'Cash and bank accounts');

    await clickBack(page);
    await expectStep(page, 'What do you have?');
    await expect(page.getByText("Method: Shafi'i")).toBeVisible();
    await clickNext(page);

    await page.getByTestId('checking-accounts-input').fill('12345');
    await clickNext(page);
    await expect(page.getByTestId('passive-investments-value-input')).toBeVisible();
    await clickBack(page);
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');

    await page.waitForTimeout(1000); // saved shortly after typing
    await page.goto('/?step=liquid-assets');
    await expect(page.getByTestId('checking-accounts-input')).toHaveValue('12,345');
});
