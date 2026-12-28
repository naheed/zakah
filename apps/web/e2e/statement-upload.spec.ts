/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { clickBack, clickNext, expectStep, reportLink, startWizard, tick, saveReport } from './helpers/wizard-helpers';

/** What the reader answers for a made-up statement. */
const STATEMENT = {
    success: true, summary: 'Sample', documentDate: new Date().toISOString().split('T')[0],
    institutionName: 'Marigold Brokerage', accountName: 'Individual', accountId: '4417', accountType: 'BROKERAGE',
    lineItems: [
        { description: 'Cash sweep', amount: 3150, inferredCategory: 'CASH_SAVINGS', confidence: 0.98 },
        { description: 'VTI', amount: 37200, inferredCategory: 'INVESTMENT_STOCK', confidence: 0.99 },
        { description: 'BND', amount: 15000, inferredCategory: 'INVESTMENT_BOND', confidence: 0.95 },
    ],
};
const file = { name: 'statement.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7 made up') };

async function answerWith(page: Page, status: number, json: unknown) {
    await page.route('**/functions/v1/parse-financial-document', route => route.fulfill({
        status, json, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    }));
}
async function choose(page: Page, files = [file]) {
    const open = page.getByRole('button', { name: 'Fill in from a statement or bank' });
    if (await open.isVisible()) await open.click();
    await page.locator('input[type=file]').setInputFiles(files);
}
const box = (page: Page, name: string) => page.getByRole('textbox', { name, exact: true });

async function openInvestments(page: Page) {
    await startWizard(page);
    await tick(page, 'Investments');
    await clickNext(page);
    await clickNext(page);
    await expectStep(page, 'Investments');
}

test('a statement counts once when it is read again, and not at all when it is removed', async ({ page }) => {
    await answerWith(page, 200, STATEMENT);
    await openInvestments(page);
    await box(page, 'Shares and funds you keep long term').fill('800');

    const added = 'Added $52,200 to Investments and $3,150 to Cash and bank accounts.';
    for (const message of [added, `${added} This replaces what we had from the same account.`]) {
        await choose(page);
        await page.getByRole('button', { name: 'Save these amounts' }).click();
        await expect(page.getByRole('status').filter({ hasText: 'Added' })).toHaveText(message);
        await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('38,000');
        await expect(box(page, 'Bonds and bond funds')).toHaveValue('15,000');
    }

    // A correction takes the place of what was read before
    await choose(page);
    await page.getByRole('button', { name: 'Change VTI' }).click();
    await page.getByLabel('Amount of VTI').fill('30000');
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('30,800');

    await clickBack(page);
    await expect(box(page, 'Savings accounts')).toHaveValue('3,150');
    await page.getByRole('button', { name: 'Remove Marigold Brokerage and its amounts' }).click();
    await expect(box(page, 'Savings accounts')).toHaveValue('');
    await clickNext(page);
    await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('800');
    await expect(box(page, 'Bonds and bond funds')).toHaveValue('');
});

test('says why a statement could not be read', async ({ page }) => {
    await answerWith(page, 422, { error: 'Please try a clearer image or PDF.' });
    await openInvestments(page);
    await choose(page);
    await expect(page.getByRole('alert')).toHaveText('statement.pdf: Please try a clearer image or PDF.');
});

test('a saved report does not take over the statements of the calculation before it', async ({ page }) => {
    await page.goto(reportLink({ passiveInvestmentsValue: 40000, hasInvestments: true }));
    await saveReport(page);
    await page.waitForFunction(() => localStorage.getItem('zakat-guest-history'));

    await answerWith(page, 200, STATEMENT);
    await page.waitForTimeout(500); // saved shortly after
    await page.goto('/?step=investments');
    await expectStep(page, 'Investments');
    await choose(page);
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    const remove = page.getByRole('button', { name: /^Remove .* and its amounts$/ });
    await expect(remove).toBeVisible();
    await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('77,200');
    await page.waitForTimeout(500);

    await page.goto('/calculations');
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click({ timeout: 5000 }).catch(() => {});
    await page.getByText(/^\$[\d,]+$/).first().click();
    await expect(page).toHaveURL(/step=results/);
    await page.waitForTimeout(500);
    await page.goto('/?step=investments');
    await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('40,000');
    await expect(remove).toHaveCount(0);
});

test('several statements on the first page fill in the topics they have amounts for', async ({ page }) => {
    const checking = {
        ...STATEMENT, institutionName: 'First Bank', accountName: 'Checking', accountId: '9001', accountType: 'CHECKING',
        lineItems: [{ description: 'Balance', amount: 2000, inferredCategory: 'CASH_CHECKING', confidence: 0.99 }],
    };
    const answers = [STATEMENT, checking];
    await page.route('**/functions/v1/parse-financial-document', route => route.fulfill({
        json: answers.shift(), headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    }));
    await startWizard(page);
    await page.getByRole('button', { name: 'Have statements? We can fill this in for you' }).click();
    await choose(page, [file, { ...file, name: 'bank.pdf' }]);
    await expect(page.getByText('1 more to check after this one.')).toBeVisible();
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    await expect(page.getByRole('checkbox', { name: 'Investments', exact: true })).toBeChecked();
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Added' })).toHaveText('Added $2,000 to Cash and bank accounts.');
    await expect(page.getByRole('button', { name: /and its amounts$/ })).toHaveCount(2);

    await clickNext(page);
    await expect(box(page, 'Checking accounts')).toHaveValue('2,000');
    await expect(box(page, 'Savings accounts')).toHaveValue('3,150');
});

test('a statement in pounds is not added to a calculation in dollars as it is', async ({ page }) => {
    await answerWith(page, 200, { ...STATEMENT, currency: 'GBP', lineItems: [STATEMENT.lineItems[1]] });
    await openInvestments(page);
    await choose(page);
    await expect(page.getByRole('alert')).toHaveText("This statement is in pounds. We don't convert amounts, so enter each one below in dollars.");
    await page.getByLabel('Amount of VTI').fill('50000');
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    await expect(box(page, 'Shares and funds you keep long term')).toHaveValue('50,000');
});

test('a UK pension statement fills in its types of fund', async ({ page }) => {
    await answerWith(page, 200, {
        ...STATEMENT, institutionName: 'Marigold Pensions', accountType: 'PENSION', currency: 'GBP',
        lineItems: [
            { description: 'Lifestyle fund', amount: 30000, inferredCategory: 'PENSION_MIXED', confidence: 0.95 },
            { description: 'Global shares', amount: 10000, inferredCategory: 'PENSION_EQUITY', confidence: 0.95 },
        ],
    });
    await page.goto(reportLink({ hasRetirement: true, madhab: 'uk_nzf', currency: 'GBP' }));
    await page.waitForFunction(() => localStorage.getItem('zakat-calculator-data'));
    await page.goto('/?step=retirement');
    await page.getByRole('button', { name: 'Fill in from a statement', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles([file]);
    await expect(page.getByText('Pension: mix of shares and bonds')).toBeVisible();
    await page.getByRole('button', { name: 'Save these amounts' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Added' })).toHaveText('Added £40,000 to Pensions.');
    await expect(page.getByTestId('pension-mixed')).toHaveValue('30,000');
    await expect(page.getByTestId('pension-equity')).toHaveValue('10,000');

    await page.goto('/?step=setup');
    await expect(page.getByRole('button', { name: 'Have statements? We can fill this in for you' })).toBeVisible();
});
