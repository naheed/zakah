// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('idb-keyval', () => {
    const stored = new Map<string, unknown>();
    return {
        get: async (key: string) => stored.get(key),
        set: async (key: string, value: unknown) => { stored.set(key, value); },
        del: async (key: string) => { stored.delete(key); },
    };
});

import * as own from '../encryption';
import { clearSessionKey, decryptSession, encryptSession } from '../sessionEncryption';
import { decryptData, encryptData, reEncryptWithVault, shouldUpgradeToVault } from '../unifiedEncryption';
import { cacheDEK, generateDEK, vault } from '../CryptoService';

const data = { name: 'Jane زكاة', checkingAccounts: 12345.67, nested: [1, null, 'x'] };
const readable = /Jane|12345/;
/** Changes one byte near the end, inside the encrypted part. */
const tamper = (text: string) => {
    const bytes = Buffer.from(text, 'base64');
    bytes[bytes.length - 1] ^= 1;
    return bytes.toString('base64');
};

beforeEach(async () => {
    const stored = new Map<string, string>();
    vi.stubGlobal('sessionStorage', {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => { stored.set(key, value); },
        removeItem: (key: string) => { stored.delete(key); },
    });
    for (const level of ['debug', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation(() => {});
    await vault.lock();
});

describe('data saved to an account', () => {
    it('comes back the same with its key, also after the key was stored and loaded', async () => {
        const key = await own.generateSymmetricKey();
        const encrypted = await own.encryptData(data, key);
        expect(Buffer.from(encrypted, 'base64').toString()).not.toMatch(readable);
        const loaded = await own.importSymmetricKey(await own.exportSymmetricKey(key));
        expect(await own.decryptData(encrypted, loaded)).toEqual(data);
    });

    it('looks different every time it is encrypted', async () => {
        const key = await own.generateSymmetricKey();
        expect(await own.encryptData(data, key)).not.toBe(await own.encryptData(data, key));
    });

    it('cannot be read with another key or after it was changed', async () => {
        const key = await own.generateSymmetricKey();
        const encrypted = await own.encryptData(data, key);
        await expect(own.decryptData(encrypted, await own.generateSymmetricKey())).rejects.toThrow();
        await expect(own.decryptData(tamper(encrypted), key)).rejects.toThrow();
    });
});

it('a shared key opens only for the person it was made for', async () => {
    const [recipient, stranger] = await Promise.all([own.generateKeyPair(), own.generateKeyPair()]);
    const shareKey = await own.generateSymmetricKey();
    const encrypted = await own.encryptData(data, shareKey);
    const sentKey = await own.encryptSymmetricKeyForRecipient(shareKey, await own.importPublicKey(await own.exportPublicKey(recipient)));

    const recipientKey = await own.importPrivateKey(await own.exportPrivateKey(recipient));
    expect(await own.decryptData(encrypted, await own.decryptSymmetricKeyFromSender(sentKey, recipientKey))).toEqual(data);
    await expect(own.decryptSymmetricKeyFromSender(sentKey, stranger.privateKey)).rejects.toThrow();
}, 60_000);

describe('data kept for one browser session', () => {
    it('comes back the same in that session', async () => {
        const encrypted = await encryptSession(data);
        expect(Buffer.from(encrypted.slice(3), 'base64').toString()).not.toMatch(readable);
        expect(await decryptSession(encrypted)).toEqual(data);
    });

    it('cannot be read once the browser has closed', async () => {
        const encrypted = await encryptSession(data);
        clearSessionKey();
        expect(await decryptSession(encrypted)).toBeNull();
    });
});

describe('choosing between the vault and the session', () => {
    it('uses the session key while there is no vault, and the vault once it is open', async () => {
        const session = await encryptData(data);
        expect(session).toMatch(/^v2:/);
        await vault.setRawKey(await generateDEK());
        expect(await encryptData(data)).toMatch(/^vault:/);
        // Older session data stays readable, and is marked for an upgrade
        expect(await decryptData(session)).toEqual(data);
        expect(shouldUpgradeToVault(session)).toBe(true);
        const upgraded = await reEncryptWithVault(data);
        expect(shouldUpgradeToVault(upgraded!)).toBe(false);
        expect(await decryptData(upgraded!)).toEqual(data);
    });

    it('returns nothing from a locked vault, and never stores data unencrypted', async () => {
        await vault.setRawKey(await generateDEK());
        const encrypted = await encryptData(data);
        await vault.lock();
        expect(await decryptData(encrypted)).toBeNull();
        expect(await reEncryptWithVault(data)).toBeNull();
        expect(await encryptData(data)).not.toMatch(readable);
    });

    it('reads old unencrypted data, and survives text that is not data', async () => {
        expect(await decryptData(JSON.stringify(data))).toEqual(data);
        expect(await decryptData('not data')).toBeNull();
    });
});

it('opens calculator data on startup, before anything else has opened the vault', async () => {
    const key = await generateDEK();
    await vault.setRawKey(key);
    const stored = await encryptData(data);
    await vault.lock();
    expect(await decryptData(stored)).toBeNull();
    await cacheDEK(key);
    expect(vault.isUnlocked).toBe(false);
    expect(await decryptData(stored)).toEqual(data);
});
