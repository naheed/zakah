/** Steps shared by the tests that walk through the calculator. */

import { createCipheriv } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export async function startWizard(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByTestId('start-calculating-button').click();
    await expectStep(page, 'What do you have?');
}

/** Waits for the page with this title. */
export async function expectStep(page: Page, title: string): Promise<void> {
    await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible({ timeout: 15000 });
}

export async function clickNext(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

export async function clickBack(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Back', exact: true }).click();
}

/** Ticks or unticks something on the first page. */
export async function tick(page: Page, name: string, isTicked = true): Promise<void> {
    await page.getByRole('checkbox', { name, exact: true }).setChecked(isTicked);
}

/** Chooses a method on the first page. */
export async function chooseMethodology(page: Page, madhab: string): Promise<void> {
    await page.getByRole('button', { name: 'Change', exact: true }).click();
    await page.locator(`label[for="${madhab}"]`).click();
}

/** The report's Zakat amount, once it has finished counting up. */
export async function expectZakatDue(page: Page, amount: string): Promise<void> {
    await expect(page.getByTestId('zakat-due-amount')).toHaveText(amount, { timeout: 20000 });
}

/** The key of every report link in these tests. The function that answers with it is in fixtures.ts. */
export const LINK_KEY = Buffer.alloc(32, 7);
export const LINK_POINT = 'A'.repeat(43);

function encryptReport(formData: Record<string, unknown>): string {
    const cipher = createCipheriv('aes-256-gcm', LINK_KEY, Buffer.alloc(12));
    return Buffer.concat([cipher.update(JSON.stringify(formData)), cipher.final(), cipher.getAuthTag()]).toString('base64url');
}

/** A link like the ones ChatGPT and Claude give people, which opens a finished report. */
export const reportLink = (formData: Record<string, unknown>, utm = '&utm_source=chatgpt&utm_medium=widget') =>
    `/?data=1${utm}#data=20261226.${LINK_POINT}.${encryptReport(formData)}`;

/** A report from a link is saved only when the person asks. */
export async function saveReport(page: Page): Promise<void> {
    const save = page.getByRole('button', { name: 'Save report' });
    await save.click({ timeout: 20000 });
    await expect(save).toHaveCount(0);
}
