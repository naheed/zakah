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
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { calculateZakat, ZAKAT_PRESETS } from "@zakatflow/core";
import { nisabDetails, nisabDetailsSchema } from './nisab_details.js';
import { describePrices, getMetalPrices } from "../prices.js";
import { breakdownSchema, explainResult } from './explanation.js';
import { describeInputs, reviewInputs, reviewSchema } from './review.js';
import { WIDGET_URI } from "../widget/template.js";
import { recordAnonymousCalculation, getDefaultSessionId } from "../analytics.js";
import { financialFields, findConflict, MADHAB_IDS, retirementAccessNote, toFormData, treatmentNotes, UNCLEAR_AMOUNTS } from "./financial_input.js";
import { buildCompactReportLink, REPORT_LINK_PRIVACY_NOTE, type McpClientSource } from "./report_link.js";

export function registerCalculateZakat(server: McpServer, options: { utmSource?: McpClientSource } = {}) {
    registerAppTool(
        server,
        "calculate_zakat",
        {
            title: "Calculate Zakat",
            description: `Calculate Zakat obligation based on Islamic jurisprudence. Supports ALL asset categories: cash, precious metals, crypto, investments, retirement, trusts, real estate, business, illiquid assets, and detailed liabilities. Call it directly once the amounts are clear, without a menu, parse_blob_input or a session first. To correct an estimate, replace that amount and keep the user's other amounts from this conversation. If those are not in the conversation, ask for them. ${UNCLEAR_AMOUNTS} Returns structured calculation data, rendered as an interactive widget where supported. The result lists each amount entered, how much of it counted, the total deducted and any assumptions, to answer what was counted. NOTE: ZakatFlow provides calculations, not fatwas. Users should consult a qualified scholar for personal rulings.`,
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            inputSchema: z.strictObject({
                ...financialFields,

                // ─── Preferences ─────────────────────────────────────────
                madhab: z.enum(MADHAB_IDS).optional().describe("School of thought for calculation rules. Send the one the user named, and keep it for later estimates in this conversation. If they named none, omit it, say that the default (bradford) was used and that another can be chosen. Never infer it from anything about the user. Available: bradford (modern synthesis), hanafi, shafii, maliki, hanbali, amja, qaradawi, tahir_anwar."),
                nisab_standard: z.enum(['silver', 'gold']).optional().describe("Nisab threshold standard. Silver = lower threshold (more people owe Zakat), Gold = higher threshold. Only set this if the user asks for a specific standard. Defaults to the selected methodology's own standard."),
            }),
            outputSchema: {
                zakatDue: z.number(),
                totalAssets: z.number(),
                totalLiabilities: z.number(),
                netZakatableWealth: z.number(),
                nisab: z.number(),
                nisabDetails: nisabDetailsSchema,
                isAboveNisab: z.boolean(),
                methodology: z.string(),
                methodologyId: z.string(),
                reportLink: z.string(),
                breakdown: breakdownSchema,
                review: reviewSchema.optional(),
                metalPrices: z.object({
                    gold: z.number(),
                    silver: z.number(),
                    asOf: z.string().nullable(),
                }),
            },
            _meta: {
                ui: {
                    resourceUri: WIDGET_URI,
                },
                "openai/toolInvocation/invoking": "Calculating Zakat…",
                "openai/toolInvocation/invoked": "Zakat calculated",
            },
        },
        async (params) => {
            const { madhab, nisab_standard, ...input } = params;

            const conflict = findConflict(input);
            if (conflict) {
                return { isError: true, content: [{ type: "text" as const, text: conflict }] };
            }

            const prices = await getMetalPrices();
            const selectedMadhab = madhab || 'bradford';
            const formData = toFormData(input, prices, selectedMadhab, nisab_standard);

            const result = calculateZakat(formData, prices.silver, prices.gold);

            const reportLink = buildCompactReportLink(formData, {
                source: options.utmSource ?? 'mcp',
                medium: 'widget',
            });

            // Get methodology display name
            const preset = ZAKAT_PRESETS[selectedMadhab];
            const methodologyName = preset?.meta?.name || selectedMadhab;

            const review = reviewInputs(input, madhab ? 'requested' : 'default');
            const breakdown = explainResult(input, formData, result);

            // Structured content for both ChatGPT narration and widget rendering
            const structuredContent = {
                zakatDue: result.zakatDue,
                totalAssets: result.totalAssets,
                totalLiabilities: result.totalLiabilities,
                netZakatableWealth: result.netZakatableWealth,
                nisab: result.nisab,
                nisabDetails: nisabDetails(preset, result.nisab, prices, nisab_standard),
                isAboveNisab: result.isAboveNisab,
                methodology: methodologyName,
                methodologyId: selectedMadhab,
                reportLink,
                breakdown,
                review,
                metalPrices: prices,
            };

            // Record anonymized event (fire-and-forget, never blocks response)
            recordAnonymousCalculation(getDefaultSessionId(), result.totalAssets, result.zakatDue).catch(() => { });

            // Build methodology notes for the model narration
            const notes: string[] = [];

            // Explain stock rate if methodology uses something other than 100%
            const invRules = preset?.assets?.investments;
            if (invRules?.passive_investments && formData.passiveInvestmentsValue > 0) {
                const rate = invRules.passive_investments.rate;
                const treatment = invRules.passive_investments.treatment;
                if (rate !== 1.0) {
                    const pct = (rate * 100).toFixed(0);
                    const inputVal = formData.passiveInvestmentsValue;
                    const zakatableVal = inputVal * rate;
                    const reason = treatment === 'underlying_assets'
                        ? 'underlying zakatable company assets (AAOIFI proxy)'
                        : treatment === 'income_only'
                            ? 'income/dividends only'
                            : `${pct}% of market value`;
                    notes.push(`${methodologyName} values passive stock investments at ${pct}% (${reason}). Your $${inputVal.toLocaleString()} in stocks counts as $${zakatableVal.toLocaleString()} for Zakat purposes.`);
                }
            }

            notes.push(...treatmentNotes(input, [invRules?.passive_investments?.rate ?? 1]));

            const accessNote = retirementAccessNote(input);
            if (accessNote) notes.push(accessNote);

            const methodologyNote = notes.length > 0
                ? `\nMethodology Notes:\n${notes.map(n => `• ${n}`).join('\n')}\n`
                : '';

            return {
                content: [
                    {
                        type: "text" as const,
                        text: `Zakat Calculation Results:
Total Assets: $${result.totalAssets.toLocaleString()}
Total Liabilities (Deductible): $${result.totalLiabilities.toLocaleString()}
Net Zakatable Wealth: $${result.netZakatableWealth.toLocaleString()}
Nisab Threshold: $${result.nisab.toLocaleString()} (${formData.nisabStandard} standard, ${nisab_standard ? 'user override' : 'method default'})
Metal Prices: ${describePrices(prices)}
Exceeds Nisab: ${result.isAboveNisab ? 'Yes' : 'No'}
Zakat Due: $${result.zakatDue.toLocaleString()}
Methodology: ${methodologyName}

${describeInputs(review, breakdown)}
${methodologyNote}
Full Report: ${reportLink}
${REPORT_LINK_PRIVACY_NOTE}

Note: ZakatFlow provides calculations based on scholarly methodologies, not fatwas. Consult a qualified scholar for personal rulings.`
                    }
                ],
                structuredContent,
            };
        }
    );
}
