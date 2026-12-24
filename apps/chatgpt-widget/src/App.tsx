/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { useApp, useHostStyles } from '@modelcontextprotocol/ext-apps/react';
import { ZakatResultCard } from './components/ZakatResultCard';
import { MethodologyComparisonCard } from './components/MethodologyComparisonCard';
import { SessionProgressCard } from './components/SessionProgressCard';
import type { App as McpApp } from '@modelcontextprotocol/ext-apps';
import { failure, readView, type View } from './state';
import { useState, useCallback, useRef } from 'react';

interface OpenAiBridge {
    openExternal?: (params: { href: string }) => Promise<void> | void;
}

function isSafeHttpUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

export function App() {
    const [view, setView] = useState<View>({ kind: 'pending' });
    const bridge = useRef<McpApp | null>(null);

    const { app, isConnected, error } = useApp({
        appInfo: {
            name: 'ZakatFlow Calculator',
            version: '1.0.0',
        },
        capabilities: {},
        onAppCreated: useCallback((appInstance: McpApp) => {
            bridge.current = appInstance;
            const publish = (next: View) => {
                if (bridge.current === appInstance) setView(next);
            };
            appInstance.ontoolinput = () => publish({kind: 'pending'});
            appInstance.ontoolinputpartial = () => publish({kind: 'pending'});
            appInstance.ontoolresult = result => publish(readView(result));
            appInstance.ontoolcancelled = () => publish(failure('Calculation cancelled. Confirm the inputs in chat before retrying.'));
        }, []),
    });

    // Apply ChatGPT host CSS variables, theme (color-scheme), and fonts immediately
    useHostStyles(app, app?.getHostContext());

    const openExternalLink = useCallback(async (url: string): Promise<boolean> => {
        if (!isSafeHttpUrl(url)) return false;

        if (app && typeof app.openLink === 'function') {
            const result = await app.openLink({ url });
            return !result?.isError;
        }

        const openai = (typeof window !== 'undefined'
            ? (window as Window & { openai?: OpenAiBridge }).openai
            : undefined);
        if (openai?.openExternal) {
            await openai.openExternal({ href: url });
            return true;
        }

        return false;
    }, [app]);

    if (error || view.kind === 'error') {
        return <div role="alert" className="zf-card">
            <h2>Estimate unavailable</h2>
            <p>{!error && view.kind === 'error' ? view.message : 'The connection was interrupted. Ask in chat to review the last calculation.'}</p>
        </div>;
    }
    if (!isConnected || view.kind === 'pending') {
        return <p role="status" className="p-4 zf-muted">{isConnected ? 'Waiting for results…' : 'Connecting…'}</p>;
    }
    return (
        <div className="p-1">
            <span role="status" className="sr-only">Zakat results updated</span>
            {view.kind === 'session' && <SessionProgressCard session={view.data} />}
            {view.kind === 'result' && <ZakatResultCard result={view.data} onOpenExternal={openExternalLink} />}
            {view.kind === 'comparison' && <MethodologyComparisonCard result={view.data} />}
        </div>
    );
}
