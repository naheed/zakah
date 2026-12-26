/** The result page: the amount, how it was worked out, other methods and the files to keep. */

import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { expectZakatDue, reportLink } from './helpers/wizard-helpers';

const amounts = {
    madhab: 'bradford', checkingAccounts: 62000, interestEarned: 40, passiveInvestmentsValue: 20000, goldJewelryValue: 5000,
    hasPreciousMetals: true, monthlyMortgage: 500, fourOhOneKVestedBalance: 80000,
};

test('the amount and how it was worked out fit on two phone screens', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'This is about phones');
    await page.setViewportSize({ width: 393, height: 851 });
    await page.goto(reportLink(amounts));
    await expectZakatDue(page, '$1,813');
    const { y, height } = (await page.getByTestId('worked-out').boundingBox())!;
    expect(y + height).toBeLessThanOrEqual(2 * 851);
});

test('choosing another method shows the amount that the comparison promised', async ({ page }) => {
    await page.goto(reportLink(amounts));
    await expectZakatDue(page, '$1,813');
    await page.getByRole('button', { name: 'Compare methods' }).click();
    const hanafi = page.getByRole('radio', { name: /^Hanafi/ });
    const promised = (await page.locator('label', { has: hanafi }).textContent())!.match(/\$[\d,]+/)![0];
    expect(promised).not.toBe('$1,813');
    await hanafi.click();
    await expectZakatDue(page, promised);
});

test('a $0 caused by debts shows its conditions before and after switching method', async ({ page }) => {
    await page.goto(reportLink({ madhab: 'bradford', checkingAccounts: 12000, monthlyMortgage: 1000 }));
    await expectZakatDue(page, '$275');
    await expect(page.getByTestId('debt-conditions')).toHaveCount(0);
    await page.getByRole('button', { name: 'Compare methods' }).click();
    for (const [name, condition] of [[/^Maliki/, 'beyond your needs'], [/^UK/, 'hard to afford']] as const) {
        const method = page.getByRole('radio', { name });
        await expect(page.locator('label', { has: method })).toContainText(condition);
        await method.click();
        await expectZakatDue(page, '$0');
        await expect(page.getByTestId('debt-conditions')).toContainText(condition);
        await expect(page.getByTestId('zakat-formula')).toContainText('uses up all of the $12,000 that counts');
    }
});

test('the PDF can be downloaded', async ({ page }) => {
    await page.goto(reportLink(amounts));
    await expectZakatDue(page, '$1,813');
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download report' }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toMatch(/^ZakatReport-\d{4}-\d\d-\d\d\.pdf$/);
    expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-');
});
