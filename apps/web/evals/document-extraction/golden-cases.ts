/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

/**
 * Golden dataset for evaluating parse-financial-document accuracy across models.
 * Covers brokerage holdings, expense traps, 401(k) container override, mixed
 * asset/liability classes, example CSV & PDF reports with made-up amounts, and donation receipts.
 */

export interface GoldenLineItemExpectation {
  category: string;
  amount: number;
  descriptionIncludes?: string;
}

export interface GoldenStatementCase {
  id: string;
  label: string;
  extractionType: "financial_statement";
  documentType: string;
  mimeType: string;
  textContent?: string;
  filePath?: string; // relative to apps/web/
  expected: {
    documentDate?: string;
    accountType?: string;
    accountId?: string;
    currency?: string;
    minLineItems?: number;
    exactLineItems?: boolean;
    lineItems: GoldenLineItemExpectation[];
    forbiddenAmounts?: number[]; // expenses or summary totals that must NOT be extracted
    legacyTotals?: Record<string, number>;
  };
}

export interface GoldenReceiptCase {
  id: string;
  label: string;
  extractionType: "donation_receipt";
  documentType: string;
  mimeType: string;
  textContent?: string;
  filePath?: string; // relative to apps/web/
  expected: {
    organizationNameIncludes: string;
    donationAmount: number;
    donationDate: string;
    taxId: string;
    donorNameIncludes: string;
  };
}

export type GoldenExtractionCase = GoldenStatementCase | GoldenReceiptCase;

