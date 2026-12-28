/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Shared configuration for financial document & donation receipt extraction.
 * Single source of truth imported by both the Supabase Edge Function and
 * the golden document extraction eval suite.
 */

import { MODELS } from "../_shared/models.ts";

export const GEMINI_MODEL = MODELS.google;

// --- Types & Interfaces ---

export interface ExtractionLineItem {
  description: string;
  amount: number;
  inferredCategory: string;
  confidence?: number;
}

export interface LegacyExtractedData {
  [key: string]: number;
}

// --- Unified Category → ZakatFormData Field Mapping ---
// This is the single source of truth for how extraction categories map to wizard fields.
// Category IDs must match those in src/lib/assetCategories.ts
export const CATEGORY_TO_FORM_FIELD: Record<string, string | null> = {
  CASH_CHECKING: "checkingAccounts",
  CASH_SAVINGS: "savingsAccounts",
  CASH_ON_HAND: "cashOnHand",
  CASH_DIGITAL_WALLET: "digitalWallets",
  INVESTMENT_STOCK: "passiveInvestmentsValue",
  INVESTMENT_MUTUAL_FUND: "passiveInvestmentsValue",
  INVESTMENT_BOND: "investmentFunds.fixed_income",
  INVESTMENT_ACTIVE: "activeInvestments",
  INVESTMENT_REIT: "reitsValue",
  INCOME_DIVIDEND: "dividends",
  RETIREMENT_401K: "fourOhOneKVestedBalance",
  RETIREMENT_IRA: "traditionalIRABalance",
  RETIREMENT_ROTH: "rothIRAContributions",
  RETIREMENT_HSA: "hsaBalance",
  EDUCATION_529: "educationSavings",
  PENSION_EQUITY: "pensionFunds.equity",
  PENSION_SHARIAH: "pensionFunds.shariah",
  PENSION_MIXED: "pensionFunds.mixed",
  PENSION_PROPERTY: "pensionFunds.property",
  PENSION_FIXED_INCOME: "pensionFunds.fixed_income",
  CRYPTO: "cryptoCurrency",
  CRYPTO_STAKED: "stakedAssets",
  COMMODITY_GOLD: "goldInvestmentValue",
  COMMODITY_SILVER: "silverInvestmentValue",
  LIABILITY_CREDIT_CARD: "creditCardBalance",
  LIABILITY_LOAN: "studentLoansDue",
  OTHER: "cashOnHand",

  // Legacy category IDs (backward compat with old extractions in DB)
  INVESTMENT_EQUITY: "passiveInvestmentsValue",
  INVESTMENT_FIXED_INCOME: "investmentFunds.fixed_income",
  INCOME_INTEREST: null,
  EXPENSE_UTILITY: null,
  EXPENSE_GROCERY: null,
  EXPENSE_TRANSPORT: null,
  EXPENSE_INSURANCE: null,
};

export function mapLineItemToLegacyField(item: ExtractionLineItem): string | null {
  const cat = item.inferredCategory.toUpperCase();
  return CATEGORY_TO_FORM_FIELD[cat] ?? null;
}

/** The types that the model can choose from. Only these are counted. */
export const ACCOUNT_TYPES = [
  "CHECKING", "SAVINGS", "BROKERAGE", "RETIREMENT_401K", "RETIREMENT_IRA", "ROTH_IRA", "PENSION", "HSA", "EDUCATION_529", "CRYPTO_WALLET", "OTHER",
];

// Account type override map: retirement, HSA and 529 wrappers override per-line mapping
export const ACCOUNT_TYPE_OVERRIDE: Record<string, string> = {
  RETIREMENT_401K: "fourOhOneKVestedBalance",
  RETIREMENT_IRA: "traditionalIRABalance",
  ROTH_IRA: "rothIRAContributions",
  HSA: "hsaBalance",
  EDUCATION_529: "educationSavings",
};

// Aggregates granular line items into the flat legacy format
export function aggregateLegacyData(
  lineItems: ExtractionLineItem[],
  accountType?: string
): LegacyExtractedData {
  const legacyData: LegacyExtractedData = {};
  const overrideField = accountType ? ACCOUNT_TYPE_OVERRIDE[accountType] : null;

  for (const item of lineItems) {
    // A loan from a 401(k) is not part of its balance
    const isDebt = item.inferredCategory.toUpperCase().startsWith("LIABILITY");
    const field = (!isDebt && overrideField) || mapLineItemToLegacyField(item);
    if (field) {
      legacyData[field] = (legacyData[field] || 0) + item.amount;
    }
  }

  return legacyData;
}

