// AGPL-3.0-or-later
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { serverFixtures } from './server-fixtures.mjs';
import { initialize, estimate, comparison, tied, session, expired, result } from './synthetic.mjs';

let server: Awaited<ReturnType<typeof serverFixtures>>;
test.beforeAll(async () => { server = await serverFixtures(); });
const origin = 'https://widget.test';
type Rpc = { method: string; id?: number; params: Record<string, unknown> };
declare global {
    interface Window { calls: Rpc[] }
}

// Serve the actual built HTML from memory. No real user data, reports or network calls.
async function mount(page: Page, theme: 'light' | 'dark', expansion: 'none' | 'accept' | 'deny' = 'none') {
    const init = initialize('', theme);
    if (expansion !== 'none') init.hostContext.availableDisplayModes.push('fullscreen');
    await page.route('**/*', async route => {
        const url = route.request().url();
        if (url === origin + '/frame') return route.fulfill({ contentType: 'text/html', body: server.html });
        if (url !== origin + '/') return route.abort();
        await route.fulfill({
            contentType: 'text/html',
            body: '<!doctype html><html lang="en"><title>Test host</title><body style="margin:0"><main><iframe title="ZakatFlow" style="width:100%;border:0;display:block"></iframe></main></body></html>',
        });
    });
    await page.goto(origin);
    await page.evaluate(({init, expansion}) => {
        window.calls = [];
        const frame = document.querySelector('iframe')!;
        window.addEventListener('message', ({ source, data }: MessageEvent<Rpc>) => {
            if (source !== frame.contentWindow) return;
            window.calls.push(data);
            if (data.method === 'ui/notifications/size-changed') frame.height = String(data.params.height);
            if (data.id === undefined) return;
            const result = data.method === 'ui/initialize'
                ? { ...init, protocolVersion: data.params.protocolVersion }
                : data.method === 'ui/request-display-mode'
                    ? {mode: expansion === 'accept' ? data.params.mode : 'inline'}
                    : { isError: data.method === 'ui/open-link' };
            frame.contentWindow!.postMessage({ jsonrpc: '2.0', id: data.id, result }, location.origin);
        });
        frame.src = '/frame';
    }, {init, expansion});
    await page.waitForFunction(() => window.calls.some(m => m.method === 'ui/notifications/initialized'));
    return page.frameLocator('iframe');
}

async function send(page: Page, params: unknown) {
    await page.evaluate(payload => {
        document.querySelector('iframe')!.contentWindow!.postMessage({
            jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: payload,
        }, location.origin);
    }, params);
}

async function audit(page: Page) {
    const body = page.frameLocator('iframe').locator('body');
    await expect.poll(() => body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const audit = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
}

test('keyboard actions are single-shot and sensitive report links require an explicit open', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, result(estimate));
    await expect(ui.getByText('$850.00', { exact:true })).toBeVisible();
    const report = ui.getByRole('link', {name:/Open report/});
    await expect(report).toHaveAccessibleDescription(/Anyone with this link/);
    await audit(page);
    const compare = ui.getByRole('button', { name: 'Compare methods' });
    await compare.focus();
    await page.keyboard.press('Enter');
    await expect(ui.getByText(/Request sent/)).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.calls.filter(c => c.method === 'ui/message').length)).toBe(1);
    const outbound = await page.evaluate(() => window.calls.find(c => c.method === 'ui/message'));
    expect(JSON.stringify(outbound)).not.toMatch(/synthetic|reportLink|37000|34000/);
    await expect.poll(() => page.evaluate(() => window.calls.filter(c => c.method === 'ui/open-link').length)).toBe(0);
    await compare.focus();
    await page.keyboard.press('Tab');
    const edit = ui.getByRole('button', {name:'Edit inputs'});
    await expect(edit).toBeFocused();
    await expect(edit).toHaveCSS('outline-style', 'solid');
    await expect(ui.locator('.zf-card')).toHaveCSS('animation-name', 'none');
    await page.keyboard.press('Tab');
    await expect(report).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(ui.getByRole('alert')).toContainText('did not open');
    expect(await page.evaluate(() => window.calls.filter(c => c.method === 'ui/open-link').length)).toBe(1);
    expect(page.context().pages()).toHaveLength(1);
});

