import { expect, test } from './fixtures';
import { reportLink, startWizard } from './helpers/wizard-helpers';

test('the calculator says where data is kept', async ({ page }) => {
    await startWizard(page);
    await page.getByRole('button', { name: 'On this device' }).filter({ visible: true }).first().click();
    await expect(page.getByText('Your data is on this device')).toBeVisible();
    await page.getByRole('button', { name: /Got it/i }).click();
    await expect(page.getByText('Your data is on this device')).toHaveCount(0);
});

test('a link followed from far down a page opens the next page at the top', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('footer a[href="/privacy"]').first();
    await link.scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await link.click();
    await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test('an unknown address shows the not-found page', async ({ page }) => {
    await page.goto('/calculator');
    await expect(page.getByRole('heading', { name: "This page doesn't exist" })).toBeVisible();
});

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    for (const [path, title, text] of [
        ['/privacy', 'Privacy Policy', 'A session expires 30 minutes after its last change'],
        ['/terms', 'Terms of Service', 'AI Assistant Integration (ChatGPT and Claude)'],
        ['/about', 'About', 'Zakat is worship.'],
    ]) {
        test(`${path} shows its full text`, async ({ page }) => {
            await page.goto(path);
            await expect(page).toHaveTitle(`${title} | ZakatFlow`);
            await expect(page.getByText(text).filter({ visible: true }).first()).toBeVisible();
            expect(await page.content()).not.toMatch(/opacity:\s*0[;"]/);
            await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `https://zakatflow.org${path}`);
        });
    }
});

test('a prerendered page still works as part of the app', async ({ page }) => {
    await page.goto('/privacy');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('meta[name="description"]')).toHaveCount(1);
    await page.locator('header').getByRole('link', { name: 'ZakatFlow' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1').first()).toBeVisible();
});

test('a link to a section opens at that section', async ({ page }) => {
    await page.goto('/privacy#chatgpt');
    await expect(page.getByRole('heading', { name: /AI Assistants & MCP Server/ })).toBeInViewport();
});

test('the .html address of a prerendered page opens the page', async ({ page }) => {
    await page.goto('/privacy.html');
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { name: 'Privacy Policy' })).toBeVisible();
});

test('the usage counts get rounded totals, the method, the country and the nisab, and no exact amount', async ({ page }) => {
    const counting = page.waitForRequest(/track-zakat-calculation/);
    // Without the mark of an assistant, which would have counted the estimate itself
    await page.goto(reportLink({ checkingAccounts: 987654, madhab: 'hanafi' }, ''));
    const body = (await counting).postDataJSON();
    expect(body).toEqual({ sessionHash: expect.stringMatching(/^[0-9a-f]{64}$/), totalAssets: 988000, zakatDue: 24700, methodology: 'hanafi', country: 'us', isAboveNisab: true });
});

test('analytics never learns the method or the amounts, and Plaid is not loaded before someone links a bank', async ({ page }) => {
    // Without a Google Analytics ID, as here, the app logs each event instead of sending it
    const events: string[] = [];
    const plaid: string[] = [];
    page.on('console', message => { if (message.text().startsWith('[Analytics]')) events.push(message.text()); });
    page.on('request', request => { if (/(^|\.)plaid\.com$/.test(new URL(request.url()).hostname)) plaid.push(request.url()); });

    await page.goto('/?methodology=hanafi&utm_source=claude');
    await expect.poll(() => events.join()).toContain('deep_link_landed');
    await page.goto('/methodology?methodology=hanafi&compare=shafii');
    await expect.poll(() => events.join()).toContain('Page View: /methodology');
    await page.goto(reportLink({ checkingAccounts: 987654, madhab: 'hanafi' }));
    await expect.poll(() => events.join()).toContain('calculation_complete');
    for (const [button, event] of [['Download as a spreadsheet', 'export_csv'], ['Download report', 'export_pdf']]) {
        await page.getByRole('button', { name: button }).click();
        await expect.poll(() => events.join()).toContain(event);
    }

    expect(events.join('\n')).toContain('utm_source=claude');
    expect(events.join('\n')).not.toMatch(/hanafi|shafi|madhab|nisab|silver|lunar|tier|987|24,?691|\$/i);
    expect(plaid).toEqual([]);
});