/** An ISO currency code, or undefined when the model gave none or something else. */
export const readCurrencyCode = (value: unknown): string | undefined =>
  typeof value === "string" && /^[A-Z]{3}$/.test(value.trim().toUpperCase()) ? value.trim().toUpperCase() : undefined;

/** What the logs may keep about a document: no exact amounts, names, account details or text. */
export function anonymizedLogEntry(lineItems: ExtractionLineItem[], accountType: string) {
  const total = lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  return { accountType, amountsFound: lineItems.length, totalToNearest1000: Math.round(total / 1000) * 1000 };
}

// --- PROMPT REGISTRY ---

export const STATEMENT_PROMPT = `You are an expert financial auditor for Zakat purification.

OBJECTIVE:
Extract every financial line item (holdings, balances, positions) from the document with extreme precision. Do not aggregate values yourself. List them individually so they can be classified correctly.

IMPORTANT: Only extract ASSET HOLDINGS and BALANCES. Do NOT extract expenses, transactions, or payment activity. Focus on what the person OWNS, not what they spent.

OUTPUT CATEGORIES (use EXACTLY these IDs for inferredCategory):
- CASH_CHECKING: Checking and current account balances
- CASH_SAVINGS: Savings accounts, Money Market accounts, CDs, cash ISAs
- CASH_ON_HAND: Physical cash
- CASH_DIGITAL_WALLET: PayPal, Venmo, Apple Cash balances
- INVESTMENT_STOCK: Individual stocks, stock ETFs, sukuk (e.g. AAPL, VTI, SPY)
- INVESTMENT_MUTUAL_FUND: Mutual funds (e.g. VFIAX, FXAIX)
- INVESTMENT_BOND: Bonds, Treasuries, bond funds and bond ETFs (e.g. BND, AGG, VBTLX), but not sukuk
- INVESTMENT_ACTIVE: Day trading positions, options contracts
- INVESTMENT_REIT: Real Estate Investment Trusts
- INCOME_DIVIDEND: Dividend payments or accumulated dividends
- RETIREMENT_401K: 401(k), 403(b), 457 plan balances
- RETIREMENT_IRA: Traditional IRA, SEP IRA
- RETIREMENT_ROTH: Roth IRA balances
- RETIREMENT_HSA: Health Savings Account balances
- EDUCATION_529: 529 plan balances (US college savings), but not ABLE (529A) or Coverdell accounts
- PENSION_EQUITY: UK pension money in share (equity) funds
- PENSION_SHARIAH: UK pension money in a Shariah or Islamic fund
- PENSION_MIXED: UK pension money in a fund that mixes shares and bonds, such as multi-asset, balanced, lifestyle, target date or default funds
- PENSION_PROPERTY: UK pension money in property funds
- PENSION_FIXED_INCOME: UK pension money in bond, gilt or cash funds
- CRYPTO: Bitcoin, Ethereum, cryptocurrency holdings
- CRYPTO_STAKED: Staked cryptocurrency or DeFi positions
- COMMODITY_GOLD: Gold holdings (physical or ETFs like GLD)
- COMMODITY_SILVER: Silver holdings (physical or ETFs like SLV)
- LIABILITY_CREDIT_CARD: Credit card debt/balance
- LIABILITY_LOAN: Loans, mortgages, student debt
- OTHER: Anything that doesn't fit above categories

DISTINGUISHING RULES:
- Individual stocks (AAPL, MSFT, GOOG) and stock ETFs (VTI, SPY, QQQ) → INVESTMENT_STOCK
- A fund that holds bonds → INVESTMENT_BOND, whatever its ticker looks like
- A fund that holds physical gold or silver → COMMODITY_GOLD or COMMODITY_SILVER. A fund of mining companies → INVESTMENT_STOCK
- Other mutual funds with 5-letter tickers ending in X (VFIAX, FXAIX) → INVESTMENT_MUTUAL_FUND
- "Cash & Cash Equivalents" or "Sweep" in a brokerage account → CASH_SAVINGS
- Day trading or options → INVESTMENT_ACTIVE
- If a brokerage holds BOTH stocks and a cash sweep, create SEPARATE line items for each

VESTING (401(k), 403(b), 457 and other US workplace plans):
- If the statement shows a vested balance that is lower than the total balance, extract the vested balance as ONE line item with the category RETIREMENT_401K. Do NOT extract the funds, the sources or the total, because they include employer money that the person does not own yet.
- If everything is vested, or the statement says nothing about vesting, extract each fund.
- Never extract shares, options or awards that have not vested.

STATEMENTS THAT COVER SEVERAL ACCOUNTS:
- Call the function once, with the line items of every account.
- Everything held inside a retirement account, HSA or 529 plan gets the category of that account (RETIREMENT_401K, RETIREMENT_IRA, RETIREMENT_ROTH, RETIREMENT_HSA or EDUCATION_529), also its funds, bonds and cash. The accountType is "OTHER".

529 PLANS:
- Extract what the plan is worth today. If the portfolios or funds are listed, extract each one and not the total.
- Never extract contributions, earnings, growth or withdrawals. They are already in the balance or no longer in the plan.

UK PENSIONS (workplace pension, personal pension, stakeholder pension, SIPP):
- Every holding in the pension gets a PENSION_ category, also shares, bonds and cash. The accountType is "PENSION".
- Extract what the pension is worth today: the fund value, plan value or pot. If the funds are listed, extract each fund and not the total.
- Never extract a forecast of what it could be worth or pay later, a yearly or monthly income, contributions, tax relief, charges, or last year's value.
- If the type of fund is not shown, use PENSION_EQUITY with a confidence of 0.5.
- Final salary, career average and other defined benefit pensions, and the State Pension, have no pot. Extract nothing for them, not even a transfer value.

CRITICAL EXTRACTION RULES:
1. Extract exact amounts as numbers (no currency symbols).
2. Extract the 'description' exactly as it appears on the statement.
3. Provide a 'confidence' score (0.0 to 1.0) for the amount and its category together. If any digit of the amount is blurred, faint or could be another digit, the score is 0.5 or lower, however sure you are of the category.
4. For each distinct holding or balance, create a separate line item.

DATE EXTRACTION (CRITICAL):
- Look for "Statement Date", "Statement Period", "As of", or similar.
- The date MUST be a real date from the document, NOT made up.
- **CONVERSION REQUIRED:** You MUST convert the found date to **YYYY-MM-DD** format.
- Financial statements are historical - dates should be in the PAST.
- If you cannot find a clear date, leave empty.

CURRENCY:
- Extract the 'currency' of the amounts as its ISO code: "USD" for US dollars, "GBP" for pounds.
- Judge by the symbol or code beside the amounts, and by the bank's country when a symbol such as "$" fits several.
- If the document does not show it, leave empty. Never convert an amount.

ACCOUNT IDENTIFICATION (CRITICAL):
- Extract the 'institutionName' (e.g., "Charles Schwab", "Chase").
- Extract the 'accountName' (e.g., "Brokerage", "Checking", "Roth IRA").
- **Extract the 'accountId'**: The last 4 digits of the account number.
  - Look for "Account #", "Account Number", or patterns like "***5678".
  - Return ONLY the last 4 digits (e.g., "5678").
  - This is VITAL to distinguish multiple accounts at the same bank.

ACCOUNT TYPE DETECTION (CRITICAL):
Determine the accountType — the type of CONTAINER this statement is from:
- "401(k)", "401K", "403(b)", "457", "TSP" -> accountType = "RETIREMENT_401K"
- "Roth IRA" -> accountType = "ROTH_IRA"
- "Traditional IRA", "SEP IRA", "SIMPLE IRA", "IRA" -> accountType = "RETIREMENT_IRA"
- UK workplace or personal pension, "SIPP" -> accountType = "PENSION"
- "HSA", "Health Savings" -> accountType = "HSA"
- "529", "529 plan", "529 college savings" -> accountType = "EDUCATION_529". An ABLE (529A) or Coverdell account is not one: accountType = "BROKERAGE"
- "Brokerage", "Individual", "Joint", "Taxable", "Stocks and Shares ISA" -> accountType = "BROKERAGE"
- "Checking", "Current account" -> accountType = "CHECKING"
- "Savings", "Money Market", "Cash ISA" -> accountType = "SAVINGS"
- "Crypto", "Digital Assets" -> accountType = "CRYPTO_WALLET"
- Otherwise -> accountType = "OTHER"

IMPORTANT: The accountType describes the CONTAINER, not the contents.
A 401(k) account that holds stocks and mutual funds is still accountType = "RETIREMENT_401K".
Do NOT let the individual holdings change the accountType.
`;

