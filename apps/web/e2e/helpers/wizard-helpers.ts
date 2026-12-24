/** Steps shared by the tests that walk through the calculator. */

import { expect, type Page } from '@playwright/test';

export async function startWizard(page: Page): Promise<void> {
    await page.goto('/');
    await page.getByTestId('start-calculating-button').click();
    await expectStep(page, 'Personalize Your Calculation');
}

/** Waits for the step with this heading. Steps cross-fade, so the old one can still be on the page. */
export async function expectStep(page: Page, heading: string): Promise<void> {
    await expect(page.getByText(heading, { exact: true }).filter({ visible: true }).first()).toBeVisible({ timeout: 15000 });
}

export async function clickNext(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Continue', exact: true }).click();
}

export async function clickBack(page: Page): Promise<void> {
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
}

export async function chooseMethodology(page: Page, madhab: string): Promise<void> {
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
