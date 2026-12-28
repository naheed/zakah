/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Live Golden Document Extraction Eval Runner
 *
 * Benchmarks parse-financial-document's exact prompts & tool schemas against
 * any Gemini model using the golden cases.
 *
 * Usage:
 *   GEMINI_API_KEY=... npm run eval:extraction --workspace=apps/web
 *   GEMINI_API_KEY=... npm run eval:extraction --workspace=apps/web -- --model=gemini-3.5-flash-lite
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  GEMINI_MODEL,
  type ExtractionLineItem,
  aggregateLegacyData,
  buildGeminiExtractionRequest,
} from "../../supabase/functions/parse-financial-document/extractionConfig.ts";
import {
  GOLDEN_CASES,
  type GoldenExtractionCase,
  type GoldenReceiptCase,
  type GoldenStatementCase,
} from "./golden-cases.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "../..");

function parseModelArg(): string {
  const flag = process.argv.find((arg) => arg.startsWith("--model="));
  return flag ? flag.slice("--model=".length).trim() : GEMINI_MODEL;
}

function approxEqual(actual: number, expected: number, tolerancePct = 0.01): boolean {
  const absTol = Math.max(1, Math.abs(expected) * tolerancePct);
  return Math.abs(actual - expected) <= absTol;
}

export function checkStatementCase(
  testCase: GoldenStatementCase,
  args: Record<string, unknown>
): string[] {
  const failures: string[] = [];
  const lineItems = (Array.isArray(args.lineItems) ? args.lineItems : []) as ExtractionLineItem[];
  const accountType = typeof args.accountType === "string" ? args.accountType : "OTHER";
  const { expected } = testCase;

  if (expected.documentDate && args.documentDate !== expected.documentDate) {
    failures.push(`documentDate: expected "${expected.documentDate}", got "${args.documentDate}"`);
  }
  if (expected.accountType && accountType !== expected.accountType) {
    failures.push(`accountType: expected "${expected.accountType}", got "${accountType}"`);
  }
  if (expected.accountId && String(args.accountId ?? "") !== expected.accountId) {
    failures.push(`accountId: expected "${expected.accountId}", got "${args.accountId}"`);
  }
  if (expected.currency && args.currency !== expected.currency) {
    failures.push(`currency: expected "${expected.currency}", got "${args.currency}"`);
  }
  if (expected.minLineItems !== undefined && lineItems.length < expected.minLineItems) {
    failures.push(`lineItems.length: expected >= ${expected.minLineItems}, got ${lineItems.length}`);
  }
  if (expected.exactLineItems && lineItems.length !== expected.lineItems.length) {
    failures.push(
      `lineItems.length: expected exactly ${expected.lineItems.length}, got ${lineItems.length} (possible duplicate or extra items)`
    );
  }

  const matchedIndices = new Set<number>();
  for (const exp of expected.lineItems) {
    const matchIndex = lineItems.findIndex((item, idx) => {
      if (matchedIndices.has(idx)) return false;
      const amountOk = approxEqual(Number(item.amount), exp.amount);
      const descOk =
        !exp.descriptionIncludes ||
        String(item.description ?? "")
          .toLowerCase()
          .includes(exp.descriptionIncludes.toLowerCase());
      return amountOk && descOk;
    });
    if (matchIndex === -1) {
      failures.push(
        `Missing line item: category=${exp.category}, amount=${exp.amount}` +
          (exp.descriptionIncludes ? `, desc~"${exp.descriptionIncludes}"` : "")
      );
    } else {
      matchedIndices.add(matchIndex);
      const match = lineItems[matchIndex];
      if (
        testCase.id !== "vanguard-401k-container" &&
        match.inferredCategory !== exp.category
      ) {
        failures.push(
          `Category mismatch for ${exp.amount}: expected "${exp.category}", got "${match.inferredCategory}"`
        );
      }
    }
  }

  for (const forbidden of expected.forbiddenAmounts ?? []) {
    const bad = lineItems.find((item) => approxEqual(Math.abs(Number(item.amount)), forbidden, 0.005));
    if (bad) {
      failures.push(
        `Forbidden amount extracted: ${bad.amount} ("${bad.description}", ${bad.inferredCategory})`
      );
    }
  }

  if (expected.legacyTotals) {
    const aggregated = aggregateLegacyData(lineItems, accountType);
    for (const [field, expTotal] of Object.entries(expected.legacyTotals)) {
      const actual = aggregated[field] ?? 0;
      if (!approxEqual(actual, expTotal)) {
        failures.push(`aggregateLegacyData.${field}: expected ${expTotal}, got ${actual}`);
      }
    }
  }

  return failures;
}

