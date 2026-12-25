// @vitest-environment node
/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import fs from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { ROOT_FUNCTIONS, WEB_FUNCTIONS } from "./harness";

const files = fs.readdirSync(ROOT_FUNCTIONS, { recursive: true, encoding: "utf8" }).filter(file => file.endsWith(".ts"));

/** Lovable needs fetch-daily-nisab in one piece. Its own test runs against both copies. */
const DIFFERENT_ON_PURPOSE = [path.join("fetch-daily-nisab", "index.ts")];
const copies = files.filter(file => fs.existsSync(path.join(WEB_FUNCTIONS, file)) && !DIFFERENT_ON_PURPOSE.includes(file));

it("finds the copies", () => expect(copies.length).toBeGreaterThanOrEqual(6));

it.each(copies)("%s is the same in both function folders", (file) => {
  expect(fs.readFileSync(path.join(ROOT_FUNCTIONS, file), "utf8")).toBe(fs.readFileSync(path.join(WEB_FUNCTIONS, file), "utf8"));
});
