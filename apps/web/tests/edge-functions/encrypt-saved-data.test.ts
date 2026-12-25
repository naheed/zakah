// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { loadFunction, type EdgeFunction } from "./harness";
import { SAVED, SECRETS } from "./savedRows";
import { SAVED_TABLES, importKey, openRow } from "../../supabase/functions/_shared/savedData";

let fn: EdgeFunction;
const headers = { "x-encrypt-secret": "right" };
const apply = async () => (await fn.send({ apply: true }, { headers })).json();
const rows = () => JSON.stringify(SAVED_TABLES.map(table => fn.db.rows(table)));

beforeEach(async () => {
  fn = await loadFunction("encrypt-saved-data");
  fn.env.ENCRYPT_SAVED_DATA_SECRET = "right";
  Object.assign(fn.db.tables, structuredClone(SAVED));
});

afterEach(() => vi.restoreAllMocks());

it.each([[undefined, "x"], ["right", "wrong"], ["right", undefined], [undefined, undefined]])(
  "refuses when the server's secret is %s and the caller sends %s", async (secret, sent) => {
    fn.env.ENCRYPT_SAVED_DATA_SECRET = secret;
    expect((await fn.send({ apply: true }, { headers: sent ? { "x-encrypt-secret": sent } : {} })).status).toBe(401);
    expect(fn.db.tables).toEqual(SAVED);
  });

it.each([[{}], [{ apply: "true" }], ["not json"]])("only counts when it is sent %j", async (body) => {
  const result = await (await fn.send(body, { headers })).json();
  expect(result).toMatchObject({ applied: false, finished: true, people: 1, encrypted: 0 });
  expect(result.readable).toEqual(Object.fromEntries(SAVED_TABLES.map(table => [table, 1])));
  expect(fn.db.tables).toEqual({ ...SAVED, user_profiles: [] });
});

it("encrypts every row with a key that the person's browser can use", async () => {
  expect(await apply()).toMatchObject({ applied: true, finished: true, people: 1, encrypted: SAVED_TABLES.length, failed: 0 });
  for (const secret of SECRETS) expect(rows()).not.toContain(secret);

  const [profile] = fn.db.rows("user_profiles");
  expect(profile).toMatchObject({ id: "user-me", persistence_mode: "managed" });
  const key = await importKey(profile.managed_key as string);
  for (const table of SAVED_TABLES) {
    const { encrypted_payload: _new, ...opened } = await openRow(table, fn.db.rows(table)[0], key);
    const { encrypted_payload: _old, ...saved } = SAVED[table][0];
    expect(opened).toEqual(saved);
  }
});

it("answers and logs only counts", async () => {
  const text = JSON.stringify(await apply()) + fn.logs();
  for (const secret of [...SECRETS, "user-me", fn.db.rows("user_profiles")[0].managed_key as string]) expect(text).not.toContain(secret);
});

it("uses a key that exists, and finds nothing left the second time", async () => {
  await apply();
  const [{ managed_key: key }] = structuredClone(fn.db.rows("user_profiles"));
  fn.db.rows("donations").push({ ...SAVED.donations[0], id: "donation-2" });
  expect(await apply()).toMatchObject({ people: 1, encrypted: 1 });
  expect(fn.db.rows("user_profiles")).toEqual([expect.objectContaining({ managed_key: key })]);
  expect(await apply()).toMatchObject({ people: 0, encrypted: 0, readable: { donations: 0 } });
});

it("leaves people with a recovery phrase for their own browser", async () => {
  fn.db.rows("user_profiles").push({ id: "user-me", managed_key: null, encrypted_master_key: "locked", persistence_mode: "sovereign" });
  expect(await apply()).toMatchObject({ waitingForPhrase: 1, encrypted: 0 });
  expect(rows()).toContain("Relief Fund");
  expect(fn.db.rows("user_profiles")[0].managed_key).toBeNull();
});

it.each(["select asset_accounts", "upsert user_profiles"])("stops without changing a row when it fails to %s", async (step) => {
  fn.db.failing.add(step);
  expect((await fn.send({ apply: true }, { headers })).status).toBe(500);
  for (const table of SAVED_TABLES) expect(fn.db.rows(table)).toEqual(SAVED[table]);
});

it("reports rows that could not be saved, and keeps them", async () => {
  fn.db.failing.add("update donations");
  expect(await apply()).toMatchObject({ failed: 1, encrypted: SAVED_TABLES.length - 1 });
  expect(fn.db.rows("donations")).toEqual(SAVED.donations);
});

it("continues where it stopped, also when each run has time for one person only", async () => {
  const others = Array.from({ length: 4 }, (_, i) => `person-${i}`);
  for (const user_id of others) fn.db.rows("donations").push({ ...SAVED.donations[0], id: `donation-${user_id}`, user_id });
  let now = 0;
  vi.spyOn(Date, "now").mockImplementation(() => (now += 61_000));

  const answers = [];
  for (let after: string | undefined; ;) {
    const result = await (await fn.send({ apply: true, after }, { headers })).json();
    answers.push(result);
    if (result.finished) break;
    after = result.next;
    expect(answers.length).toBeLessThan(6);
  }
  expect(answers.map(({ people }) => people)).toEqual([1, 1, 1, 1, 1]);
  expect(answers.at(-1)).not.toHaveProperty("next");
  expect(JSON.stringify(answers)).not.toMatch(/person-|user-me/);
  for (const secret of SECRETS) expect(rows()).not.toContain(secret);
});
