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
  buildGeminiExtractionRequest,
} from "../../../supabase/functions/parse-financial-document/extractionConfig";
import { GOLDEN_CASES } from "../../../evals/document-extraction/golden-cases";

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

  it("has valid inputs/files for all 6 golden extraction cases", () => {
    const webRoot = path.resolve(__dirname, "../../..");
    expect(GOLDEN_CASES).toHaveLength(6);

    for (const testCase of GOLDEN_CASES) {
      expect(Boolean(testCase.textContent || testCase.filePath)).toBe(true);
      if (testCase.filePath) {
        expect(fs.existsSync(path.join(webRoot, testCase.filePath))).toBe(true);
      }
    }
  });
});
