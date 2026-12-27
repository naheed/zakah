// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadFunction, reply, type EdgeFunction } from "./harness";

const keys = { PLAID_CLIENT_ID: "client", PLAID_SECRET: "plaid-secret", PLAID_ENCRYPTION_KEY: "master-key" };
const headers = { Authorization: "Bearer my-token" };
let fn: EdgeFunction;

async function load(name: string) {
  fn = await loadFunction(name);
  Object.assign(fn.env, keys);
  fn.db.users["my-token"] = { id: "user-me" };
}

/** Answers Plaid requests by the end of their address. */
const plaidAnswers = (answers: Record<string, () => Response>) => fn.fetch.mockImplementation(async url => {
  const found = Object.entries(answers).find(([end]) => String(url).endsWith(end));
  if (!found) throw new Error(`Unexpected request to ${url}`);
  return found[1]();
});

describe.each(["plaid-link-token", "plaid-exchange-token"])("%s", (name) => {
  beforeEach(() => load(name));

  it.each([["nobody", {}], ["an unknown token", { Authorization: "Bearer stolen" }], ["a password", { Authorization: "Basic abc" }]])(
    "refuses %s before it contacts the bank service", async (_name, sent) => {
      expect((await fn.send({ public_token: "public" }, { headers: sent as Record<string, string> })).status).toBe(401);
      expect(fn.fetch).not.toHaveBeenCalled();
    });
});

describe("plaid-link-token", () => {
  beforeEach(() => load("plaid-link-token"));

  it("asks for a link for the signed-in person", async () => {
    plaidAnswers({ "/link/token/create": () => reply({ link_token: "link-1", expiration: "soon", request_id: "r" }) });
    expect(await (await fn.send({}, { headers })).json()).toEqual({ link_token: "link-1", expiration: "soon" });
    expect(JSON.parse(fn.fetch.mock.calls[0][1]!.body as string)).toMatchObject({ user: { client_user_id: "user-me" }, country_codes: ["US"] });
  });

  it.each([
    [{ kind: "investments" }, { products: ["investments"] }],
    [{ kind: "bank" }, { products: ["transactions"], transactions: { days_requested: 30 }, additional_consented_products: ["investments"] }],
    [{}, { products: ["transactions"] }], // An older version of the website
  ])("asks only for what %o needs", async (body, products) => {
    plaidAnswers({ "/link/token/create": () => reply({ link_token: "link-1" }) });
    await fn.send(body, { headers });
    const sent = JSON.parse(fn.fetch.mock.calls[0][1]!.body as string);
    expect(sent).toMatchObject(products);
    if (body.kind === "investments") expect(JSON.stringify(sent)).not.toContain("transactions");
  });

  it("passes on the bank service's message", async () => {
    plaidAnswers({ "/link/token/create": () => reply({ error_message: "invalid client" }, 400) });
    expect(await (await fn.send({}, { headers })).json()).toEqual({ error: "invalid client" });
  });
});

