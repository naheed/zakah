/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 */

import { useHost, useHostStyles, type Host } from './host';
import { NisabCard } from './components/Nisab';
import { ZakatResultCard } from './components/ZakatResultCard';
import { MethodologyComparisonCard } from './components/MethodologyComparisonCard';
import { SessionProgressCard } from './components/SessionProgressCard';
import { CurrencyFormat, formatters, isAmount } from './format';
import { failure, readView, type View } from './state';
import type { Change } from './types';
import { useState, useCallback, useMemo, useRef } from 'react';

interface OpenAiBridge {
    sendFollowUpMessage?: (params: {prompt: string}) => Promise<void>;
    openExternal?: (params: { href: string }) => Promise<void> | void;
}

/** The earlier card can stay visible in the chat, so say which total this one replaces. */
function replaced({ money, signedMoney }: ReturnType<typeof formatters>, change?: Change) {
    return change?.verified ? ` Earlier: ${money(change.previousZakatDue!)}. Difference: ${signedMoney(change.zakatChange!)}.` : '';
}

/** Name the new values, because an unchanged message would not be announced again. */
function announcement(view: View, format: ReturnType<typeof formatters>) {
    const { money } = format;
    switch (view.kind) {
        case 'pending': return 'Waiting for results…';
        case 'result': return `Estimated Zakat updated: ${money(view.data.zakatDue)}, ${view.data.methodology}.` + replaced(format, view.data.change);
        case 'comparison': return `Zakat estimates updated for ${view.data.comparisons.length} methods.`;
        case 'session': return 'Session balances updated.' + (isAmount(view.data.runningZakat)
            ? ` ${view.data.provisional ? 'Provisional subtotal' : 'Current estimate'}: ${money(view.data.runningZakat)}.` : '') + replaced(format, view.data.change);
        case 'nisab': return `Nisab updated: ${money(view.details.nisabValue)}, ${view.name}.`;
        case 'error': return '';
    }
}

export function App() {
    const [view, setView] = useState<View>({ kind: 'pending' });
    const bridge = useRef<Host | null>(null);
    // Keep only ordering metadata across pending and error screens, never balances.
    const latestSession = useRef<{id: string; revision: number} | null>(null);

    const { host: app, error } = useHost(
        { name: 'ZakatFlow Calculator', version: '1.0.0' },
        useCallback((appInstance: Host) => {
            bridge.current = appInstance;
            const publish = (next: View) => {
                if (bridge.current !== appInstance) return;
                if (next.kind === 'session') {
                    const {sessionId: id, revision = 0} = next.data;
                    const latest = latestSession.current;
                    if (latest?.id === id && revision < latest.revision) return;
                    latestSession.current = {id, revision};
                }
                setView(next);
            };
            appInstance.ontoolinput = () => publish({kind: 'pending'});
            appInstance.ontoolinputpartial = () => publish({kind: 'pending'});
            appInstance.ontoolresult = result => publish(readView(result));
            appInstance.ontoolcancelled = () => publish(failure('Calculation cancelled. Confirm the inputs in chat before retrying.'));
        }, []),
    );
    const isConnected = !!app;

    // Apply the host's CSS variables, theme (color-scheme), and fonts
    useHostStyles(app);

    const openExternalLink = useCallback(async (url: string): Promise<boolean> => {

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

    const send = useCallback(async (text: string) => {
        const native = (window as Window & {openai?: OpenAiBridge}).openai;
        if (native?.sendFollowUpMessage) {
            await native.sendFollowUpMessage({prompt: text});
            return true;
        }
        if (!app?.sendMessage) return false;
        const response = await app.sendMessage({role:'user',content:[{type:'text',text}]});
        return !response?.isError;
    }, [app]);

    const format = useMemo(() => formatters(view.currency), [view.currency]);
    const failed = !!error || view.kind === 'error';
    const pending = !failed && (!isConnected || view.kind === 'pending');
    return (
        <CurrencyFormat.Provider value={format}>
            {/* Screen readers announce changes to an existing region, so keep this element mounted in every state. */}
            <p role="status" className={pending ? 'p-4 zf-muted' : 'sr-only'}>
                {failed ? '' : isConnected ? announcement(view, format) : 'Connecting…'}
            </p>
            {failed && <div role="alert" className="zf-card">
                <h2>Estimate unavailable</h2>
                <p>{!error && view.kind === 'error' ? view.message : 'The connection was interrupted. Ask in chat to review the last calculation.'}</p>
            </div>}
            {!failed && !pending && <div className="p-1">
                {view.kind === 'nisab' && <NisabCard name={view.name} details={view.details}/>}
                {view.kind === 'session' && <SessionProgressCard send={send} session={view.data} />}
                {view.kind === 'result' && <ZakatResultCard send={send} result={view.data} onOpenExternal={app?.openLink || (window as Window & { openai?: OpenAiBridge }).openai?.openExternal ? openExternalLink : undefined} />}
                {view.kind === 'comparison' && <MethodologyComparisonCard app={app} send={send} result={view.data} />}
            </div>}
        </CurrencyFormat.Provider>
    );
}