test('neutral threshold, tie and partial-failure states fit the host width', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, result(comparison));
    await expect(ui.getByText(/Below gold nisab/)).toBeVisible();
    await expect(ui.getByRole('button', {name:'Compare assets'})).toHaveCount(0);
    await expect(ui.getByRole('button', {name:'Explain in chat'})).toBeVisible();
    await expect(ui.getByText('$0.00',{exact:true})).toBeVisible();
    await audit(page);
    await send(page, result(tied));
    await expect(ui.getByText(/Same estimate across/)).toHaveCount(1);
    await expect(ui.getByText('Lowest')).toHaveCount(0);
    await send(page, result({type:'comparison', comparisons:[
        ...tied.comparisons.slice(0,3),
        {...tied.comparisons[3], methodologyName:'A very long methodology name for layout testing', error:'Unavailable'},
    ]}));
    await expect(ui.getByText('Unavailable', {exact:true})).toBeVisible();
    await expect(ui.getByText(/Same estimate across/)).toHaveCount(0);
    await audit(page);
});

test('corrected balances, expiry and recovery replace earlier values', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, result(session));
    await expect(ui.getByText('$15,000.00', {exact:true})).toBeVisible();
    await expect(ui.getByText('Silver', {exact:true})).toBeVisible();
    await audit(page);
    await send(page, expired);
    await expect(ui.getByRole('alert')).toContainText('Start a new session');
    await expect(ui.getByText(/625\.00/)).toHaveCount(0);
    await send(page, result({...estimate, totalAssets: 400000000, totalLiabilities: 0,
        netZakatableWealth: 400000000, zakatDue: 10000000, reportLink: undefined}));
    await expect(ui.getByText('$10,000,000.00',{exact:true})).toBeVisible();
    await expect(ui.getByRole('link')).toHaveCount(0);
    await audit(page);
});

test('actual MCP comparison keeps the reference and focus across expansion', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light', 'accept');
    await send(page, server.comparison);
    await expect(ui.getByText('Why estimates differ')).toBeVisible();
    const select = ui.getByRole('combobox', {name: /Compare with/});
    await select.selectOption('shafii');
    await expect(ui.getByText('$750.00 less than reference')).toBeVisible();
    const expand = ui.getByRole('button', {name:'Compare assets'});
    await expand.focus();
    await page.keyboard.press('Enter');
    const matrix = ui.getByRole('table', {name:'Amounts counted by each method'});
    await expect(matrix).toBeVisible();
    await expect(matrix.getByText('Excluded', {exact:true}).first()).toBeVisible();
    await expect(matrix.getByText('$875.00', {exact:true})).toBeVisible();
    await audit(page);
    await ui.getByRole('button', {name:'Return to summary'}).click();
    await expect(expand).toBeFocused();
    await expect(select).toHaveValue('shafii');
    await expect(matrix).toHaveCount(0);
    expect(await page.evaluate(() => window.calls.filter(c => c.method === 'tools/call'))).toHaveLength(0);
    const original = server.comparison.structuredContent;
    const comparisons = [...original.comparisons, {methodologyId:'missing', error:'unavailable'}]
        .map((row, index) => ({...row, methodologyName: 'A very long methodology name for layout testing ' + index}));
    await send(page, result({...original, comparisons}));
    await expect(ui.getByText('Unavailable', {exact:true})).toBeVisible();
    await expand.click();
    await expect(matrix).toBeVisible();
    await expect(matrix.getByText('Unavailable', {exact:true}).first()).toBeVisible();
    // Keep the pointer on the active button while axe evaluates the hover colors.
    const back = ui.getByRole('button', {name:'Return to summary'});
    await back.hover();
    await audit(page);
    await back.click();
    await send(page, server.nisab);
    await expect(ui.getByText(/595 g silver/)).toBeVisible();
    await audit(page);
});

test('declined fullscreen leaves the inline estimate and chat action available', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light', 'deny');
    await send(page, server.comparison);
    await ui.getByRole('button', {name:'Compare assets'}).click();
    await expect(ui.getByRole('table')).toHaveCount(0);
    await expect(ui.getByText('$875.00', {exact:true})).toBeVisible();
    await ui.getByRole('button', {name:'Explain in chat'}).click();
    await expect(ui.getByText(/Request sent/)).toBeVisible();
    expect(await page.evaluate(() => window.calls.filter(c => c.method === 'ui/message'))).toHaveLength(1);
});

test('a corrected investment replaces the passive holding and its explanation', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, server.passive);
    await expect(ui.getByText('$850.00', {exact:true})).toBeVisible();
    await expect(ui.getByText(/12,000.00 of .*40,000.00 counted/)).toBeVisible();
    await send(page, server.trading);
    await expect(ui.getByText('$1,550.00', {exact:true})).toBeVisible();
    await expect(ui.getByText(/12,000.00 of .*40,000.00 counted/)).toHaveCount(0);
    await expect(ui.getByText('$850.00', {exact:true})).toHaveCount(0);
    await audit(page);
});
