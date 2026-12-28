/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  GEMINI_MODEL,
  aggregateLegacyData,
  anonymizedLogEntry,
  buildGeminiExtractionRequest,
  readCurrencyCode,
} from "../../../supabase/functions/parse-financial-document/extractionConfig";
import {
  GOLDEN_CASES,
  type GoldenStatementCase,
} from "../../../evals/document-extraction/golden-cases";
import { checkStatementCase } from "../../../evals/document-extraction/run-extraction-evals";

it.each(["parse-financial-document", "track-zakat-calculation"])("%s keeps people's amounts out of its logs", (name) => {
  const source = fs.readFileSync(path.resolve(__dirname, `../../../supabase/functions/${name}/index.ts`), "utf8");
  const logged = source.match(/console\.\w+\(.*\);/g)!;
  expect(logged.length).toBeGreaterThan(0);
  for (const line of logged) {
    expect(line).not.toMatch(/JSON\.stringify\((data|args|extractedData|lineItems)\b|", .*\b(totalAssets|zakatDue)\b/);
  }
});

it("logs only a rounded total and counts for a document", () => {
  const entry = anonymizedLogEntry([
    { description: "Jane Doe checking 4417", amount: 12345.67, inferredCategory: "CASH_CHECKING" },
    { description: "VTI", amount: 40210, inferredCategory: "INVESTMENT_STOCK" },
  ], "BROKERAGE");
  expect(entry).toEqual({ accountType: "BROKERAGE", amountsFound: 2, totalToNearest1000: 53000 });
});

it("keeps only a currency code", () => {
  expect(["GBP", " usd", "£", "pounds", "", undefined, 5].map(readCurrencyCode)).toEqual(["GBP", "USD", undefined, undefined, undefined, undefined, undefined]);
});

describe("extractionConfig", () => {
  it("uses gemini-helium as the default model", () => {
    expect(GEMINI_MODEL).toBe("gemini-helium");
  });

  it("maps standard asset and liability categories accurately", () => {
    const result = aggregateLegacyData([
      { description: "Roth IRA", amount: 28000, inferredCategory: "RETIREMENT_ROTH" },
      { description: "BTC", amount: 18500, inferredCategory: "CRYPTO" },
      { description: "stETH", amount: 6200, inferredCategory: "CRYPTO_STAKED" },
      { description: "Gold Bars", amount: 9400, inferredCategory: "COMMODITY_GOLD" },
      { description: "Silver Coins", amount: 1800, inferredCategory: "COMMODITY_SILVER" },
      { description: "Visa", amount: 3150, inferredCategory: "LIABILITY_CREDIT_CARD" },
      { description: "Electric Bill", amount: 150, inferredCategory: "EXPENSE_UTILITY" },
    ]);

    expect(result).toEqual({
      rothIRAContributions: 28000,
      cryptoCurrency: 18500,
      stakedAssets: 6200,
      goldInvestmentValue: 9400,
      silverInvestmentValue: 1800,
      creditCardBalance: 3150,
    });
  });

  it("applies retirement container overrides regardless of underlying holdings", () => {
    const holdings = [
      { description: "S&P 500", amount: 112500, inferredCategory: "INVESTMENT_STOCK" },
      { description: "Bond Index", amount: 37500, inferredCategory: "INVESTMENT_BOND" },
    ];

    expect(aggregateLegacyData(holdings, "RETIREMENT_401K")).toEqual({
      fourOhOneKVestedBalance: 150000,
    });
    expect(aggregateLegacyData(holdings, "ROTH_IRA")).toEqual({
      rothIRAContributions: 150000,
    });
    expect(aggregateLegacyData(holdings, "RETIREMENT_IRA")).toEqual({
      traditionalIRABalance: 150000,
    });
    expect(aggregateLegacyData(holdings, "HSA")).toEqual({
      hsaBalance: 150000,
    });
    expect(aggregateLegacyData(holdings, "EDUCATION_529")).toEqual({
      educationSavings: 150000,
    });
  });

  it("does not add a loan from a 401(k) to its balance", () => {
    expect(aggregateLegacyData([
      { description: "Vested balance", amount: 104182.77, inferredCategory: "RETIREMENT_401K" },
      { description: "Outstanding loan balance", amount: 6300, inferredCategory: "LIABILITY_LOAN" },
    ], "RETIREMENT_401K").fourOhOneKVestedBalance).toBe(104182.77);
  });

  it("builds statement and receipt Gemini payloads accurately", () => {
    const pdfPayload = buildGeminiExtractionRequest({
      documentType: "financial statement",
      extractionType: "financial_statement",
      mimeType: "application/pdf",
      documentBase64: "JVBERi0xLjQK",
    });

    expect(pdfPayload.toolConfig.functionCallingConfig.allowedFunctionNames).toEqual([
      "extract_financial_data",
    ]);
    expect(pdfPayload.contents[0].parts).toHaveLength(2);
    expect(pdfPayload.contents[0].parts[1]).toEqual({
      inlineData: { mimeType: "application/pdf", data: "JVBERi0xLjQK" },
    });

    const receiptPayload = buildGeminiExtractionRequest({
      documentType: "donation receipt",
      extractionType: "donation_receipt",
      mimeType: "text/plain",
      textContent: "Islamic Relief $1250",
    });

    expect(receiptPayload.toolConfig.functionCallingConfig.allowedFunctionNames).toEqual([
      "extract_donation_receipt",
    ]);
    expect(receiptPayload.contents[0].parts).toHaveLength(1);
    expect((receiptPayload.contents[0].parts[0] as { text: string }).text).toContain(
      "Islamic Relief $1250"
    );
  });

  it("has valid inputs/files for all 11 golden extraction cases", () => {
    const webRoot = path.resolve(__dirname, "../../..");
    expect(GOLDEN_CASES).toHaveLength(11);

    for (const testCase of GOLDEN_CASES) {
      expect(Boolean(testCase.textContent || testCase.filePath)).toBe(true);
      if (testCase.filePath) {
        expect(fs.existsSync(path.join(webRoot, testCase.filePath))).toBe(true);
      }
    }
  });

  it("rejects duplicate holdings in fully specified golden statement checks", () => {
    const fidelityCase = GOLDEN_CASES.find(
      (c): c is GoldenStatementCase => c.id === "fidelity-brokerage"
    )!;

    const validArgs = {
      documentDate: "2026-10-31",
      accountType: "BROKERAGE",
      accountId: "5678",
      currency: "USD",
      lineItems: [
        { description: "Cash Sweep", amount: 4250, inferredCategory: "CASH_SAVINGS" },
        { description: "Vanguard ETF (VTI)", amount: 42000, inferredCategory: "INVESTMENT_STOCK" },
        { description: "Fidelity 500 (FXAIX)", amount: 18500, inferredCategory: "INVESTMENT_MUTUAL_FUND" },
      ],
    };
    expect(checkStatementCase(fidelityCase, validArgs)).toEqual([]);

    const duplicateArgs = {
      ...validArgs,
      lineItems: [
        ...validArgs.lineItems,
        { description: "Vanguard ETF (VTI)", amount: 42000, inferredCategory: "INVESTMENT_STOCK" },
      ],
    };
    const failures = checkStatementCase(fidelityCase, duplicateArgs);
    expect(failures.some((f) => f.includes("expected exactly 3, got 4"))).toBe(true);
    expect(failures.some((f) => f.includes("passiveInvestmentsValue: expected 60500, got 102500"))).toBe(true);
  });
});
