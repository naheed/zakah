/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Encryption for report links. The `report-link` Edge Function keeps one key pair per day and deletes it after
 * LINK_DAYS. This server only gets the public half, so it holds no secret and can't open a link it made.
 * The other half of this is in apps/web/supabase/functions/_shared/reportLinks.ts.
 */
import { webcrypto } from 'node:crypto';
import { getSupabase } from './supabase.js';

const { subtle } = webcrypto;

/** The same as in the Edge Function, which enforces it. */
export const LINK_DAYS = 90;

const TIMEOUT_MS = 3000;
const RETRY_MS = 60 * 1000;
const KEY_CONTEXT = Buffer.from('zakatflow-report-link-v1');

export interface DayKey {
    /** UTC, YYYY-MM-DD */
    day: string;
    publicKey: string;
}

let current: DayKey | null = null;
let retryAt = 0;

/** Today's key. If it can't be reached, the last one, whose links stop opening a little earlier. */
export async function getDayKey(): Promise<DayKey | null> {
    const today = new Date().toISOString().slice(0, 10);
    if (current?.day === today || Date.now() < retryAt) return current;
    const supabase = getSupabase();
    if (!supabase) return current;
    try {
        const { data, error } = await supabase.functions.invoke('report-link', {
            body: { action: 'today' },
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (error) throw error;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(data?.day) || !/^[\w-]{43}$/.test(data?.publicKey)) throw new Error('Invalid key');
        current = { day: data.day, publicKey: data.publicKey };
    } catch (e) {
        console.error('[Report links] Could not fetch the key of the day:', (e as Error).message);
        retryAt = Date.now() + RETRY_MS;
    }
    return current;
}

/** `<day>.<point>.<encrypted text>`, with only characters that need no escaping in a link. */
export async function encryptForLink(text: string, { day, publicKey }: DayKey): Promise<string> {
    const pair = await subtle.generateKey({ name: 'X25519' }, false, ['deriveBits']) as webcrypto.CryptoKeyPair;
    const point = Buffer.from(await subtle.exportKey('raw', pair.publicKey));
    const theirs = await subtle.importKey('raw', Buffer.from(publicKey, 'base64url'), { name: 'X25519' }, false, []);
    const shared = await subtle.deriveBits({ name: 'X25519', public: theirs }, pair.privateKey, 256);
    const secret = await subtle.importKey('raw', shared, 'HKDF', false, ['deriveKey']);
    const key = await subtle.deriveKey(
        { name: 'HKDF', hash: 'SHA-256', salt: point, info: KEY_CONTEXT }, secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
    // Every link has its own key, used once, so the IV can always be zero. That keeps links shorter.
    const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, Buffer.from(text, 'utf8'));
    return [day.replaceAll('-', ''), point.toString('base64url'), Buffer.from(encrypted).toString('base64url')].join('.');
}

/** Use this key instead of asking for one (used for testing). */
export function setDayKey(key: DayKey): void {
    current = key;
}
