/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { supabase } from '@/integrations/supabase/runtimeClient';
import type { DocumentExtractionResult } from '@/hooks/useDocumentParsingV2';

const MAX_BYTES = 10 * 1024 * 1024;
const TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

/** Sends a statement to be read. Throws an error whose message can be shown to the person. */
export async function readStatement(file: File): Promise<DocumentExtractionResult> {
    if (file.size > MAX_BYTES) throw new Error('This file is too large. Choose one under 10 MB.');
    if (!TYPES.includes(file.type)) throw new Error('Choose a PDF, PNG, JPG or WebP file.');

    const { data, error } = await supabase.functions.invoke('parse-financial-document', {
        body: { documentBase64: await toBase64(file), documentType: getDocumentType(file.name), mimeType: file.type },
    });
    if (error) throw new Error(await getReason(error));
    if (!data || data.error) throw new Error(data?.error ?? UNKNOWN);
    return { ...data, lineItems: data.lineItems ?? [], extractedData: data.extractedData ?? {}, summary: data.summary ?? '' };
}

const UNKNOWN = 'We could not read this file. Please try again, or enter the amounts yourself.';

/** The client's own message only says that the server refused. The reason is in the server's answer. */
async function getReason(error: { context?: unknown }): Promise<string> {
    if (!(error.context instanceof Response)) return UNKNOWN;
    const answer = await error.context.json().catch(() => null);
    return typeof answer?.error === 'string' ? answer.error : UNKNOWN;
}

function toBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = () => reject(new Error('This file could not be opened.'));
        reader.readAsDataURL(file);
    });
}

function getDocumentType(filename: string): string {
    const name = filename.toLowerCase();
    if (/401k|401\(k\)/.test(name)) return '401(k) statement';
    if (/roth/.test(name)) return 'Roth IRA statement';
    if (/ira/.test(name)) return 'IRA statement';
    if (/brokerage|invest|schwab|fidelity|vanguard/.test(name)) return 'brokerage statement';
    if (/bank|checking|savings|chase|bofa/.test(name)) return 'bank statement';
    if (/crypto|coinbase|binance/.test(name)) return 'cryptocurrency statement';
    if (/credit/.test(name)) return 'credit card statement';
    return 'financial statement';
}
