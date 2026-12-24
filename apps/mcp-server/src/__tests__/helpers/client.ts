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

/** The form the website fills in from a report link. */
export function openReportLink(link: string): ZakatFormData {
    const data = new URL(link).searchParams.get('data')!;
    return { ...defaultFormData, ...JSON.parse(atob(data)) };
}
