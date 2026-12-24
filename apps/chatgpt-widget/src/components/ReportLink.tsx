// AGPL-3.0-or-later
import { useId, useState, type MouseEvent } from 'react';

function reportUrl(value: unknown) {
    if (typeof value !== 'string') return;
    try {
        const url = new URL(value);
        if (['https://zakatflow.org','https://www.zakatflow.org'].includes(url.origin)
            && !url.username && !url.password && url.pathname === '/' && url.searchParams.get('data')) {
            return url.href;
        }
    } catch { /* Suppress malformed links, never log the encoded balances. */ }
}

export function ReportLink({ url, open }: { url?: string; open?: (url: string) => Promise<boolean> }) {
    const warning = useId();
    const [status, setStatus] = useState<'ready' | 'opening' | 'failed'>('ready');
    const href = reportUrl(url);
    if (!href) return null;

    async function navigate(event: MouseEvent<HTMLAnchorElement>) {
        if (!open || !href) return;
        event.preventDefault();
        if (status === 'opening') return;
        setStatus('opening');
        try {
            setStatus(await open(href) ? 'ready' : 'failed');
        } catch {
            setStatus('failed');
        }
    }
    return (
        <div className="mt-3">
            <a href={href} target="_blank" rel="noopener noreferrer" aria-describedby={warning}
               className="underline text-sm underline-offset-4" onClick={navigate}>
                Open report on ZakatFlow.org ↗
            </a>
            <p className="zf-muted" id={warning}>Anyone with this link can see the amounts you entered.</p>
            {status === 'failed' && <p role="alert">The report did not open. Ask in chat for a breakdown instead.</p>}
        </div>
    );
}