describe("plaid-exchange-token", () => {
  const account = {
    account_id: "acc-1", name: "Checking", official_name: null, type: "depository", subtype: "checking", mask: "4417",
    balances: { current: 1500.5, available: null, iso_currency_code: null },
  };
  const holding = {
    account_id: "acc-1", security_id: "sec-1", quantity: 10, cost_basis: 900, institution_price: 101, institution_value: 1010,
    iso_currency_code: "USD", institution_price_as_of: "2026-03-01",
  };
  const answers = {
    "/exchange": () => reply({ access_token: "access-secret-1", item_id: "item-1" }),
    "/accounts/get": () => reply({ accounts: [account] }),
    "/holdings/get": () => reply({ holdings: [holding], securities: [{ security_id: "sec-1", name: "Index fund", ticker_symbol: "VTI", type: "etf" }] }),
  };
  const exchange = () => fn.send({ public_token: "public", institution: { institution_id: "ins_1", name: "First Bank" } }, { headers });
  beforeEach(() => load("plaid-exchange-token"));

  it("returns balances and holdings to the browser, which encrypts them", async () => {
    plaidAnswers(answers);
    const body = await (await exchange()).json();
    expect(body.accounts).toEqual([expect.objectContaining({ account_id: "acc-1", balance_current: 1500.5, balance_available: null, balance_iso_currency_code: "USD" })]);
    expect(body.holdings).toEqual([expect.objectContaining({ ticker_symbol: "VTI", security_type: "etf", institution_value: 1010, cost_basis: 900 })]);
  });

  it("stores only the encrypted token, and never returns or logs it", async () => {
    plaidAnswers(answers);
    const text = await (await exchange()).text();
    expect(Object.keys(fn.db.tables)).toEqual(["plaid_items"]);
    const [item] = fn.db.rows("plaid_items");
    expect(item).toMatchObject({ user_id: "user-me", item_id: "item-1" });
    // The browser adds the bank's name, encrypted
    expect(JSON.stringify(item) + fn.logs()).not.toMatch(/First Bank|ins_1/);
    for (const place of [JSON.stringify(item), Buffer.from(item.access_token as string, "base64").toString("latin1"), text, fn.logs()]) {
      expect(place).not.toContain("access-secret-1");
    }
    expect(fn.logs()).not.toMatch(/1500|1010/);
  });

  it("works for a bank without investments", async () => {
    plaidAnswers({ ...answers, "/holdings/get": () => reply({ error_message: "PRODUCTS_NOT_SUPPORTED" }, 400) });
    expect(await (await exchange()).json()).toMatchObject({ success: true, accounts_count: 1, holdings: [] });
  });

  it.each([
    ["the bank service refuses the token", { ...answers, "/exchange": () => reply({ error_message: "expired" }, 400) }],
    ["the balances cannot be read", { ...answers, "/accounts/get": () => reply({ error_message: "login required" }, 400) }],
  ])("reports an error when %s", async (_name, changed) => {
    plaidAnswers(changed);
    const response = await exchange();
    expect(response.status).toBe(400);
    expect((await response.json()).success).toBeUndefined();
  });

  describe("when it reads only once", () => {
    const readOnce = () => fn.send({ public_token: "public", read_once: true }, { headers });
    const removals = () => fn.fetch.mock.calls.filter(([url]) => String(url).endsWith("/item/remove")).map(([, init]) => JSON.parse(init!.body as string).access_token);

    it("ends the connection and keeps nothing of it", async () => {
      plaidAnswers({ ...answers, "/item/remove": () => reply({}) });
      expect(await (await readOnce()).json()).toMatchObject({ success: true, disconnected: true, accounts_count: 1, holdings: [{ institution_value: 1010 }] });
      expect(removals()).toEqual(["access-secret-1"]);
      expect(fn.db.rows("plaid_items")).toEqual([]);
    });

    it("also ends it when the balances cannot be read", async () => {
      plaidAnswers({ ...answers, "/accounts/get": () => reply({ error_message: "login required" }, 400), "/item/remove": () => reply({}) });
      expect((await readOnce()).status).toBe(400);
      expect(removals()).toHaveLength(1);
      expect(fn.db.rows("plaid_items")).toEqual([]);
    });

    it("also ends it when it could not be stored", async () => {
      fn.db.failing.add("insert plaid_items");
      plaidAnswers({ ...answers, "/item/remove": () => reply({}) });
      expect((await readOnce()).status).toBe(400);
      expect(removals()).toHaveLength(1);
    });

    it("tries twice, and then keeps the token so that it can still be ended", async () => {
      plaidAnswers({ ...answers, "/item/remove": () => reply({ error_code: "INTERNAL_SERVER_ERROR" }, 500) });
      expect(await (await readOnce()).json()).toMatchObject({ success: true, disconnected: false, accounts_count: 1 });
      expect(removals()).toHaveLength(2);
      expect(fn.db.rows("plaid_items")).toHaveLength(1);
      expect(fn.logs()).toContain("could not be ended");
    });
  });

  it("counts how it went, without the person, the bank or an amount", async () => {
    const counted = () => fn.db.counted.map(({ dim_1, error_count }) => [dim_1, error_count]);
    plaidAnswers(answers);
    await exchange();
    plaidAnswers({ ...answers, "/exchange": () => reply({ error_message: "expired" }, 400) });
    await exchange();
    await vi.waitFor(() => expect(counted()).toEqual([["linked", 0], ["failed", 1]]));
    expect(fn.db.counted[0]).toEqual({ event_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), surface: "web", metric_name: "bank_link", dim_1: "linked", error_count: 0 });
  });

  it("needs the one-time token", async () => {
    expect((await fn.send({}, { headers })).status).toBe(400);
  });
});

