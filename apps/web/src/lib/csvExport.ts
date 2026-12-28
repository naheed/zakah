/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { getSubtotalNote } from "@/lib/region";
import { formatCurrency, ZakatReport, DEFAULT_METHOD } from "@zakatflow/core";
import type { CalculatedAssetCategory, AssetItem } from "@zakatflow/core";
import { format } from "date-fns";
import { saveAs } from "file-saver";
import { getDebtConditions, getLiabilityRows, getPastYearsNote, getReportAssets, getReportSum, type ReportAssetKey } from "@/lib/reportRows";
import { getAssetRuleExplanations, getMethodologyDisplayName } from "@zakatflow/core";

export interface MetalPricesForExport {
    goldPrice: number;
    silverPrice: number;
    /** The day the prices are from (YYYY-MM-DD), or null for the backup prices. */
    lastUpdated: string | null;
}

export function generateCSV(
    report: ZakatReport,
    fileName: string = "zakat-report.csv",
    metalPrices?: MetalPricesForExport
) {
    const { input: formData, output: calculations } = report;
    const { currency, madhab } = formData;
    const {
        totalAssets,
        totalLiabilities,
        netZakatableWealth,
        zakatDue,
        interestToPurify,
        dividendsToPurify,
        enhancedBreakdown
    } = calculations;

    // Get Rules for Methodology Column
    const ruleExplanations = getAssetRuleExplanations(madhab || DEFAULT_METHOD, formData);
    const methodologyName = getMethodologyDisplayName(madhab || DEFAULT_METHOD);


    // Helper to escape commas for CSV
    const safe = (str: string | number) => `"${String(str).replace(/"/g, '""')}"`;
    const money = (val: number | undefined | null) => safe(((val || 0)).toFixed(2));

    const rows: string[][] = [];

    // 1. Header Info & Instructions
    rows.push(["ZAKATFLOW REPORT"]);
    rows.push(["Generated", safe(format(new Date(), "PPpp"))]);
    rows.push(["For Google Sheets", "Import this file via File > Import > Upload. Formulas are not embedded for security."]);
    rows.push([]);

    // 2. Summary Section
    rows.push(["CALCULATION SUMMARY"]);
    rows.push(["Metric", "Value", "Notes"]);
    const { entered, notCounted } = getReportSum(calculations);
    rows.push(["Assets Entered", money(entered), "Everything you entered"]);
    rows.push(["Not Counted", money(notCounted), "Left out by your method"]);
    rows.push(["Assets Counted", money(totalAssets), "Assets entered minus the amount not counted"]);
    rows.push(["Total Liabilities", money(totalLiabilities), "Deductible debts/expenses"]);
    rows.push(["Net Zakatable Wealth", money(netZakatableWealth), "Wealth subject to Zakat"]);
    rows.push(["Zakat Due", money(zakatDue), `${Number((calculations.zakatRate * 100).toFixed(3))}% of Net Zakatable Wealth`]);
    const pastYearsNote = getPastYearsNote(calculations, amount => formatCurrency(amount, currency));
    if (pastYearsNote) rows.push(["Past Years", money(calculations.pastYears?.zakat), safe(pastYearsNote)]);
    const subtotalNote = getSubtotalNote(calculations, formData, amount => formatCurrency(amount, currency));
    if (subtotalNote) rows.push(["Note", "", safe(subtotalNote)]);
    rows.push([]);

    // 2.5. Market Prices (if available)
    if (metalPrices) {
        rows.push(["MARKET PRICES USED"]);
        const priceDate = safe(metalPrices.lastUpdated ?? "Approximate: current prices could not be loaded");
        rows.push(["Metal", `Price per Troy Ounce (${currency || "USD"})`, "Price Date"]);
        rows.push(["Gold", money(metalPrices.goldPrice), priceDate]);
        rows.push(["Silver", money(metalPrices.silverPrice), priceDate]);
        rows.push([]);
    }

    // 3. Asset Breakdown Table
    rows.push(["ASSET BREAKDOWN"]);
    rows.push([
        "Category",
        "Item / Sub-Category",
        "Gross Value",
        "Zakatable %",
        "Zakatable Amount",
        "Methodology Rule"
    ]);

    // Breakdown Logic
    const addCategory = (key: ReportAssetKey, cat: CalculatedAssetCategory) => {
        const ruleNote = ruleExplanations[key].sub;

        if (cat.items && cat.items.length > 0) {
            cat.items.forEach((item: AssetItem & { type?: string }) => {
                rows.push([
                    safe(cat.label),
                    safe(item.name || item.type || "Item"),
                    money(item.value),
                    safe(((item.zakatablePercent ?? 0) * 100).toFixed(0) + "%"),
                    money(item.zakatableAmount),
                    safe(ruleNote)
                ]);
            });
        } else if (cat.total > 0) {
            rows.push([
                safe(cat.label),
                "General",
                money(cat.total),
                safe((cat.zakatablePercent * 100).toFixed(0) + "%"),
                money(cat.zakatableAmount),
                safe(ruleNote)
            ]);
        }
    };

    getReportAssets(enhancedBreakdown).forEach(({ key, cat }) => addCategory(key, cat));

    rows.push([]);

    // 4. Liabilities Breakdown
    const liabilityRows = getLiabilityRows(formData);
    if (liabilityRows.length > 0) {
        rows.push(["LIABILITIES DEDUCTED"]);
        rows.push(["Type", "Description", "Amount", "Deduction", "Rule"]);
        liabilityRows.forEach(({ label, amount, deduction, rule }) => {
            rows.push(["Liability", safe(label), money(amount), money(deduction), safe(rule)]);
        });
        rows.push([]);
    }
    const conditions = getDebtConditions(formData);
    if (conditions.length > 0) {
        rows.push(["CONDITIONS ON DEBTS"]);
        conditions.forEach(text => rows.push([safe(text)]));
        rows.push([]);
    }

    // 5. Methodology Glossary (The "Depth Bar")
    rows.push(["METHODOLOGY GLOSSARY"]);
    rows.push(["Selected Methodology", safe(methodologyName)]);
    rows.push(["Core Principle", safe("See Methodology page for details")]); // Rules object no longer has description directly
    rows.push(["Jewelry Ruling", safe(ruleExplanations.preciousMetals.sub)]);
    rows.push(["Retirement Ruling", safe(ruleExplanations.retirement.sub)]);
    rows.push(["Investment Ruling", safe(ruleExplanations.investments.sub)]);
    rows.push(["Ref", "https://zakatflow.org/methodology"]);

    // Convert to String
    const csvContent = rows.map(r => r.join(",")).join("\n");

    // Trigger Download
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, fileName);
}
