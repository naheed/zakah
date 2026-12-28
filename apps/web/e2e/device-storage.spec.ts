import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const keys = (page: Page) => page.evaluate(() => new Promise<string[]>((resolve, reject) => {
    const open = indexedDB.open('keyval-store');
    open.onupgradeneeded = () => open.result.createObjectStore('keyval');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
        const all = open.result.transaction('keyval').objectStore('keyval').getAllKeys();
        all.onsuccess = () => { open.result.close(); resolve(all.result.map(String)); };
    };
}));

for (const path of ['/calculations', '/assets', '/donations']) {
    test(`a guest opens ${path} without being asked to set anything up`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect.poll(() => keys(page)).toEqual(['zakat-vault-dek']);
        await expect(page.getByRole('dialog')).toHaveCount(0);
    });
}

test('the calculator alone leaves no lasting key', async ({ page }) => {
    await page.goto('/?step=liquid-assets');
    await page.getByTestId('checking-accounts-input').fill('12345');
    await expect.poll(() => page.evaluate(() => localStorage.getItem('zakat-calculator-data'))).not.toBeNull();
    expect(await keys(page)).not.toContain('zakat-vault-dek');
});

test('a calculation survives a reload after a saved page was opened', async ({ page }) => {
    await page.goto('/donations');
    await expect.poll(() => keys(page)).toContain('zakat-vault-dek');
    await page.goto('/?step=liquid-assets');
    const checking = page.getByTestId('checking-accounts-input');
    await checking.fill('12345');
    await checking.blur();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('zakat-calculator-data'))).toMatch(/^vault:/);
    const written = await checking.inputValue();
    // The page saves shortly after typing
    await page.waitForTimeout(500);
    await page.reload();
    await expect(checking).toHaveValue(written);
});

test('a phrase made in Settings opens the data when the browser has lost the key', async ({ page }) => {
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Make a recovery phrase' }).click();
    await page.getByRole('button', { name: 'Show my recovery phrase' }).click();
    const phrase = await page.locator('.select-all').innerText();
    expect(phrase.trim().split(/\s+/)).toHaveLength(12);
    expect(await keys(page)).not.toContain('zakat-vault-wrapped-dek');
    await page.getByRole('button', { name: 'I saved the phrase' }).click();
    await expect(page.getByRole('button', { name: 'Make a new recovery phrase' })).toBeVisible();

    await page.evaluate(() => new Promise<void>(resolve => {
        const open = indexedDB.open('keyval-store');
        open.onsuccess = () => {
            const change = open.result.transaction('keyval', 'readwrite');
            change.objectStore('keyval').delete('zakat-vault-dek');
            change.oncomplete = () => { open.result.close(); resolve(); };
        };
    }));
    await page.goto('/donations');
    const ask = page.getByRole('dialog');
    await ask.getByRole('textbox').first().fill(phrase);
    await ask.getByRole('button', { name: 'Open my data' }).click();
    await expect(ask).toHaveCount(0);
    expect(await keys(page)).toContain('zakat-vault-dek');
});