describe("plaid-cleanup-all", () => {
  async function withItems() {
    await load("plaid-exchange-token");
    plaidAnswers({ "/exchange": () => reply({ access_token: "access-secret-1", item_id: "item-1" }), "/accounts/get": () => reply({ accounts: [] }) });
    await fn.send({ public_token: "public" }, { headers });
    const [good] = fn.db.rows("plaid_items");
    await load("plaid-cleanup-all");
    fn.db.tables.plaid_items = [good, { id: "broken", access_token: "AAAA" }];
  }

  it.each([[undefined, "x"], ["right", "wrong"], ["right", undefined]])("refuses when the server's secret is %s and the caller sends %s", async (secret, sent) => {
    await withItems();
    fn.env.PLAID_CLEANUP_SECRET = secret;
    const response = await fn.send({}, { headers: sent ? { "x-plaid-cleanup-secret": sent } : {} });
    expect(response.status).toBe(401);
    expect(fn.db.rows("plaid_items")).toHaveLength(2);
  });

  it("revokes with the real token, deletes every connection and reports the ones it could not revoke", async () => {
    await withItems();
    fn.env.PLAID_CLEANUP_SECRET = "right";
    plaidAnswers({ "/item/remove": () => reply({}) });
    const response = await fn.send({}, { headers: { "x-plaid-cleanup-secret": "right" } });
    expect(await response.json()).toMatchObject({ success: true, revoked: 1, deleted: 2, errors: 1 });
    expect(JSON.parse(fn.fetch.mock.calls[0][1]!.body as string).access_token).toBe("access-secret-1");
    expect(fn.db.rows("plaid_items")).toEqual([]);
  });
});

describe("disconnect-banks", () => {
  /** Two connections of this person, as plaid-exchange-token stores them, and one of somebody else. */
  beforeEach(async () => {
    await load("plaid-exchange-token");
    fn.fetch.mockImplementation(async url => reply(String(url).endsWith("/exchange") ? { access_token: "access-secret-1", item_id: "i" } : { accounts: [] }));
    await fn.send({ public_token: "public" }, { headers });
    const [item] = fn.db.rows("plaid_items");
    await load("disconnect-banks");
    fn.db.tables.plaid_items = [{ ...item, id: "a" }, { ...item, id: "b" }, { ...item, id: "c", user_id: "user-other" }];
  });
  const left = () => fn.db.rows("plaid_items").map(({ id }) => id);

  it("ends each of the person's connections with the real token, then deletes them", async () => {
    plaidAnswers({ "/item/remove": () => reply({}) });
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(fn.fetch.mock.calls.map(([, init]) => JSON.parse(init!.body as string).access_token)).toEqual(["access-secret-1", "access-secret-1"]);
    expect(left()).toEqual(["c"]);
    expect(fn.logs()).not.toContain("access-secret-1");
  });

  it("keeps a connection that could not be ended, so that it can be tried again", async () => {
    let calls = 0;
    plaidAnswers({ "/item/remove": () => (++calls === 1 ? reply({ error_code: "INTERNAL_SERVER_ERROR" }, 500) : reply({})) });
    expect((await fn.send({}, { headers })).status).toBe(502);
    expect(left()).toEqual(["a", "c"]);
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(left()).toEqual(["c"]);
    await vi.waitFor(() => expect(fn.db.counted.map(({ dim_1, count, error_count }) => [dim_1, count, error_count])).toEqual([["ended", 1, 0], ["failed", 1, 1], ["ended", 1, 0]]));
  });

  it.each([
    ["the server has another key", () => { fn.env.PLAID_ENCRYPTION_KEY = "another-key"; }, {}],
    ["Plaid does not know the token", () => {}, { error_code: "INVALID_ACCESS_TOKEN" }],
  ])("keeps the connections when %s", async (_name, prepare, answer) => {
    prepare();
    plaidAnswers({ "/item/remove": () => reply(answer, 400) });
    expect((await fn.send({}, { headers })).status).toBe(502);
    expect(left()).toEqual(["a", "b", "c"]);
  });

  it("deletes a connection that was already ended", async () => {
    plaidAnswers({ "/item/remove": () => reply({ error_code: "ITEM_NOT_FOUND" }, 400) });
    expect((await fn.send({}, { headers })).status).toBe(200);
    expect(left()).toEqual(["c"]);
  });

  it.each([
    ["the bank service is not configured", () => { fn.env.PLAID_SECRET = undefined; }],
    ["the connections cannot be read", () => { fn.db.failing.add("select plaid_items"); }],
  ])("deletes nothing when %s", async (_name, prepare) => {
    prepare();
    expect((await fn.send({}, { headers })).status).toBe(500);
    expect(left()).toEqual(["a", "b", "c"]);
  });

  it.each([["nobody", {}], ["an unknown token", { Authorization: "Bearer stolen" }]])("refuses %s", async (_name, sent) => {
    expect((await fn.send({}, { headers: sent as Record<string, string> })).status).toBe(401);
    expect(left()).toEqual(["a", "b", "c"]);
  });
});
