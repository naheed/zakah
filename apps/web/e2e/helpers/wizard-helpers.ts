/** Steps shared by the tests that walk through the calculator. */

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

/** A link like the ones ChatGPT and Claude give people, which opens a finished report. */
export function reportLink(formData: Record<string, unknown>): string {
    return `/?data=${encodeURIComponent(Buffer.from(JSON.stringify(formData)).toString('base64'))}&utm_source=chatgpt&utm_medium=widget`;
}
