// AGPL-3.0-or-later
// Layout, focus and announcement checks for every card in the built widget.
import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import { audit, mount as mountHtml, send, type Mount } from './host';
import { serverFixtures } from './server-fixtures.mjs';
import { claudeStyles, comparison, estimate, expired, result, session, tied } from './synthetic.mjs';

let server: Awaited<ReturnType<typeof serverFixtures>>;
test.beforeAll(async () => { server = await serverFixtures(); });
const mount: Mount = (page, theme, expansion) => mountHtml(page, server.html, theme, expansion);

const large = 987_654_321_012.34;
const longName = 'A very long methodology name for layout testing ';
const cards = {
    estimate: result({ ...estimate, methodology: longName, totalAssets: large, totalLiabilities: large,
        netZakatableWealth: large, zakatDue: large }),
    correction: result({ ...estimate, methodology: longName, zakatDue: large, change: {
        verified: true, previousZakatDue: large - 700, zakatChange: 700,
        changed: [`$987,654,321,012.34 moved from ${longName} to ${longName}`, 'Gold and silver prices were updated'],
        notes: ['More than one thing changed, so the difference does not come from any single change.'] } }),
    comparison: result({ type: 'comparison', comparisons: tied.comparisons.map((row, i) => ({
        ...row, methodologyName: longName + i, netZakatableWealth: large, zakatDue: large + i })) }),
    session: result({ ...session, methodology: longName, runningZakat: large,
        assets: ['cash', 'gold', 'silver', 'stocks', 'retirement', 'loans'].map(type => ({ type, amount: large })) }),
    details: result({ ...session, runningZakat: large, details: [
        { field: 'roth_ira_contributions', label: 'Roth IRA Contributions', kind: 'asset', unit: 'usd', value: large },
        { field: 'gold_grams', label: 'Gold Investment', kind: 'asset', unit: 'grams', value: 100 },
        { field: 'monthly_mortgage', label: 'Mortgage payment', kind: 'deduction', unit: 'usd_per_month', value: large },
    ] }),
    handoff: result({ ...session, provisional: true, handoff: { amounts: {
        roth_ira_contributions: large, active_trading: large, gold_grams: 100 } } }),
};

/** Text drawn outside the frame or cut off by a clipping ancestor, and any element that scrolls internally. */
async function layoutProblems(page: Page) {
    const frame = page.frames().find(f => f.url().endsWith('/frame'))!;
    return frame.evaluate(() => {
        const problems: string[] = [];
        const root = document.documentElement;
        if (root.scrollHeight > window.innerHeight + 1) problems.push('the frame scrolls vertically');
        for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
            if (el.closest('.sr-only')) continue;
            const overflow = getComputedStyle(el);
            if (/auto|scroll/.test(overflow.overflowX + overflow.overflowY) &&
                (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)) {
                problems.push('scrolls: ' + el.className);
            }
        }
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const parent = walker.currentNode.parentElement!;
            if (!walker.currentNode.textContent!.trim() || parent.closest('.sr-only, script, style, option')) continue;
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            for (const box of range.getClientRects()) {
                let clipped = box.left < -1 || box.right > window.innerWidth + 1;
                for (let el: HTMLElement | null = parent; el && el !== document.body; el = el.parentElement) {
                    const edge = el.getBoundingClientRect();
                    if (getComputedStyle(el).overflow !== 'visible' &&
                        (box.right > edge.right + 1 || box.bottom > edge.bottom + 1)) clipped = true;
                }
                if (clipped) problems.push('clipped: ' + walker.currentNode.textContent);
            }
        }
        return problems;
    });
}

test('expanded review keeps every state readable, accessible and in place', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    const toggle = ui.getByRole('button', { name: 'Review inputs' });
    const content = server.review.structuredContent as { review: { inputs: { value: number }[] } };
    const oversized = result({ ...content, methodology: longName, review: { ...content.review,
        inputs: content.review.inputs.map(input => ({ ...input, value: input.value && large })) } });
    await send(page, server.review);
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveCSS('outline-style', 'solid');
    await expect(ui.getByText('100 g', { exact: true })).toBeVisible();
    const original = page.viewportSize()!;
    for (const payload of [server.review, oversized]) {
        await send(page, payload);
        for (const width of [original.width, 1024, 375, 320]) {
            await page.setViewportSize({ ...original, width });
            await expect.poll(() => layoutProblems(page), { message: `at ${width}px` }).toEqual([]);
        }
        await audit(page);
    }
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(ui.getByText('Excluded by this method')).toBeHidden();
    // Expanding is local. It must not post to the chat or open the report.
    expect(await page.evaluate(() => window.calls.filter(c => /message|open-link|tools/.test(c.method)))).toEqual([]);
});

