/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** One readable row in each table, as they were saved before encryption. All belong to `user-me`. */
import type { SavedTable } from "../../supabase/functions/_shared/savedData";
import type { Row } from "./fakes/supabase";

export const SAVED: Record<SavedTable, Row[]> & { portfolios: Row[] } = {
  portfolios: [{ id: "portfolio-1", user_id: "user-me" }],
  asset_accounts: [{ id: "account-1", portfolio_id: "portfolio-1", institution_name: "First Bank", name: "Everyday", mask: "44-17", type: "CHECKING" }],
  asset_snapshots: [{ id: "snapshot-1", account_id: "account-1", statement_date: "2026-02-28", total_value: 41500.25, method: "PDF_PARSE", status: "CONFIRMED" }],
  asset_line_items: [{
    id: "item-1", snapshot_id: "snapshot-1", description: "Index fund", amount: 40000.5, currency: "USD",
    raw_category: "Bond ETF", inferred_category: "Bond ETF", zakat_category: "INVESTMENT_STOCK", zakat_rule_override: null,
  }],
  plaid_items: [{ id: "plaid-item-1", user_id: "user-me", item_id: "item-1", access_token: "sealed-by-server", institution_id: "ins_1", institution_name: "Second Union", status: "ACTIVE" }],
  plaid_accounts: [{
    id: "plaid-account-1", plaid_item_id: "plaid-item-1", account_id: "acc-1", name: "Savings pot", official_name: null, type: "depository", subtype: "savings",
    mask: "90-01", balance_current: 7321.5, balance_available: null, balance_iso_currency_code: "USD", is_active_trader: false, encrypted_payload: "older-format",
  }],
  plaid_holdings: [{
    id: "plaid-holding-1", plaid_account_id: "plaid-account-1", security_id: "sec-1", name: "World fund", ticker_symbol: "VTWAX", security_type: "etf", quantity: 12.25,
    cost_basis: 900, institution_price: 101.7, institution_value: 1245.83, iso_currency_code: "USD", unofficial_currency_code: null, price_as_of: null,
    encrypted_payload: "older-format",
  }],
  donations: [{
    id: "donation-1", user_id: "user-me", zakat_year_id: "year-1", amount: 312.75, recipient_name: "Relief Fund", recipient_category: "AL_FUQARAA",
    donation_date: "2026-02-03", notes: "for winter", receipt_url: null, extracted_via_ai: false,
  }],
  zakat_years: [{ id: "year-1", user_id: "user-me", hawl_start: "2025-04-05", hawl_end: "2026-04-06", calculated_amount: 1261.33, is_current: true }],
  hawl_settings: [{ id: "hawl-1", user_id: "user-me", hawl_start_date: "2025-04-05", calendar_type: "gregorian" }],
};

/**
 * Values from the rows above that must not be found in the database after encryption. A short one needs a
 * character that base64 lacks, such as a space or a dash. Otherwise random encrypted text contains it now and then.
 */
export const SECRETS = [
  "First Bank", "Everyday", "44-17", "2026-02-28", "41500.25", "Index fund", "40000.5", "Bond ETF", "Second Union", "ins_1",
  "Savings pot", "90-01", "7321.5", "World fund", "VTWAX", "12.25", "1245.83", "Relief Fund", "AL_FUQARAA", "312.75", "2026-02-03", "for winter",
  "1261.33", "2025-04-05", "2026-04-06",
];
