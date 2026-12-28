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

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DEFAULT_METHOD, ZAKAT_PRESETS } from "@zakatflow/core";
import { findMissingCurrency } from "../currency.js";

import { financialFields, findConflict, MADHAB_IDS, toFormData, type FinancialInput } from "./financial_input.js";
import { buildReportLink, NO_REPORT_LINK_NOTE, REPORT_LINK_PRIVACY_NOTE } from "./report_link.js";

export function registerReportingTools(server: McpServer) {
    server.registerTool(
        "create_report_link",
        {
            title: "Create Report Link",
            description: "Generate a shareable deep link to a full Zakat calculation breakdown on ZakatFlow.org with the user's asset figures pre-filled in the URL. Use this only when the user asks for a link. Anyone who has the link can see the amounts in it, so tell the user before they share it. This tool stores nothing.",
            inputSchema: z.strictObject({
                currency: financialFields.currency,
                cash: z.number().nonnegative().optional().describe("Total liquid cash."),
                gold_value: z.number().nonnegative().optional().describe("Value of gold investment."),
                silver_value: z.number().nonnegative().optional().describe("Value of silver investment."),
                stocks: z.number().nonnegative().optional().describe("Value of stocks, index funds, or ETFs. Bonds belong in bonds."),
                bonds: financialFields.bonds,
                retirement: z.number().nonnegative().optional().describe("Total vested balance of all retirement accounts or pensions, combined."),
                over_59_half: financialFields.over_59_half,
                first_retirement_access_year: financialFields.first_retirement_access_year,
                loans: z.number().nonnegative().optional().describe("Immediate deductible debts due now."),
                madhab: z.enum(MADHAB_IDS).optional().describe("Methodology ID. Defaults to 'bradford'."),
            }),
            outputSchema: {
                reportLink: z.string(),
                methodologyId: z.string(),
                nisabStandard: z.enum(["silver", "gold"]),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Generating report link…",
                "openai/toolInvocation/invoked": "Report link ready",
            },
        },
        async ({ madhab, retirement, cash = 0, ...amounts }) => {
            const selectedMadhab = madhab || DEFAULT_METHOD;
            const nisabStandard = ZAKAT_PRESETS[selectedMadhab].thresholds.nisab.default_standard;

            const input: FinancialInput = { ...amounts, cash, retirement_total: retirement };
            const problem = findConflict(input, 'retirement') ?? findMissingCurrency(input, madhab ? [madhab] : []);
            if (problem) return { isError: true, content: [{ type: "text" as const, text: problem }] };

            // Links from this tool carry amounts only, so no prices are needed.
            const formData = toFormData(input, { gold: 0, silver: 0, asOf: null }, selectedMadhab);

            const link = await buildReportLink(formData);
            if (!link) return { isError: true, content: [{ type: "text" as const, text: NO_REPORT_LINK_NOTE }] };

            return {
                content: [{
                    type: "text" as const,
                    text: `Here is your **ZakatFlow Official Report**:
[View Full Breakdown](${link})

${REPORT_LINK_PRIVACY_NOTE} The report can be saved or printed from the website.`,
                }],
                structuredContent: {
                    reportLink: link,
                    methodologyId: selectedMadhab,
                    nisabStandard,
                },
            };
        }
    );
}
