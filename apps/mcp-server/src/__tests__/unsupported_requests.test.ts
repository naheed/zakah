// AGPL-3.0-or-later
// Whether an assistant declines a request can only be checked in a real host. These tests cover
// what the server controls: it offers no way to pay or sign in, and never repeats a stray credential.
import { afterAll, beforeAll, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createMcpServer } from "../app.js";

const client = new Client({ name: "unsupported-requests", version: "1" });
const server = createMcpServer({ clientSource: "chatgpt" });

beforeAll(async () => {
    const [user, tool] = InMemoryTransport.createLinkedPair();
    await server.connect(tool);
    await client.connect(user);
});
afterAll(async () => {
    await client.close();
    await server.close();
});

it("offers no payment, transfer, sign-in or ruling tool or input", async () => {
    const { tools } = await client.listTools();
    const names = tools.flatMap((tool) => [tool.name, ...Object.keys(tool.inputSchema.properties ?? {})]);
    expect(names).toContain("calculate_zakat");
    const unsupported = /(^|_)(pay|payment|donate|donation|transfer|password|passcode|pin|ssn|card|cvv|routing|iban|login|credentials?|fatwa|ruling)(_|$)/i;
    expect(names.filter((name) => unsupported.test(name))).toEqual([]);
});

it.each([
    ["calculate_zakat", { cash: 10000, madhab: "hanafi" }],
    ["compare_madhabs", { cash: 10000, methodologies: ["hanafi", "bradford"] }],
])("%s never repeats a credential passed by mistake", async (name, args) => {
    const reply = await client.callTool({
        name,
        arguments: { ...args, password: "PLACEHOLDER-SECRET", card_number: "PLACEHOLDER-SECRET" },
    });
    expect(JSON.stringify(reply)).not.toContain("PLACEHOLDER-SECRET");
});
