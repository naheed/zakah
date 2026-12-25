// AGPL-3.0-or-later
// Exercise the actual module embedded in dist/index.html. No dev server or real host required.
// Run after vite build: node --experimental-vm-modules e2e/compiled-smoke.mjs
import { serverFixtures } from './server-fixtures.mjs';
import { SourceTextModule } from 'node:vm';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initialize, estimate, comparison, tied, session, expired, result } from './synthetic.mjs';

const server = await serverFixtures();
const {html} = server;
const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://widget.test/' });
const { window } = dom;
const { document } = window;
const module = document.querySelector('script[type=module]');
assert.ok(module?.textContent, 'Expected the compiled inline module');
assert.equal(document.querySelectorAll('script[src],link[rel=stylesheet]').length, 0);
// Anthropic's directory review rejects a page that it cannot read in full. It allows 2 MB for all pages,
// and four tools show this one, so stay well under a quarter of that.
assert.ok(Buffer.byteLength(html) < 400_000, 'The page is too large: ' + Buffer.byteLength(html));
const longestLine = Math.max(...html.split('\n').map(line => line.length));
assert.ok(longestLine < 1500, 'The page looks minified: longest line is ' + longestLine);
assert.doesNotMatch(html, /\bimport\s*\(|\bimport\s*["'{*]/, 'The page must not load code that it does not contain');
assert.doesNotMatch(html, /\b(eval|atob)\s*\(|new Function\s*\(/, 'The page must not decode or evaluate code');
const payment = /.{0,60}(\bpay\b|payment|paypal|credit.?card|debit.?card|card.?(number|holder)|\bcv[vc]2?\b|\biban\b|checkout|stripe|billing|purchase|donat).{0,60}/i.exec(html);
assert.equal(payment?.[0], undefined, 'The page must not look like it takes payments');
assert.doesNotMatch(html, /<(form|input|iframe)\b/i, 'The page must not contain a form');
assert.doesNotMatch(html, /[A-Za-z0-9+/=]{200,}|data:[\w/+-]+[;,]/, 'The page must not contain encoded data');
const debugOutput = [];
window.console.debug = (...args) => debugOutput.push(args);
const messages = [];
const host = {
    postMessage(message) {
        messages.push(message);
        if (message.id === undefined) return;
        const response = message.method === 'ui/initialize'
            ? initialize(message.params.protocolVersion, 'light') : {};
        queueMicrotask(() => post({ id: message.id, result: response }));
    },
};
Object.defineProperty(window, 'parent', { value: host });
Object.assign(window, {
    TextEncoder, TextDecoder, structuredClone, Request, Response, Headers,
    ResizeObserver: class { observe() {} unobserve() {} disconnect() {} },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
});
function post(message) {
    window.dispatchEvent(new window.MessageEvent('message', {
        source: host, origin: 'https://host.test', data: { jsonrpc: '2.0', ...message }
    }));
}
async function until(check, description) {
    for (let i = 0; i < 100; i++) {
        if (check()) return;
        await delay(15);
    }
    assert.fail(description + ' — ' + document.body.textContent.trim());
}
async function show(params, text) {
    post({ method: 'ui/notifications/tool-result', params });
    await until(() => document.body.textContent.includes(text), 'Expected ' + text);
}
try {
    const widget = new SourceTextModule(module.textContent, { context: dom.getInternalVMContext() });
    await widget.link(() => { throw new Error('Unexpected module dependency'); });
    await widget.evaluate();
    await until(() => messages.some(m => m.method === 'ui/notifications/initialized'), 'Host initialization');
    await show(server.estimate, '$875.00');
    await show(server.passive, '$850.00');
    const review = [...document.querySelectorAll('button')].find(el => el.textContent.startsWith('Review inputs'));
    assert.equal(review?.getAttribute('aria-expanded'), 'false');
    review.click();
    await until(() => review.getAttribute('aria-expanded') === 'true', 'Expanded review');
    assert.match(document.getElementById(review.getAttribute('aria-controls')).textContent, /\$40,000\.00\$12,000\.00 counted/);
    await show(server.trading, 'This replaces the earlier estimate');
    assert.ok(document.body.textContent.includes('+$700.00'));
    await show(server.comparison, 'Why estimates differ');
    await show(server.nisab, '612.36 g silver');
    await show(server.edit, '$1,263.00');
    await show(server.handoff, 'Not in the subtotal yet');
    assert.ok(document.body.textContent.includes('$40,000.00') && document.body.textContent.includes('$1,263.00'));
    await show(server.details, 'Mortgage payment, per month');
    assert.ok(document.body.textContent.includes('100 g') && !document.body.textContent.includes('Not in the subtotal yet'));
    await show(result(estimate), '$850.00');
    assert.ok(document.body.textContent.includes('Anyone with this link'));
    const compare = [...document.querySelectorAll('button')].find(el => el.textContent === 'Compare methods');
    assert.ok(compare);
    compare.click();
    await until(() => messages.some(m => m.method === 'ui/message'), 'Conversation follow-up');
    assert.equal(messages.filter(m => m.method === 'ui/message').length, 1);
    assert.equal(messages.filter(m => m.method === 'ui/open-link').length, 0);
    await show(result(comparison), 'Below gold nisab');
    assert.ok(!document.body.textContent.includes('$850.00'));
    await show(result(tied), 'Same estimate');
    assert.ok(!document.body.textContent.includes('Lowest'));
    await show(result(session), '$625.00');
    assert.ok(document.body.textContent.includes('Silver'));
    await show(expired, 'Start a new session');
    assert.ok(!document.body.textContent.includes('$625.00'));
    await show(result(estimate), '$850.00');
    assert.doesNotMatch(JSON.stringify(debugOutput), /synthetic|structuredContent|reportLink/,
        'The compiled SDK should not emit raw financial inputs or outputs to console.debug');
    console.log('Packaged MCP resource and seven server results passed rendering, simulated MCP handshake, disclosure, follow-up, comparison, tie, session, expiry and recovery.');
} finally {
    window.close();
}
