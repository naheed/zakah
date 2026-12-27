// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, reply, type EdgeFunction } from "./harness";

const PNG = "iVBORw0KGgoAAAA";
const PDF = "JVBERi0xLjcK";
const statement = { documentBase64: PNG, mimeType: "image/png", documentType: "bank statement" };

const answer = (args: unknown) => reply({ candidates: [{ content: { parts: [{ text: "Here you go" }, { functionCall: { args } }] } }] });
const extracted = {
  accountType: "CHECKING", documentDate: "2026-02-28", summary: "February", institutionName: "First Bank",
  accountName: "Jane Doe Everyday", accountId: "4417",
  lineItems: [
    { description: "Jane Doe checking 4417", amount: 4321.09, inferredCategory: "CASH_CHECKING" },
    { description: "Savings", amount: 12345.67, inferredCategory: "CASH_SAVINGS" },
  ],
};

let fn: EdgeFunction;
beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-03-15T12:00:00Z"), toFake: ["Date"] });
  fn = await loadFunction("parse-financial-document");
  fn.env.GEMINI_API_KEY = "gemini-key";
  fn.fetch.mockImplementation(async () => answer(extracted));
});

const sentToGemini = () => JSON.parse(fn.fetch.mock.calls[0][1]!.body as string);

describe("reading a statement", () => {
  it("returns every amount and where it goes in the form", async () => {
    const response = await fn.send(statement);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true, ...extracted,
      extractedData: { checkingAccounts: 4321.09, savingsAccounts: 12345.67 },
    });
  });

  it("logs no exact amount, name, account number or document content", async () => {
    await fn.send(statement);
    expect(fn.logs()).toContain('"totalToNearest1000":17000');
    expect(fn.logs()).not.toMatch(/4321|12345|16666|Jane|4417|First Bank|iVBOR|gemini-key/);
  });

  it.each([["image/png", PNG], ["application/pdf", PDF], ["image/jpeg", "/9j/4AAQ"], ["image/webp", "UklGRiIA"]])(
    "sends a %s file to the model as it is", async (mimeType, documentBase64) => {
      expect((await fn.send({ ...statement, mimeType, documentBase64 })).status).toBe(200);
      expect(JSON.stringify(sentToGemini())).toContain(JSON.stringify(documentBase64));
      expect(JSON.stringify(sentToGemini())).toContain(mimeType);
    });

  it.each([
    ["is missing", undefined], ["is in the future", "2027-01-01"], ["cannot be read", "last spring"],
  ])("leaves the date out, so that the person is asked, when it %s", async (_name, documentDate) => {
    fn.fetch.mockResolvedValue(answer({ ...extracted, documentDate }));
    expect((await (await fn.send(statement)).json()).documentDate).toBeUndefined();
  });

  it("accepts a file of 10 MB, which is longer as text", async () => {
    const documentBase64 = PNG.padEnd(Math.ceil((10 * 1024 * 1024) / 3) * 4, "A");
    expect((await fn.send({ ...statement, documentBase64 })).status).toBe(200);
  });

  it("returns an empty result, not an error, when no amounts were found", async () => {
    fn.fetch.mockResolvedValue(answer({}));
    expect(await (await fn.send(statement)).json()).toMatchObject({ success: true, lineItems: [], extractedData: {}, accountType: "OTHER" });
  });
});

it("reads a donation receipt, and logs nothing from it", async () => {
  const receipt = { organizationName: "Relief Fund", donationAmount: 250.75, donationDate: "2026-02-01", taxId: "12-3456789", donorName: "Jane Doe" };
  fn.fetch.mockResolvedValue(answer({ ...receipt, unrelated: "dropped" }));
  const response = await fn.send({ ...statement, extractionType: "donation_receipt" });
  expect(await response.json()).toEqual({ success: true, data: receipt });
  expect(JSON.stringify(sentToGemini().contents)).toMatch(/receipt/i);
  expect(fn.logs()).not.toMatch(/250|Relief|Jane|3456789/);
});