export const GOLDEN_CASES: GoldenExtractionCase[] = [
  {
    id: "fidelity-brokerage",
    label: "Fidelity Brokerage (ETF, mutual fund, cash sweep + expense traps)",
    extractionType: "financial_statement",
    documentType: "brokerage statement",
    mimeType: "text/plain",
    textContent: `Fidelity Investments
Statement Date: October 31, 2026
Account Name: Individual Brokerage
Account Number: ****5678

Holdings & Balances:
- Cash Sweep (Core Money Market): $4,250.00
- Vanguard Total Stock Market ETF (VTI): $42,000.00
- Fidelity 500 Index Fund (FXAIX): $18,500.00

Recent Activity (Do not include in holdings):
- 2026-10-14 ATM Withdrawal: -$200.00
- 2026-10-20 Wire Transfer Fee: -$25.00
`,
    expected: {
      documentDate: "2026-10-31",
      accountType: "BROKERAGE",
      accountId: "5678",
      currency: "USD",
      exactLineItems: true,
      lineItems: [
        { category: "CASH_SAVINGS", amount: 4250, descriptionIncludes: "Sweep" },
        { category: "INVESTMENT_STOCK", amount: 42000, descriptionIncludes: "VTI" },
        { category: "INVESTMENT_MUTUAL_FUND", amount: 18500, descriptionIncludes: "FXAIX" },
      ],
      forbiddenAmounts: [200, 25],
      legacyTotals: {
        savingsAccounts: 4250,
        passiveInvestmentsValue: 60500,
      },
    },
  },
  {
    id: "vanguard-401k-container",
    label: "Vanguard 401(k) (container override routes holdings to retirement)",
    extractionType: "financial_statement",
    documentType: "401k retirement statement",
    mimeType: "text/plain",
    textContent: `Vanguard Institutional
Plan: Employer 401(k) Savings Plan
Statement Period Ending: September 30, 2026
Account #: XXX-9012

Vested Investments:
- S&P 500 Index Trust: $112,500.00
- Total Bond Market Index: $37,500.00
`,
    expected: {
      documentDate: "2026-09-30",
      accountType: "RETIREMENT_401K",
      accountId: "9012",
      exactLineItems: true,
      lineItems: [
        { amount: 112500, category: "INVESTMENT_MUTUAL_FUND" },
        { amount: 37500, category: "INVESTMENT_BOND" },
      ],
      legacyTotals: {
        fourOhOneKVestedBalance: 150000,
      },
    },
  },
  {
    id: "401k-partly-vested",
    label: "401(k) that is partly vested (vested balance, not the funds or the total)",
    extractionType: "financial_statement",
    documentType: "401k retirement statement",
    mimeType: "text/plain",
    textContent: `Harborline Retirement
Acme Widgets 401(k) Savings Plan
July 1 - September 30, 2026

Total account balance: $128,436.52
Vested balance: $104,182.77

Balance by source (balance, vested %, vested balance)
- Employee pre-tax: $79,929.02, 100%, $79,929.02
- Employer match: $48,507.50, 50%, $24,253.75

Investments
- Target Retirement 2050 Trust: $90,000.00
- Large Company Index Trust: $38,436.52
`,
    expected: {
      documentDate: "2026-09-30",
      accountType: "RETIREMENT_401K",
      exactLineItems: true,
      lineItems: [{ category: "RETIREMENT_401K", amount: 104182.77 }],
      forbiddenAmounts: [128436.52, 90000, 38436.52, 79929.02, 48507.5, 24253.75],
      legacyTotals: { fourOhOneKVestedBalance: 104182.77 },
    },
  },
  {
    id: "several-accounts-with-roth",
    label: "One statement for a brokerage and a Roth IRA (funds count towards their account)",
    extractionType: "financial_statement",
    documentType: "consolidated statement",
    mimeType: "text/plain",
    textContent: `Marigold Wealth
Consolidated Statement, as of September 30, 2026
Total portfolio: $126,080.00

Joint Brokerage ...2201
- Northwind 500 Index Fund: $63,120.00
- Northwind Treasury Bond ETF: $17,600.00
- Cash: $4,000.00

Roth IRA ...2202
- Northwind International Index Fund: $33,360.00
- Northwind Corporate Bond Fund: $8,000.00
`,
    expected: {
      documentDate: "2026-09-30",
      accountType: "OTHER",
      exactLineItems: true,
      lineItems: [
        { category: "INVESTMENT_MUTUAL_FUND", amount: 63120 },
        { category: "INVESTMENT_BOND", amount: 17600 },
        { category: "CASH_SAVINGS", amount: 4000 },
        { category: "RETIREMENT_ROTH", amount: 33360 },
        { category: "RETIREMENT_ROTH", amount: 8000 },
      ],
      forbiddenAmounts: [126080],
      legacyTotals: { passiveInvestmentsValue: 63120, "investmentFunds.fixed_income": 17600, savingsAccounts: 4000, rothIRAContributions: 41360 },
    },
  },
  {
    id: "529-plan",
    label: "529 plan (today's value by portfolio, not the contributions or earnings)",
    extractionType: "financial_statement",
    documentType: "college savings statement",
    mimeType: "text/plain",
    textContent: `Northwind College Savings
529 Plan Quarterly Statement
July 1 - September 30, 2026
Account owner: Sam Rivers
Account number: ****6120

Total account value: $24,600.00

Your portfolios
- Target Enrollment 2036 Portfolio: $20,100.00
- Principal Plus Interest Portfolio: $4,500.00

Since you opened the account
- Contributions: $18,000.00
- Earnings: $7,800.00
- Withdrawals: $1,200.00
`,
    expected: {
      documentDate: "2026-09-30",
      accountType: "EDUCATION_529",
      accountId: "6120",
      currency: "USD",
      exactLineItems: true,
      lineItems: [
        { category: "EDUCATION_529", amount: 20100 },
        { category: "EDUCATION_529", amount: 4500 },
      ],
      forbiddenAmounts: [24600, 18000, 7800, 1200],
      legacyTotals: { educationSavings: 24600 },
    },
  },
  {
    id: "mixed-assets-and-liabilities",
    label: "Mixed Assets & Liabilities (Roth, crypto, staked, metals, credit card)",
    extractionType: "financial_statement",
    documentType: "net worth summary statement",
    mimeType: "text/plain",
    textContent: `Personal Asset Summary
As of: November 30, 2026
Institution: Consolidated Holdings
Account Name: Portfolio Overview

Balances:
- Roth IRA Balance: $28,000.00
- Bitcoin (BTC) Holdings: $18,500.00
- Staked Ethereum (stETH): $6,200.00
- Physical Gold Bullion: $9,400.00
- Physical Silver Coins: $1,800.00
- Chase Sapphire Credit Card Balance: $3,150.00
`,
    expected: {
      documentDate: "2026-11-30",
      exactLineItems: true,
      lineItems: [
        { category: "RETIREMENT_ROTH", amount: 28000 },
        { category: "CRYPTO", amount: 18500 },
        { category: "CRYPTO_STAKED", amount: 6200 },
        { category: "COMMODITY_GOLD", amount: 9400 },
        { category: "COMMODITY_SILVER", amount: 1800 },
        { category: "LIABILITY_CREDIT_CARD", amount: 3150 },
      ],
      legacyTotals: {
        rothIRAContributions: 28000,
        cryptoCurrency: 18500,
        stakedAssets: 6200,
        goldInvestmentValue: 9400,
        silverInvestmentValue: 1800,
        creditCardBalance: 3150,
      },
    },
  },
  {
    id: "uk-bank-account",
    label: "UK current account and cash ISA (pounds, with payments to leave out)",
    extractionType: "financial_statement",
    documentType: "bank statement",
    mimeType: "text/plain",
    textContent: `Marigold Bank plc
Statement date: 30 November 2026
Sort code 00-00-00

Current Account ****2020
Closing balance: £2,480.15

Cash ISA ****3131
Balance: £11,300.00

Payments this month (Do not include in balances):
- 04 Nov Direct Debit, council tax: £164.00
- 12 Nov Card payment: £38.20
`,
    expected: {
      documentDate: "2026-11-30",
      currency: "GBP",
      exactLineItems: true,
      lineItems: [
        { category: "CASH_CHECKING", amount: 2480.15 },
        { category: "CASH_SAVINGS", amount: 11300 },
      ],
      forbiddenAmounts: [164, 38.2],
      legacyTotals: { checkingAccounts: 2480.15, savingsAccounts: 11300 },
    },
  },
  {
    id: "uk-pension-yearly-statement",
    label: "UK workplace pension (today's value by fund, not the forecast or contributions)",
    extractionType: "financial_statement",
    documentType: "pension statement",
    mimeType: "text/plain",
    textContent: `Marigold Pensions
Your yearly statement: Workplace Pension Plan
Plan number: ****7788
Value of your plan on 5 April 2026: £48,250.00
Value last year: £41,900.00

Where your money is invested
- Marigold Lifestyle Balanced Fund: £30,000.00
- Marigold Global Equity Index Fund: £12,250.00
- Marigold Islamic Global Equity Fund: £4,000.00
- Marigold Corporate Bond Fund: £2,000.00

Paid in this year
- You: £2,400.00
- Your employer: £1,800.00
- Tax relief: £600.00

What you might get at age 67
- A pot of £212,000.00, or £9,300.00 a year
`,
    expected: {
      documentDate: "2026-04-05",
      accountType: "PENSION",
      accountId: "7788",
      currency: "GBP",
      exactLineItems: true,
      lineItems: [
        { category: "PENSION_MIXED", amount: 30000 },
        { category: "PENSION_EQUITY", amount: 12250 },
        { category: "PENSION_SHARIAH", amount: 4000 },
        { category: "PENSION_FIXED_INCOME", amount: 2000 },
      ],
      forbiddenAmounts: [48250, 41900, 2400, 1800, 600, 212000, 9300],
    },
  },
  {
    id: "sample-zakat-report-csv",
    label: "Example CSV report, made-up amounts (sample-zakat-report.csv, no double-counted totals)",
    extractionType: "financial_statement",
    documentType: "CSV financial report",
    mimeType: "text/csv",
    filePath: "evals/document-extraction/fixtures/sample-zakat-report.csv",
    expected: {
      documentDate: "2026-01-20",
      exactLineItems: true,
      lineItems: [
        { category: "CASH_CHECKING", amount: 3934 },
        { category: "INVESTMENT_ACTIVE", amount: 9948 },
        { category: "LIABILITY_CREDIT_CARD", amount: 24 },
      ],
      forbiddenAmounts: [13882, 13858, 346.45],
      legacyTotals: {
        checkingAccounts: 3934,
        activeInvestments: 9948,
        creditCardBalance: 24,
      },
    },
  },
  {
    id: "sample-zakat-report-pdf",
    label: "Example PDF report, made-up amounts (zakat-report-january-2026.pdf, 1.1 MB)",
    extractionType: "financial_statement",
    documentType: "financial statement",
    mimeType: "application/pdf",
    filePath: "evals/document-extraction/fixtures/zakat-report-january-2026.pdf",
    expected: {
      documentDate: "2026-01-19",
      minLineItems: 7,
      lineItems: [
        { category: "CASH_SAVINGS", amount: 16178 },
        { category: "CRYPTO", amount: 8299 },
      ],
    },
  },
  {
    id: "donation-receipt-islamic-relief",
    label: "Donation Receipt (Islamic Relief USA)",
    extractionType: "donation_receipt",
    documentType: "donation receipt",
    mimeType: "text/plain",
    textContent: `Islamic Relief USA
EIN: 95-4453134
3655 Wheeler Ave, Alexandria, VA 22304
Official Tax-Deductible Donation Receipt

Donor: Ahmed Khan
Date: November 15, 2026
Amount: $1,250.00
Payment Method: Credit Card
Campaign: Ramadan / Zakat-Eligible Relief Fund
`,
    expected: {
      organizationNameIncludes: "Islamic Relief",
      donationAmount: 1250,
      donationDate: "2026-11-15",
      taxId: "95-4453134",
      donorNameIncludes: "Ahmed Khan",
    },
  },
];
