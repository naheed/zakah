// AGPL-3.0-or-later
// A small MCP Apps client: JSON-RPC over postMessage to the frame that hosts this card.
// The official SDK bundles a whole schema library and ships only as minified code, which Anthropic's
// directory review cannot read. This file covers just the parts of the protocol that the card uses.
// Protocol: https://modelcontextprotocol.io/extensions/apps/overview
import { useEffect, useState } from 'react';

const PROTOCOL_VERSION = '2026-01-26';
const REQUEST_TIMEOUT_MS = 60_000;

export type DisplayMode = 'inline' | 'fullscreen' | 'pip';

export interface HostContext {
    theme?: 'light' | 'dark';
    displayMode?: DisplayMode;
    availableDisplayModes?: DisplayMode[];
    styles?: { variables?: Record<string, string | undefined>; css?: { fonts?: string } };
}

type ContextListener = (change: HostContext) => void;
interface Message {
    jsonrpc?: string;
    id?: number | string;
    method?: string;
    params?: unknown;
    result?: unknown;
    error?: { message?: string };
}
interface PendingRequest {
    resolve: (result: unknown) => void;
    reject: (error: Error) => void;
    timer: number;
}

export class Host {
    ontoolinput?: () => void;
    ontoolinputpartial?: () => void;
    ontoolresult?: (result: unknown) => void;
    ontoolcancelled?: () => void;

    private context: HostContext = {};
    private contextListeners = new Set<ContextListener>();
    private pending = new Map<number, PendingRequest>();
    private nextId = 0;
    private resizeObserver?: ResizeObserver;

    constructor(private appInfo: { name: string; version: string }) {}

    async connect() {
        window.addEventListener('message', this.receive);
        const reply = await this.request('ui/initialize', {
            appInfo: this.appInfo,
            appCapabilities: {},
            protocolVersion: PROTOCOL_VERSION,
        }) as { hostContext?: HostContext } | undefined;
        this.context = { ...reply?.hostContext, ...this.context };
        this.post({ method: 'ui/notifications/initialized' });
        this.reportSize();
    }

    close() {
        window.removeEventListener('message', this.receive);
        this.resizeObserver?.disconnect();
        for (const { reject, timer } of this.pending.values()) {
            clearTimeout(timer);
            reject(new Error('Connection closed'));
        }
        this.pending.clear();
    }

    getHostContext() {
        return this.context;
    }

    addEventListener(_event: 'hostcontextchanged', listener: ContextListener) {
        this.contextListeners.add(listener);
    }

    removeEventListener(_event: 'hostcontextchanged', listener: ContextListener) {
        this.contextListeners.delete(listener);
    }

    openLink(params: { url: string }) {
        return this.request('ui/open-link', params) as Promise<{ isError?: boolean } | undefined>;
    }

    sendMessage(params: { role: 'user'; content: { type: 'text'; text: string }[] }) {
        return this.request('ui/message', params) as Promise<{ isError?: boolean } | undefined>;
    }

    requestDisplayMode(params: { mode: DisplayMode }) {
        return this.request('ui/request-display-mode', params) as Promise<{ mode: DisplayMode }>;
    }

    private post(message: Message) {
        // The host's origin is not known in advance. Nothing is sent here that the host did not provide.
        window.parent.postMessage({ jsonrpc: '2.0', ...message }, '*');
    }

    private request(method: string, params: unknown) {
        const id = this.nextId++;
        return new Promise<unknown>((resolve, reject) => {
            const timer = window.setTimeout(() => {
                this.pending.delete(id);
                reject(new Error('The host did not answer ' + method));
            }, REQUEST_TIMEOUT_MS);
            this.pending.set(id, { resolve, reject, timer });
            this.post({ id, method, params });
        });
    }