test('review works with only the standard bridge and Claude colors', async ({ page, colorScheme }) => {
    const theme = colorScheme === 'dark' ? 'dark' : 'light';
    const ui = await mountHtml(page, server.html, theme, 'none', claudeStyles[theme]);
    await send(page, server.review);
    await expect(ui.locator('.zf-card')).toHaveCSS('background-color', theme === 'dark' ? 'rgb(48, 48, 46)' : 'rgb(255, 255, 255)');
    const toggle = ui.getByRole('button', { name: 'Review inputs' });
    expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await toggle.click();
    await expect(ui.getByText('Excluded by this method')).toBeVisible();
    await expect.poll(() => layoutProblems(page)).toEqual([]);
    await audit(page);
    // The test host has no window.openai, so a follow-up must go through ui/message.
    await ui.getByRole('button', { name: 'Edit inputs' }).click();
    await expect.poll(() => page.evaluate(() => window.calls.filter(c => c.method === 'ui/message').length)).toBe(1);
});

const text = (ui: FrameLocator) => ui.locator('.zf-card').innerText();

for (const [name, payload] of Object.entries(cards)) {
    test(`${name} card keeps large amounts and long names readable when resized`, async ({ page, colorScheme }) => {
        const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
        await send(page, payload);
        await expect(ui.getByText('$987,654,321,012.34').first()).toBeVisible();
        const original = page.viewportSize()!;
        const before = await text(ui);
        for (const width of [original.width, 1024, 320, original.width]) {
            await page.setViewportSize({ ...original, width });
            await expect.poll(() => layoutProblems(page), { message: `at ${width}px` }).toEqual([]);
            expect((await text(ui)).replace(/\s+/g, ' ')).toBe(before.replace(/\s+/g, ' '));
        }
        await audit(page);
    });
}

test('activating a button from the keyboard keeps focus on it', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, result(estimate));
    const compare = ui.getByRole('button', { name: 'Compare methods' });
    await compare.focus();
    await page.keyboard.press('Enter');
    await expect(ui.getByText(/Request sent/)).toBeVisible();
    await expect(compare).toBeFocused();
});

test('every control is reachable in reading order with a visible focus ring', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    for (const [payload, names] of [
        [result(estimate), ['Compare methods', 'Edit inputs', /Open report/]],
        [result(comparison), [/Compare with/, 'Explain in chat']],
        [result(session), ['Finish estimate', 'Edit session']],
        [result({ ...session, handoff: { amounts: { crypto: 5000 } } }), ['Continue to full estimate', 'Edit session']],
    ] as const) {
        await send(page, payload);
        const controls = ui.locator('a[href], button, select');
        await expect(controls).toHaveCount(names.length);
        // Two cards can have the same number of controls, so wait for this card before moving focus.
        await expect(controls.first()).toHaveAccessibleName(names[0]);
        await controls.first().focus();
        for (const [index, name] of names.entries()) {
            if (index) await page.keyboard.press('Tab');
            const control = controls.nth(index);
            await expect(control).toBeFocused();
            await expect(control).toHaveAccessibleName(name);
            await expect(control).toHaveCSS('outline-style', 'solid');
            await expect(control).toHaveCSS('outline-width', '2px');
        }
    }
});

test('a persistent live region announces each new state', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    // Assistive technology reads changes to a region that already exists, so it must never be replaced.
    const region = ui.getByRole('status').first();
    const node = await region.elementHandle();
    const announced = () => node!.evaluate(el => el.isConnected ? el.textContent : 'region was replaced');
    await expect.poll(announced).toBe('Waiting for results…');
    await send(page, result(estimate));
    await expect.poll(announced).toMatch(/\$850\.00/);
    // A correction can arrive without a loading event in between.
    await send(page, result({ ...estimate, zakatDue: 1550 }));
    await expect.poll(announced).toMatch(/\$1,550\.00/);
    await send(page, result(comparison));
    await expect.poll(announced).toMatch(/2 methods/);
    await send(page, { arguments: {} }, 'ui/notifications/tool-input');
    await expect.poll(announced).toBe('Waiting for results…');
    await expect(ui.locator('body')).not.toContainText('$');
    await send(page, result(session));
    await expect.poll(announced).toMatch(/balances/i);
    await send(page, expired);
    await expect(ui.getByRole('alert')).toContainText('Start a new session');
    await expect.poll(announced).toBe('');
});

test('unknown payloads and cancelled calls clear the previous amounts', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    for (const [params, method] of [
        [result({ type: 'something_new', zakatDue: 5 })],
        [{ content: [] }],
        [{ reason: 'user' }, 'ui/notifications/tool-cancelled'],
    ] as const) {
        await send(page, result(estimate));
        await expect(ui.getByText('$850.00', { exact: true })).toBeVisible();
        await send(page, params, method);
        await expect(ui.getByRole('alert')).toBeVisible();
        await expect(ui.locator('body')).not.toContainText('850');
        await audit(page);
    }
});

test('motion follows the user preference', async ({ page, colorScheme }) => {
    const ui = await mount(page, colorScheme === 'dark' ? 'dark' : 'light');
    await send(page, result(estimate));
    const card = ui.locator('.zf-card');
    const button = ui.getByRole('button', { name: 'Compare methods' });
    await expect(card).toHaveCSS('animation-name', 'none');
    await expect(button).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(card).toHaveCSS('animation-name', 'fadeIn');
});
