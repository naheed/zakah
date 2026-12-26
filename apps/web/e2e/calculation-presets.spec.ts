/**
 * One full walk through the calculator for each methodology. The rules themselves are tested in
 * packages/core; this checks that what a person types reaches the report.
 */

import { expect, test } from './fixtures';
import { chooseMethodology, clickBack, clickNext, expectStep, expectZakatDue, startWizard } from './helpers/wizard-helpers';

/** Zakat on $20,000 cash, $5,000 investment gold and $10,000 stocks, with $2,000 on a credit card. */
const ZAKAT_DUE = {
    bradford: '$650',    // 30% of the stocks
    hanafi: '$825',
    shafii: '$875',      // debts are not deducted
    maliki: '$825',
    hanbali: '$825',
    amja: '$575',        // stocks are not counted
    tahir_anwar: '$825',
    qaradawi: '$650',    // 30% of the stocks
    uk_nzf: '$638',      // 25% of the stocks: $637.50
};

for (const [madhab, zakatDue] of Object.entries(ZAKAT_DUE)) {
    test(`${madhab}: amounts typed in the calculator reach the report`, async ({ page }) => {
        test.setTimeout(60000);
        await startWizard(page);
        await page.getByText('Detailed Breakdown').click();
        await chooseMethodology(page, madhab);
        await clickNext(page);

        await expectStep(page, 'What assets do you have?');
        await page.getByText('Gold & Silver', { exact: true }).click();
        await clickNext(page);

        await expectStep(page, 'What are your liquid assets?');
        await page.getByTestId('checking-accounts-input').fill('20000');
        await clickNext(page);

        await page.getByTestId('passive-investments-value-input').fill('10000');
        await clickNext(page);

        await expect(page.getByTestId('passive-investments-value-input')).toHaveCount(0); // now on Retirement
        await clickNext(page);

        await page.getByText('Enter USD Value').click();
        await page.getByTestId('gold-investment-input').fill('5000');
        await clickNext(page);

        await page.getByTestId('credit-card-debt-input').fill('2000');
        await clickNext(page);
        await expectZakatDue(page, zakatDue);
    });
}

test('Quick Estimate goes from one page of totals to the report', async ({ page }) => {
    await startWizard(page);
    await page.getByText('Quick Estimate').click();
    await clickNext(page);
    await expectStep(page, 'Total Cash & Savings');
    await page.getByRole('textbox').filter({ visible: true }).first().fill('40000');
    await clickNext(page);
    await expectZakatDue(page, '$1,000');
});

test('going back and reloading keep what was entered', async ({ page }) => {
    await startWizard(page);
    await page.getByText('Detailed Breakdown').click();
    await chooseMethodology(page, 'shafii');
    await clickNext(page);
    await expectStep(page, 'What assets do you have?');

    await clickBack(page);
    await expectStep(page, 'Personalize Your Calculation');
    await expect(page.locator('#shafii')).toBeChecked();
    await clickNext(page);
    await expectStep(page, 'What assets do you have?');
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
