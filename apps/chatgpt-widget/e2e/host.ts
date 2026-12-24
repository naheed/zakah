// AGPL-3.0-or-later
// A simulated MCP Apps host shared by the browser suites. It is not ChatGPT.
import { expect, type FrameLocator, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { initialize } from './synthetic.mjs';

const origin = 'https://widget.test';
type Rpc = { method: string; id?: number; params: Record<string, unknown> };
declare global {
    interface Window { calls: Rpc[] }
}

// Serve the actual built HTML from memory. No real user data, reports or network calls.
export async function mount(page: Page, html: string, theme: 'light' | 'dark', expansion: 'none' | 'accept' | 'deny' = 'none', variables?: Record<string, string>) {
    const init = initialize('', theme);
    if (variables) Object.assign(init.hostContext, { styles: { variables } });
    if (expansion !== 'none') init.hostContext.availableDisplayModes.push('fullscreen');
    await page.route('**/*', async route => {
        const url = route.request().url();
        if (url === origin + '/frame') return route.fulfill({ contentType: 'text/html', body: html });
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

export async function send(page: Page, params: unknown, method = 'ui/notifications/tool-result') {
    await page.evaluate(({params, method}) => {
        document.querySelector('iframe')!.contentWindow!.postMessage({
            jsonrpc: '2.0', method, params,
        }, location.origin);
    }, {params, method});
}

export async function audit(page: Page) {
    const body = page.frameLocator('iframe').locator('body');
    await expect.poll(() => body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    const audit = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa','wcag21a','wcag21aa']).analyze();
    expect(audit.violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([]);
}

export type Mount = (page: Page, theme: 'light' | 'dark', expansion?: 'none' | 'accept' | 'deny') => Promise<FrameLocator>;
