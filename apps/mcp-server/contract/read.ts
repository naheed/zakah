// AGPL-3.0-or-later
import fs from 'node:fs';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer } from '../src/app.js';
import type { Contract, JsonSchema } from './compat.js';

export const RELEASED_PATH = new URL('./released.json', import.meta.url);

export function readContract(path: string | URL = RELEASED_PATH): Contract {
    return JSON.parse(fs.readFileSync(path, 'utf-8'));
}

/** Drop the wording, which can change without breaking a client. A field named "description" stays. */
function withoutWording(schema: JsonSchema): JsonSchema {
    return Object.fromEntries(Object.entries(schema)
        .filter(([key]) => key !== 'description' && key !== '$schema')
        .map(([key, value]) => {
            if (key === 'properties') {
                return [key, Object.fromEntries(Object.entries(value as Record<string, JsonSchema>)
                    .map(([name, field]) => [name, withoutWording(field)]))];
            }
            if (key === 'anyOf' || key === 'oneOf') return [key, (value as JsonSchema[]).map(withoutWording)];
            if ((key === 'items' || key === 'additionalProperties') && typeof value === 'object') {
                return [key, withoutWording(value as JsonSchema)];
            }
            return [key, value];
        }));
}

async function describe(client: Client): Promise<Contract> {
    const { tools } = await client.listTools();
    const { resources } = await client.listResources();
    return {
        version: client.getServerVersion()!.version,
        resources: resources.map((resource) => resource.uri).sort(),
        tools: tools.map((tool) => ({
            name: tool.name,
            resourceUri: (tool._meta?.ui as { resourceUri?: string } | undefined)?.resourceUri,
            annotations: tool.annotations,
            inputSchema: withoutWording(tool.inputSchema),
            outputSchema: tool.outputSchema && withoutWording(tool.outputSchema),
        })).sort((a, b) => a.name.localeCompare(b.name)),
    };
}

/** The tools in this checkout, or on a running server when given its address. */
export async function currentContract(endpoint?: string): Promise<Contract> {
    const client = new Client({ name: 'contract-check', version: '1.0.0' });
    if (endpoint) {
        await client.connect(new StreamableHTTPClientTransport(new URL(endpoint)));
    } else {
        const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
        await createMcpServer().connect(serverTransport);
        await client.connect(clientTransport);
    }
    try {
        // Through JSON, so that a missing key and an undefined one compare as equal.
        return JSON.parse(JSON.stringify(await describe(client)));
    } finally {
        await client.close();
    }
}