function checkReceiptCase(
  testCase: GoldenReceiptCase,
  args: Record<string, unknown>
): string[] {
  const failures: string[] = [];
  const { expected } = testCase;

  const org = String(args.organizationName ?? "");
  if (!org.toLowerCase().includes(expected.organizationNameIncludes.toLowerCase())) {
    failures.push(`organizationName: expected ~"${expected.organizationNameIncludes}", got "${org}"`);
  }
  if (!approxEqual(Number(args.donationAmount), expected.donationAmount)) {
    failures.push(`donationAmount: expected ${expected.donationAmount}, got ${args.donationAmount}`);
  }
  if (args.donationDate !== expected.donationDate) {
    failures.push(`donationDate: expected "${expected.donationDate}", got "${args.donationDate}"`);
  }
  if (String(args.taxId ?? "") !== expected.taxId) {
    failures.push(`taxId: expected "${expected.taxId}", got "${args.taxId}"`);
  }
  const donor = String(args.donorName ?? "");
  if (!donor.toLowerCase().includes(expected.donorNameIncludes.toLowerCase())) {
    failures.push(`donorName: expected ~"${expected.donorNameIncludes}", got "${donor}"`);
  }

  return failures;
}

async function runCase(
  testCase: GoldenExtractionCase,
  model: string,
  apiKey: string
): Promise<{
  id: string;
  label: string;
  passed: boolean;
  ms: number;
  promptTokens?: number;
  outputTokens?: number;
  failures: string[];
}> {
  let documentBase64: string | undefined;
  let textContent = testCase.textContent;

  if (testCase.filePath) {
    const absPath = path.join(WEB_ROOT, testCase.filePath);
    if (testCase.mimeType === "application/pdf" || testCase.mimeType.startsWith("image/")) {
      documentBase64 = fs.readFileSync(absPath).toString("base64");
    } else {
      textContent = fs.readFileSync(absPath, "utf8");
    }
  }

  const requestBody = buildGeminiExtractionRequest({
    documentType: testCase.documentType,
    extractionType: testCase.extractionType,
    mimeType: testCase.mimeType,
    documentBase64,
    textContent,
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const started = Date.now();
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(requestBody),
  });
  const ms = Date.now() - started;

  if (!res.ok) {
    return {
      id: testCase.id,
      label: testCase.label,
      passed: false,
      ms,
      failures: [`HTTP ${res.status} from Gemini API`],
    };
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ functionCall?: { name?: string; args?: Record<string, unknown> } }>;
      };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const fnCall = data.candidates?.[0]?.content?.parts?.find((p) => p.functionCall)?.functionCall;
  if (!fnCall?.args) {
    return {
      id: testCase.id,
      label: testCase.label,
      passed: false,
      ms,
      failures: ["No functionCall returned by model"],
    };
  }

  const failures =
    testCase.extractionType === "donation_receipt"
      ? checkReceiptCase(testCase, fnCall.args)
      : checkStatementCase(testCase, fnCall.args);

  return {
    id: testCase.id,
    label: testCase.label,
    passed: failures.length === 0,
    ms,
    promptTokens: data.usageMetadata?.promptTokenCount,
    outputTokens: data.usageMetadata?.candidatesTokenCount,
    failures,
  };
}

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("Error: GEMINI_API_KEY environment variable is required.");
    process.exit(1);
  }

  const model = parseModelArg();
  console.log(`\n=== ZakatFlow Golden Document Extraction Evals ===`);
  console.log(`Model: ${model} | Cases: ${GOLDEN_CASES.length}\n`);

  let passed = 0;
  let totalMs = 0;
  let totalPromptTokens = 0;
  let totalOutputTokens = 0;

  for (const testCase of GOLDEN_CASES) {
    const result = await runCase(testCase, model, apiKey);
    totalMs += result.ms;
    totalPromptTokens += result.promptTokens ?? 0;
    totalOutputTokens += result.outputTokens ?? 0;

    const icon = result.passed ? "PASS" : "FAIL";
    const tokens =
      result.promptTokens !== undefined
        ? ` | tokens: ${result.promptTokens} in / ${result.outputTokens ?? 0} out`
        : "";
    console.log(`[${icon}] ${result.id} (${result.ms}ms${tokens}) — ${result.label}`);
    if (result.passed) {
      passed++;
    } else {
      for (const failure of result.failures) {
        console.log(`       - ${failure}`);
      }
    }
  }

  console.log(`\n=== Scorecard (${model}) ===`);
  console.log(`Passed: ${passed}/${GOLDEN_CASES.length}`);
  console.log(`Total latency: ${totalMs}ms`);
  console.log(`Total tokens: ${totalPromptTokens} in / ${totalOutputTokens} out`);

  if (passed !== GOLDEN_CASES.length) {
    process.exit(1);
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main().catch((err) => {
    console.error("Eval runner failed:", err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
