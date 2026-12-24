import type { App as McpApp } from "@modelcontextprotocol/ext-apps";
/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { useApp, useHostStyles } from '@modelcontextprotocol/ext-apps/react';
import { ZakatResultCard } from './components/ZakatResultCard';
import { MethodologyComparisonCard } from './components/MethodologyComparisonCard';
import { SessionProgressCard } from './components/SessionProgressCard';
import type { ZakatResult, ComparisonResult, SessionProgress } from './types';
import { useState, useCallback } from 'react';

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

/**
 * Root App component for the ZakatFlow ChatGPT widget.
 *
 * Connects to the MCP Apps bridge via useApp hook, receives tool results
 * via app.ontoolresult, and renders the appropriate widget card:
 * - calculate_zakat → ZakatResultCard
 * - compare_madhabs → MethodologyComparisonCard
 * - add_asset / session updates → SessionProgressCard
 */
export function App() {
    const [zakatResult, setZakatResult] = useState<ZakatResult | null>(null);
    const [comparison, setComparison] = useState<ComparisonResult | null>(null);
    const [sessionProgress, setSessionProgress] = useState<SessionProgress | null>(null);

    const handleToolResult = useCallback((toolResult: { structuredContent?: unknown }) => {
        const content = toolResult?.structuredContent;
        if (!content || typeof content !== 'object') return;

        const data = content as Record<string, unknown>;

        if (data.type === 'comparison' && Array.isArray(data.comparisons)) {
            setComparison(data as unknown as ComparisonResult);
            setZakatResult(null);
            setSessionProgress(null);
        } else if (data.type === 'session_progress' && Array.isArray(data.assets)) {
            setSessionProgress(data as unknown as SessionProgress);
            setZakatResult(null);
            setComparison(null);
        } else if (typeof data.zakatDue === 'number') {
            setZakatResult(data as unknown as ZakatResult);
            setComparison(null);
            setSessionProgress(null);
        }
    }, []);

    const { app, isConnected, error } = useApp({
        appInfo: {
            name: 'ZakatFlow Calculator',
            version: '1.0.0',
        },
        capabilities: {},
        onAppCreated: useCallback((appInstance: McpApp) => {
            appInstance.ontoolresult = (result) => {
                handleToolResult(result);
            };
        }, [handleToolResult]),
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

    // Error state
    if (error) {
        return (
            <div className="p-4 text-sm animate-fade-in" style={{ color: 'var(--zf-danger-text)' }}>
                <p className="font-medium">Unable to load widget</p>
                <p className="text-xs mt-1 opacity-80">{error.message}</p>
            </div>
        );
    }

    // Connecting state
    if (!isConnected) {
        return (
            <div className="p-4 flex items-center gap-2.5 text-sm animate-fade-in" style={{ color: 'var(--zf-text-muted)' }}>
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                <span>Connecting…</span>
            </div>
        );
    }

    // Waiting for first tool result (no duplicate app logo per OpenAI UI guidelines)
    if (!zakatResult && !comparison && !sessionProgress) {
        return (
            <div className="p-4 text-center text-sm animate-fade-in" style={{ color: 'var(--zf-text-muted)' }}>
                <p className="font-medium" style={{ color: 'var(--zf-text)' }}>Ready for Zakat calculation</p>
                <p className="text-xs mt-0.5">Waiting for calculation results…</p>
            </div>
        );
    }

    // Render appropriate card
    return (
        <div className="p-1">
            {sessionProgress && <SessionProgressCard session={sessionProgress} />}
            {zakatResult && <ZakatResultCard result={zakatResult} onOpenExternal={openExternalLink} />}
            {comparison && <MethodologyComparisonCard result={comparison} />}
        </div>
    );
}
