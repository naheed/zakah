/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { createDecipheriv, createPublicKey, diffieHellman, hkdfSync } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import { createMcpServer } from '../../app.js';
import { currencyOfMethod } from '../../currency.js';
import { MADHAB_IDS } from '../../tools/financial_input.js';
import { linkKey } from './link_key.js';

export type ToolArgs = Record<string, unknown>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each test knows the shape its tool returns
export type ToolResult = { isError?: boolean; content: { text: string }[]; structuredContent: Record<string, any> };

/** A client connected to the real server, so the tests use the same tools an AI assistant does. */
export async function connectClient() {
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await createMcpServer().connect(serverTransport);
    const client = new Client({ name: 'tool-test', version: '1.0.0' });
    await client.connect(clientTransport);
    return {
        client,
        call: async (name: string, args: ToolArgs = {}) =>
            (await client.callTool({ name, arguments: args })) as unknown as ToolResult,
        close: () => client.close(),
    };
}

/** What a report link carries, decrypted with the key from setup.ts. */
export function readReportLink(link: string) {
    const [, point, encrypted] = new URLSearchParams(new URL(link).hash.slice(1)).get('data')!.split('.').map(part => Buffer.from(part, 'base64url'));
    const publicKey = createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: point.toString('base64url') }, format: 'jwk' });
    const key = Buffer.from(hkdfSync('sha256', diffieHellman({ privateKey: linkKey.privateKey, publicKey }), point, 'zakatflow-report-link-v1', 32));
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.alloc(12)).setAuthTag(encrypted.subarray(-16));
    return JSON.parse(Buffer.concat([decipher.update(encrypted.subarray(0, -16)), decipher.final()]).toString());
}

/** The form the website fills in from a report link. */
export const openReportLink = (link: string): ZakatFormData => ({ ...defaultFormData, ...readReportLink(link) });

/** The currency a person with this method or this account would use. Pounds have to be named, and dollars are assumed. */
export const currencyArgs = (method: string, field = ''): { currency?: string } => {
    const currency = field.startsWith('pension_') ? 'GBP' : currencyOfMethod(method);
    return currency === 'USD' ? {} : { currency };
};

/** Every method, in groups that compare_madhabs takes. */
export const METHOD_GROUPS = [MADHAB_IDS.slice(0, 3), MADHAB_IDS.slice(3, 6), MADHAB_IDS.slice(6)];