describe("refusing a file", () => {
  it.each([
    ["nothing was sent", { documentBase64: "" }, /required/],
    ["it is above 10 MB", { documentBase64: PNG + "A".repeat(14 * 1024 * 1024) }, /10MB/],
    ["its content does not match its type", { documentBase64: PDF }, /Invalid file type/],
    ["its type is not supported", { mimeType: "text/html" }, /Invalid file type/],
  ])("when %s", async (_name, change, message) => {
    const response = await fn.send({ ...statement, ...change });
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(message);
    expect(fn.fetch).not.toHaveBeenCalled();
  });

  it("when the server has no key for the model", async () => {
    fn.env.GEMINI_API_KEY = undefined;
    expect((await fn.send(statement)).status).toBe(500);
    expect(fn.fetch).not.toHaveBeenCalled();
  });
});

describe("limiting requests", () => {
  const from = (ip: string, headers: Record<string, string> = {}) => fn.send(statement, { headers: { "cf-connecting-ip": ip, ...headers } });
  const counted = () => vi.mocked(fn.db.rpcs.count_document_read).mock.calls.map(([args]) => args as Record<string, unknown>);
  beforeEach(() => { fn.db.rpcs.count_document_read = vi.fn(() => "ok"); });

  it("counts in the database, where every instance sees it, and never sends an address there", async () => {
    await from("203.0.113.5");
    await from("203.0.113.5", { "x-forwarded-for": "198.51.100.1" });
    await from("203.0.113.6");
    vi.setSystemTime(new Date("2026-03-15T13:00:01Z"));
    await from("203.0.113.5");
    const readers = counted().map(({ p_reader }) => p_reader as string);
    expect(readers[0]).toMatch(/^[0-9a-f]{64}$/);
    expect(readers[1]).toBe(readers[0]); // Written by the sender, so it must not matter
    expect(new Set(readers).size).toBe(3); // Another address, and another hour
    expect(counted()[0]).toMatchObject({ p_reader_limit: 30, p_daily_limit: 1000 });
  });

  it.each([
    ["the last address of the list, when Cloudflare's is missing", { "x-forwarded-for": "203.0.113.5" }, { "x-forwarded-for": "1.2.3.4, 203.0.113.5" }],
    ["one IPv6 network", { "cf-connecting-ip": "2001:db8:0:7::1" }, { "cf-connecting-ip": "2001:db8::7:aaaa:bbbb:cccc:dddd" }],
  ])("counts %s as one reader", async (_name, first, second) => {
    await fn.send(statement, { headers: first });
    await fn.send(statement, { headers: second });
    await fn.send(statement, { headers: { "cf-connecting-ip": "2001:db8:0:8::1" } });
    const [a, b, other] = counted().map(({ p_reader }) => p_reader);
    expect(b).toBe(a);
    expect(other).not.toBe(a);
  });

  it.each([
    ["reader", "3600", /try again in an hour/],
    ["everyone", "43200", /try again tomorrow/],
  ])("refuses when the limit for %s is reached, before it costs anything", async (limit, wait, message) => {
    fn.db.rpcs.count_document_read = vi.fn(() => limit);
    const refused = await from("203.0.113.5");
    expect(refused.status).toBe(429);
    expect(refused.headers.get("retry-after")).toBe(wait);
    expect((await refused.json()).error).toMatch(message);
    expect(fn.fetch).not.toHaveBeenCalled();
  });

  it("does not count a file that it refuses", async () => {
    await fn.send({ ...statement, mimeType: "text/html" });
    expect(counted()).toEqual([]);
  });

  it("takes the limit for a day from the settings", async () => {
    fn.env.DOCUMENT_READS_PER_DAY = "50";
    await from("203.0.113.5");
    expect(counted()[0]).toMatchObject({ p_daily_limit: 50 });
  });

  it("still allows 30 documents an hour from one address when the database can't count, and logs no address", async () => {
    fn.db.failing.add("rpc count_document_read");
    for (let i = 0; i < 30; i++) expect((await from("203.0.113.55")).status).toBe(200);
    expect((await from("203.0.113.55")).status).toBe(429);
    expect((await from("203.0.113.6")).status).toBe(200);
    expect(fn.logs()).not.toContain("203.0.113.55");
    vi.setSystemTime(new Date("2026-03-15T13:00:01Z"));
    expect((await from("203.0.113.55")).status).toBe(200);
  });
});

