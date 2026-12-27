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
import { defaultFormData, ZAKAT_PRESETS, ZakatFormData, DEFAULT_METHOD } from "@zakatflow/core";

import { financialFields, MADHAB_IDS, retirementAccess } from "./financial_input.js";
import { buildReportLink, NO_REPORT_LINK_NOTE, REPORT_LINK_PRIVACY_NOTE } from "./report_link.js";

export function registerReportingTools(server: McpServer) {
    server.registerTool(
        "create_report_link",
        {
            title: "Create Report Link",
            description: "Generate a shareable deep link to a full Zakat calculation breakdown on ZakatFlow.org with the user's asset figures pre-filled in the URL. Use this only when the user asks for a link. Anyone who has the link can see the amounts in it, so tell the user before they share it. This tool stores nothing.",
            inputSchema: z.strictObject({
                cash: z.number().nonnegative().optional().describe("Total liquid cash in USD."),
                gold_value: z.number().nonnegative().optional().describe("Value of gold investment in USD."),
                silver_value: z.number().nonnegative().optional().describe("Value of silver investment in USD."),
                stocks: z.number().nonnegative().optional().describe("Value of stocks, index funds, or ETFs in USD. Bonds belong in bonds."),
                bonds: financialFields.bonds,
                retirement: z.number().nonnegative().optional().describe("Total vested retirement balance in USD."),
                over_59_half: financialFields.over_59_half,
                first_retirement_access_year: financialFields.first_retirement_access_year,
                loans: z.number().nonnegative().optional().describe("Immediate deductible debts due now in USD."),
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
        async ({ cash, gold_value, silver_value, stocks, bonds, retirement, over_59_half, first_retirement_access_year, loans, madhab }) => {
            const selectedMadhab = madhab || DEFAULT_METHOD;
            const nisabStandard = ZAKAT_PRESETS[selectedMadhab].thresholds.nisab.default_standard;

            const formData: ZakatFormData = {
                ...defaultFormData,
                checkingAccounts: cash || 0,
                goldInvestmentValue: gold_value || 0,
                silverInvestmentValue: silver_value || 0,
                hasPreciousMetals: !!(gold_value || silver_value),
                passiveInvestmentsValue: stocks || 0,
                ...(bonds ? { investmentFunds: { fixed_income: bonds } } : {}),
                fourOhOneKVestedBalance: retirement || 0,
                ...retirementAccess({ over_59_half, first_retirement_access_year }),
                creditCardBalance: loans || 0,
                madhab: selectedMadhab,
                nisabStandard,
            };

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