export const RECEIPT_PROMPT = `You are an expert at parsing donation receipts and tax acknowledgement letters for Zakat tracking.

OBJECTIVE:
Extract structured details from a donation receipt.

CRITICAL FIELDS TO EXTRACT:
1. **Organization Name**: The Name of the charity or non-profit receiving the funds.
2. **Donation Amount**: The numeric value of the donation.
3. **Date**: The date the donation was made (YYYY-MM-DD). this is CRITICAL.
4. **Tax ID**: The EIN or Tax ID of the organization if present.
5. **Address**: The physical address of the organization if present.
6. **Donor Name**: The name of the person who donated.

RULES:
- If the document contains multiple donations (e.g. a yearly summary), extract the TOTAL amount for the 'donationAmount', or the most recent specific donation if ambiguous.
- Convert dates to YYYY-MM-DD.
- Return null for missing fields.
`;

// --- TOOL DEFINITIONS ---

export const TOOLS_STATEMENT = [
  {
    functionDeclarations: [
      {
        name: "extract_financial_data",
        description: "Extract structured financial line items from document",
        parameters: {
          type: "object",
          properties: {
            lineItems: {
              type: "array",
              description: "List of extracted line items.",
              items: {
                type: "object",
                properties: {
                  description: { type: "string", description: "Description as shown on statement" },
                  amount: { type: "number", description: "Numeric value" },
                  inferredCategory: {
                    type: "string",
                    description: "One of the OUTPUT CATEGORIES (exact ID)",
                  },
                  confidence: { type: "number", description: "Confidence 0.0-1.0 in the amount and the category. 0.5 or lower if any digit is hard to read" },
                },
                required: ["description", "amount", "inferredCategory"],
              },
            },
            summary: { type: "string", description: "Brief summary of the document" },
            documentDate: { type: "string", description: "Statement date in YYYY-MM-DD format." },
            currency: { type: "string", description: "ISO code of the amounts, such as USD or GBP" },
            institutionName: { type: "string", description: "Financial institution name" },
            accountName: { type: "string", description: "Account type/nickname" },
            accountId: { type: "string", description: "Last 4 digits of account number" },
            accountType: {
              type: "string",
              enum: ACCOUNT_TYPES,
              description:
                "The account container type (e.g. RETIREMENT_401K for a 401k holding stocks)",
            },
            notes: { type: "string", description: "Any important notes" },
          },
          required: ["lineItems", "summary", "documentDate", "institutionName", "accountName"],
        },
      },
    ],
  },
];