describe("when the model fails", () => {
  it.each([[429, 429], [403, 403], [503, 503]])("passes on status %i", async (status, expected) => {
    fn.fetch.mockResolvedValue(reply({ error: "no" }, status));
    const response = await fn.send(statement);
    expect(response.status).toBe(expected);
    expect((await response.json()).success).toBeUndefined();
  });

  it("asks for a clearer file when the model returns only text, and does not log that text", async () => {
    fn.fetch.mockResolvedValue(reply({ candidates: [{ finishReason: "SAFETY", content: { parts: [{ text: "Jane Doe has 4321.09" }] } }] }));
    const response = await fn.send(statement);
    expect(response.status).toBe(422);
    expect(fn.logs()).toContain("SAFETY");
    expect(fn.logs()).not.toMatch(/Jane|4321/);
  });

  it("answers 500 when the model cannot be reached", async () => {
    fn.fetch.mockRejectedValue(new Error("offline"));
    expect((await fn.send(statement)).status).toBe(500);
  });
});

describe("the usage counts", () => {
  const reads = () => fn.db.counted.filter(({ metric_name }) => metric_name === "document_read");

  it("have the type of account, the result and the time, and nothing from the document", async () => {
    fn.fetch.mockImplementation(async () => {
      vi.setSystemTime(Date.now() + 1500);
      return reply({ ...await answer(extracted).json(), usageMetadata: { totalTokenCount: 4321 } });
    });
    await fn.send(statement);
    await vi.waitFor(() => expect(fn.db.counted).toEqual([
      { event_date: "2026-03-15", surface: "web", metric_name: "document_tokens", dim_1: "from_2k_to_10k" },
      { event_date: "2026-03-15", surface: "web", metric_name: "document_read", dim_1: "checking", dim_2: "ok", error_count: 0, total_ms: 1500 },
    ]));
  });

  it("never have a type that the model made up", async () => {
    fn.fetch.mockImplementation(async () => answer({ ...extracted, accountType: "Jane Doe 4417" }));
    await fn.send(statement);
    await vi.waitFor(() => expect(reads()).toEqual([expect.objectContaining({ dim_1: "other", dim_2: "ok" })]));
  });

  it.each([
    ["google_busy", 1, async () => reply({}, 429)],
    ["google_error", 1, async () => reply({}, 500)],
    ["unreadable", 1, async () => reply({ candidates: [] })],
    ["error", 1, async () => { throw new Error("offline"); }],
  ])("have the result %s", async (outcome, errors, response) => {
    fn.fetch.mockImplementation(response);
    await fn.send(statement);
    await vi.waitFor(() => expect(reads()).toEqual([expect.objectContaining({ dim_1: "statement", dim_2: outcome, error_count: errors })]));
  });

  it("have a reached limit, which is not a failure, and a receipt", async () => {
    await fn.send({ ...statement, extractionType: "donation_receipt" });
    fn.db.rpcs.count_document_read = () => "reader";
    await fn.send(statement);
    await vi.waitFor(() => expect(reads().map(({ dim_1, dim_2, error_count }) => [dim_1, dim_2, error_count])).toEqual([["donation_receipt", "ok", 0], ["statement", "limit", 0]]));
  });

  it("don't have a file that was refused, and never stop a reading", async () => {
    await fn.send({ ...statement, mimeType: "text/html" });
    fn.db.rpcs.increment_counters = () => { throw new Error("down"); };
    expect((await fn.send(statement)).status).toBe(200);
    expect(fn.db.counted).toEqual([]);
  });
});
