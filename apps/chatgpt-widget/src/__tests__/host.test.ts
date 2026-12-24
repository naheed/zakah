// AGPL-3.0-or-later
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Host } from '../host';

type Sent = { id?: number; method?: string; params?: Record<string, unknown>; result?: unknown; error?: unknown };
let sent: Sent[];
let host: Host;
const deliver = (data: unknown, source: Window | null = window.parent) =>
    window.dispatchEvent(new MessageEvent('message', { data, source }));
const notify = (method: string, params?: unknown) => deliver({ jsonrpc: '2.0', method, params });
const reply = (method: string, body: object) =>
    deliver({ jsonrpc: '2.0', id: sent.find(m => m.method === method)!.id, ...body });

beforeEach(() => {
    sent = [];
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.spyOn(window.parent, 'postMessage').mockImplementation(((message: Sent) => { sent.push(message); }) as never);
    host = new Host({ name: 'test', version: '1' });
});
afterEach(() => {
    host.close();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});
async function connect(hostContext = {}) {
    const connected = host.connect();
    reply('ui/initialize', { result: { protocolVersion: '2026-01-26', hostContext } });
    await connected;
}

it('completes the handshake before it reports that it is ready', async () => {
    const connected = host.connect();
    expect(sent.map(m => m.method)).toEqual(['ui/initialize']);
    expect(sent[0].params).toEqual({ appInfo: { name: 'test', version: '1' }, appCapabilities: {}, protocolVersion: '2026-01-26' });
    reply('ui/initialize', { result: { hostContext: { theme: 'dark' } } });
    await connected;
    expect(sent[1].method).toBe('ui/notifications/initialized');
    expect(host.getHostContext()).toEqual({ theme: 'dark' });
});
it('passes on tool events, and ignores other frames and malformed data', async () => {
    await connect();
    host.ontoolresult = vi.fn();
    host.ontoolcancelled = vi.fn();
    deliver({ jsonrpc: '2.0', method: 'ui/notifications/tool-result', params: { forged: true } }, null);
    deliver('text');
    deliver(null);
    deliver({ method: 'ui/notifications/tool-result' });
    expect(host.ontoolresult).not.toHaveBeenCalled();
    notify('ui/notifications/tool-result', { structuredContent: { zakatDue: 1 } });
    notify('ui/notifications/tool-cancelled');
    expect(host.ontoolresult).toHaveBeenCalledExactlyOnceWith({ structuredContent: { zakatDue: 1 } });
    expect(host.ontoolcancelled).toHaveBeenCalledOnce();
});
it('merges context changes and tells listeners until they are removed', async () => {
    await connect({ theme: 'light', displayMode: 'inline' });
    const listener = vi.fn();
    host.addEventListener('hostcontextchanged', listener);
    notify('ui/notifications/host-context-changed', { displayMode: 'fullscreen' });
    host.removeEventListener('hostcontextchanged', listener);
    notify('ui/notifications/host-context-changed', { theme: 'dark' });
    expect(listener).toHaveBeenCalledExactlyOnceWith({ displayMode: 'fullscreen' });
    expect(host.getHostContext()).toEqual({ theme: 'dark', displayMode: 'fullscreen' });
});
it('answers the host, and refuses requests it does not support', async () => {
    await connect();
    for (const [id, method] of [[7, 'ping'], [8, 'ui/resource-teardown'], [9, 'tools/list']]) deliver({ jsonrpc: '2.0', id, method });
    expect(sent.slice(-3)).toMatchObject([{ id: 7, result: {} }, { id: 8, result: {} }, { id: 9, error: { code: -32601 } }]);
});
it('rejects a request that the host refuses, never answers or abandons', async () => {
    await connect();
    const refused = host.openLink({ url: 'https://zakatflow.org' });
    reply('ui/open-link', { error: { code: -32000, message: 'Denied' } });
    await expect(refused).rejects.toThrow('Denied');
    vi.useFakeTimers();
    const silent = expect(host.requestDisplayMode({ mode: 'fullscreen' })).rejects.toThrow('did not answer');
    vi.advanceTimersByTime(60_000);
    await silent;
    const abandoned = expect(host.sendMessage({ role: 'user', content: [] })).rejects.toThrow('closed');
    host.close();
    await abandoned;
});