export const TOOLS_RECEIPT = [
  {
    functionDeclarations: [
      {
        name: "extract_donation_receipt",
        description: "Extract details from a donation receipt",
        parameters: {
          type: "object",
          properties: {
            organizationName: { type: "string", description: "Name of the charity" },
            donationAmount: { type: "number", description: "Total amount donated" },
            donationDate: { type: "string", description: "Date of donation (YYYY-MM-DD)" },
            taxId: { type: "string", description: "EIN/Tax ID of the charity" },
            address: { type: "string", description: "Address of the charity" },
            donorName: { type: "string", description: "Name of the donor" },
            paymentMethod: { type: "string", description: "Credit Card, Check, ACH, etc." },
            campaign: { type: "string", description: "Campaign or Fund name if specified" },
          },
          required: ["organizationName", "donationAmount", "donationDate"],
        },
      },
    ],
  },
];

export interface BuildExtractionRequestOptions {
  documentType: string;
  extractionType?: "financial_statement" | "donation_receipt" | string;
  mimeType: string;
  documentBase64?: string;
  textContent?: string;
}

export function buildGeminiExtractionRequest({
  documentType,
  extractionType = "financial_statement",
  mimeType,
  documentBase64,
  textContent,
}: BuildExtractionRequestOptions) {
  const isReceipt = extractionType === "donation_receipt";
  const systemPrompt = isReceipt ? RECEIPT_PROMPT : STATEMENT_PROMPT;
  const tools = isReceipt ? TOOLS_RECEIPT : TOOLS_STATEMENT;
  const allowedFunctionName = isReceipt ? "extract_donation_receipt" : "extract_financial_data";

  const userPrompt = textContent
    ? `Analyze this ${documentType} and extract data.\n\n${textContent}`
    : `Analyze this ${documentType} and extract data.`;

  const parts: Array<
    { text: string } | { inlineData: { mimeType: string; data: string } }
  > = [{ text: systemPrompt + "\n\n" + userPrompt }];

  if (documentBase64 && (mimeType.startsWith("image/") || mimeType === "application/pdf")) {
    parts.push({
      inlineData: {
        mimeType,
        data: documentBase64,
      },
    });
  }

  return {
    contents: [{ parts }],
    tools,
    toolConfig: {
      functionCallingConfig: {
        mode: "ANY",
        allowedFunctionNames: [allowedFunctionName],
      },
    },
  };
}
