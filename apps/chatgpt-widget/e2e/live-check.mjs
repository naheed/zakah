// AGPL-3.0-or-later
// Report which widget a deployed MCP server is serving, compared with the local build.
// Run after vite build: node apps/chatgpt-widget/e2e/live-check.mjs [https://host/mcp]
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const endpoint = new URL(process.argv[2] ?? 'https://mcp.zakatflow.org/mcp');
const hash = html => createHash('sha256').update(html).digest('hex').slice(0, 12);
const local = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');

const client = new Client({ name: 'widget-live-check', version: '1' });
await client.connect(new StreamableHTTPClientTransport(endpoint));
try {
    const { tools } = await client.listTools();
    const uri = tools.find(tool => tool.name === 'calculate_zakat')?._meta?.ui?.resourceUri;
    if (!uri) throw new Error('calculate_zakat does not declare a widget');
    const { contents: [{ text: live }] } = await client.readResource({ uri });
    const { name, version } = client.getServerVersion();
    // The React bundle mounts on #root. The server's minimal fallback does not have it.
    const verdict = live === local ? 'current: matches the local build'
        : live.includes('id="root"') ? 'different: deploy this commit, or build the deployed one'
        : 'fallback: the image is missing the widget bundle';
    console.log([`Endpoint      ${endpoint}`, `Server        ${name} ${version}`,
        `Live widget   ${hash(live)}`, `Local widget  ${hash(local)}`, `Result        ${verdict}`].join('\n'));
    if (live !== local) process.exitCode = 1;
} finally {
    await client.close();
}
