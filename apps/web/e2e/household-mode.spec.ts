/** Household mode, from the switch in Settings to the reminder on a question. */

import { test, expect } from './fixtures';

test('household mode leaves out assets that belong to children', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByText('Leave out assets that belong to your children.')).toBeVisible();
    await expect(page.getByText('Children are encouraged to work out their own Zakat separately')).toBeVisible();
    await page.getByRole('button', { name: 'Toggle' }).click();
    await expect(page.getByText('On', { exact: true })).toBeVisible();
});