    private receive = ({ source, data }: MessageEvent<Message | null>) => {
        if (source !== window.parent || typeof data !== 'object' || data?.jsonrpc !== '2.0') return;
        if (!data.method) this.settle(data);
        else if (data.id !== undefined) this.answer(data);
        else this.notify(data.method, data.params);
    };

    private settle({ id, result, error }: Message) {
        const request = this.pending.get(id as number);
        if (!request) return;
        this.pending.delete(id as number);
        clearTimeout(request.timer);
        if (error) request.reject(new Error(error.message ?? 'The host refused the request'));
        else request.resolve(result);
    }

    private answer({ id, method }: Message) {
        if (method === 'ping' || method === 'ui/resource-teardown') this.post({ id, result: {} });
        else window.parent.postMessage({ jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } }, '*');
    }

    private notify(method: string, params: unknown) {
        switch (method) {
            case 'ui/notifications/tool-input': return this.ontoolinput?.();
            case 'ui/notifications/tool-input-partial': return this.ontoolinputpartial?.();
            case 'ui/notifications/tool-result': return this.ontoolresult?.(params);
            case 'ui/notifications/tool-cancelled': return this.ontoolcancelled?.();
            case 'ui/notifications/host-context-changed': {
                const change = (params ?? {}) as HostContext;
                this.context = { ...this.context, ...change };
                for (const listener of [...this.contextListeners]) listener(change);
            }
        }
    }

    /** Tell the host how tall the card is, now and whenever it changes. */
    private reportSize() {
        const root = document.documentElement;
        let scheduled = false;
        let lastWidth = 0;
        let lastHeight = 0;
        const measure = () => {
            scheduled = false;
            // Measure the content, not the height the host last gave the frame.
            const previous = root.style.height;
            root.style.height = 'max-content';
            const height = Math.ceil(root.getBoundingClientRect().height);
            root.style.height = previous;
            const width = Math.ceil(window.innerWidth);
            if (width === lastWidth && height === lastHeight) return;
            lastWidth = width;
            lastHeight = height;
            this.post({ method: 'ui/notifications/size-changed', params: { width, height } });
        };
        const schedule = () => {
            if (scheduled) return;
            scheduled = true;
            requestAnimationFrame(measure);
        };
        schedule();
        this.resizeObserver = new ResizeObserver(schedule);
        this.resizeObserver.observe(root);
        this.resizeObserver.observe(document.body);
    }
}

/** Connect once. onCreated runs before the handshake, so no early tool result is missed. */
export function useHost(appInfo: { name: string; version: string }, onCreated: (host: Host) => void) {
    const [state, setState] = useState<{ host: Host | null; error: Error | null }>({ host: null, error: null });
    useEffect(() => {
        let active = true;
        const host = new Host(appInfo);
        onCreated(host);
        host.connect().then(
            () => { if (active) setState({ host, error: null }); },
            (error: Error) => { if (active) setState({ host: null, error }); },
        );
        return () => {
            active = false;
            host.close();
        };
        // The connection must outlive re-renders, so the first arguments are the ones used.
    }, []);
    return state;
}

function applyStyles({ theme, styles }: HostContext) {
    const root = document.documentElement;
    if (theme) {
        root.setAttribute('data-theme', theme);
        root.style.colorScheme = theme;
    }
    for (const [name, value] of Object.entries(styles?.variables ?? {})) {
        if (value !== undefined) root.style.setProperty(name, value);
    }
    if (styles?.css?.fonts && !document.getElementById('host-fonts')) {
        const style = document.createElement('style');
        style.id = 'host-fonts';
        style.textContent = styles.css.fonts;
        document.head.appendChild(style);
    }
}

/** Follow the host's theme, colors and fonts. */
export function useHostStyles(host: Host | null) {
    useEffect(() => {
        if (!host) return;
        applyStyles(host.getHostContext());
        host.addEventListener('hostcontextchanged', applyStyles);
        return () => host.removeEventListener('hostcontextchanged', applyStyles);
    }, [host]);
}
