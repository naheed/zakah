// AGPL-3.0-or-later
// Exercise the built server, tool output schemas and shipped UI over an in-memory MCP transport.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';

export async function serverFixtures() {
    // This script runs in a separate process from the production server. Use only local fixtures.
    for (const key of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'MCP_GATEWAY_SECRET', 'CLIENT_URL']) {
        delete process.env[key];
    }
    const { createMcpServer } = await import('../../mcp-server/dist/app.js');
    const client = new Client({ name: 'widget-integration', version: '1' });
    const server = createMcpServer({clientSource: 'chatgpt'});
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await server.connect(tool);
    await client.connect(user);
    try {
        const { tools } = await client.listTools();
        const call = async (name, args) => {
            const reply = await client.callTool({name, arguments: args});
            assert.ok(!reply.isError && reply.structuredContent, name + ' must return usable structured content');
            return reply;
        };
        const uri = tools.find(t => t.name === 'compare_madhabs')?._meta?.ui?.resourceUri;
        assert.ok(uri);
        for (const name of ['calculate_zakat', 'get_nisab_info', 'add_asset']) {
            assert.equal(tools.find(t => t.name === name)?._meta?.ui?.resourceUri, uri, name);
        }
        const { contents: [resource] } = await client.readResource({ uri });
        const file = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
        assert.ok(resource.text === file, 'The server must return the complete widget, never the fallback');
        const assets = {cash: 15000, stocks: 50000, gold_jewelry: 5000};
        // Tahir Anwar and Shafi'i differ here only on jewelry, so the widget can name one reason
        const comparison = await call('compare_madhabs', {...assets, methodologies: ['tahir_anwar', 'shafii', 'bradford']});
        assert.deepEqual(comparison.structuredContent.comparisons.map(x => x.zakatDue), [1750, 1625, 875]);
        const estimate = await call('calculate_zakat', {...assets, madhab: 'bradford'});
        const common = {madhab: 'bradford', cash: 25000, loans: 3000};
        const passive = await call('calculate_zakat', {...common, stocks: 40000});
        const trading = await call('calculate_zakat', {...common, active_trading: 40000,
            corrects: passive.structuredContent.estimateRef});
        assert.equal(trading.structuredContent.change.zakatChange, 700);
        assert.equal(passive.structuredContent.zakatDue, 850);
        assert.equal(trading.structuredContent.zakatDue, 1550);
        const review = await call('calculate_zakat', {madhab: 'shafii', cash: 0, gold_grams: 100, gold_jewelry: 5000, stocks: 0,
            retirement_total: 80000, loans: 3000, monthly_mortgage: 2000});
        const nisab = await call('get_nisab_info', {methodology_id: 'hanafi'});
        const start = await call('start_session', {madhab: 'bradford'});
        const edit = await call('add_asset', {sessionId: start.structuredContent.sessionId,
            operation: 'set', assetType: 'silver', amount: 1263, expectedRevision: 0});
        const update = (expectedRevision, args) => call('add_asset',
            {sessionId: start.structuredContent.sessionId, operation: 'set', expectedRevision, ...args});
        await update(1, {assetType: 'stocks', amount: 50000});
        const handoff = await update(2, {assetType: 'active_trading', amount: 40000});
        await update(3, {assetType: 'active_trading', amount: 40000, separateHolding: true});
        await update(4, {assetType: 'gold_grams', amount: 100});
        const details = await update(5, {assetType: 'monthly_mortgage', amount: 1800});
        return { html: resource.text, comparison, estimate, nisab, edit, handoff, details, passive, trading, review };
    } finally {
        await client.close();
        await server.close();
    }
}
