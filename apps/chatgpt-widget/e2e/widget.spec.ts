// AGPL-3.0-or-later
import { expect, test } from '@playwright/test';
import { audit, mount as mountHtml, send, type Mount } from './host';
import { serverFixtures } from './server-fixtures.mjs';
import { estimate, comparison, tied, session, expired, result } from './synthetic.mjs';

let server: Awaited<ReturnType<typeof serverFixtures>>;
test.beforeAll(async () => { server = await serverFixtures(); });
const mount: Mount = (page, theme, expansion) => mountHtml(page, server.html, theme, expansion);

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
    // The outlined follow-up button has its own hover color.
    await ui.getByRole('button', {name:/^Why /}).hover();
    await audit(page);
    await send(page, server.nisab);
    await expect(ui.getByText(/612\.36 g silver/)).toBeVisible();
    await audit(page);
});

test('declined fullscreen leaves the inline estimate and chat action available', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light', 'deny');
    await send(page, server.comparison);
    await ui.getByRole('button', {name:'Compare assets'}).click();
    await expect(ui.getByRole('table')).toHaveCount(0);
    await expect(ui.getByText('$875.00', {exact:true})).toBeVisible();
    await ui.getByRole('button', {name:'Why are long-term investments counted differently?'}).click();
    await expect(ui.getByText(/Request sent/)).toBeVisible();
    expect(await page.evaluate(() => window.calls.filter(c => c.method === 'ui/message'))).toHaveLength(1);
});

test('one question follows the reference and sends no amounts', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light', 'accept');
    await send(page, server.comparison);
    const select = ui.getByRole('combobox', {name: /Compare with/});
    const question = ui.getByRole('button', {name: /^Why/});
    const investments = 'Why are long-term investments counted differently?';
    for (const [reference, label] of [
        ['', investments], ['tahir_anwar', investments], ['shafii', 'Why is worn jewelry treated differently?'], ['bradford', investments],
    ]) {
        await select.selectOption(reference);
        await expect(question).toHaveText(label);
        await audit(page);
    }
    await select.selectOption('shafii');
    await ui.getByRole('button', {name:'Compare assets'}).focus();
    await page.keyboard.press('Tab');
    await expect(question).toBeFocused();
    await expect(question).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expect(ui.getByText(/Request sent/)).toBeVisible();
    await expect(question).toBeFocused();
    const calls = await page.evaluate(() => window.calls.filter(c => c.method === 'ui/message' || c.method === 'tools/call'));
    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls[0].params)).toContain('treat worn jewelry differently?');
    expect(JSON.stringify(calls[0].params)).not.toMatch(/\d|\$|http|session/);
});

test('a corrected investment replaces the passive holding and its explanation', async ({page, colorScheme}) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, server.passive);
    await expect(ui.getByText('$850.00', {exact:true})).toBeVisible();
    await expect(ui.getByText(/12,000.00 of .*40,000.00 counted/)).toBeVisible();
    await ui.getByRole('button', {name:'Review inputs'}).click();
    await expect(ui.getByText('$12,000.00 counted', {exact:true})).toBeVisible();
    await send(page, server.trading);
    await expect(ui.getByText('$1,550.00', {exact:true})).toHaveCount(2);
    await expect(ui.getByText(/12,000.00 of .*40,000.00 counted/)).toHaveCount(0);
    // The old total appears once, labeled as the earlier one.
    await expect(ui.locator('dl > div', {hasText: '$850.00'})).toHaveText('Earlier$850.00');
    await expect(ui.getByText('+$700.00', {exact:true})).toBeVisible();
    await expect(ui.getByText('$40,000 moved from Passive stocks to Active trading')).toBeVisible();
    await expect(ui.getByRole('status').first()).toHaveText(/Earlier: \$850\.00\. Difference: \+\$700\.00\./);
    await expect(ui.getByText('Active trading', {exact:true})).toBeVisible();
    await expect(ui.getByText('Passive stocks', {exact:true})).toHaveCount(0);
    await audit(page);
});
