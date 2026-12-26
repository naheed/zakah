/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { defaultFormData, type ZakatFormData } from '@zakatflow/core';
import { createMcpServer } from '../../app.js';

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

/** What a report link carries. The tests have no Supabase, so it is encoded but not encrypted. */
export function readReportLink(link: string) {
    return JSON.parse(atob(new URLSearchParams(new URL(link).hash.slice(1)).get('data')!));
}

/** The form the website fills in from a report link. */
export const openReportLink = (link: string): ZakatFormData => ({ ...defaultFormData, ...readReportLink(link) });
