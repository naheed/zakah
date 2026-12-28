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
import { calculateZakat, ZAKAT_PRESETS, DEFAULT_METHOD } from "@zakatflow/core";
import { describeNisabStandard, nisabDetails, nisabDetailsSchema } from './nisab_details.js';
import { DEFAULT_CURRENCY, describeCurrency, findMissingCurrency, formatMoney } from "../currency.js";
import { describePrices, getMetalPrices, metalPricesSchema, toDollars } from "../prices.js";
import { breakdownSchema, educationNote, explainResult, pastYearsNote, unassessedNote } from './explanation.js';
import { describeInputs, reviewInputs, reviewSchema } from './review.js';
import { changeSchema, describeChange, estimateRef, explainChange, readEstimateRef, UNVERIFIED } from './change.js';
import { WIDGET_URI } from "../widget/template.js";
import { countEstimate, COUNTING_NOTICE } from "../analytics.js";
import { debtNotes, financialFields, findConflict, MADHAB_IDS, METHOD_LIST, NOT_ENDORSED, retirementAccessNote, toFormData, treatmentNotes, INPUT_RULES } from "./financial_input.js";
import { buildReportLink, NO_REPORT_LINK_NOTE, REPORT_LINK_PRIVACY_NOTE, websiteLink, type McpClientSource } from "./report_link.js";

export function registerCalculateZakat(server: McpServer, options: { utmSource?: McpClientSource; isTest?: boolean } = {}) {
    registerAppTool(
        server,
        "calculate_zakat",
        {
            title: "Calculate Zakat",
            description: `Calculate Zakat obligation based on Islamic jurisprudence. Supports ALL asset categories: cash, precious metals, crypto, investments, retirement, trusts, real estate, business, illiquid assets, and detailed liabilities. Use this once the user has given their amounts, or to correct an earlier estimate using the other amounts already in the conversation. It counts only the amounts sent, so a changed balance on its own is not enough: without the earlier amounts, the user has to give them again first. Only the user knows whether a new amount replaces an earlier one, adds to it or is a what-if. ${INPUT_RULES} Returns structured calculation data, rendered as an interactive widget where supported. The result lists each amount entered, how much of it counted, the total deducted and any assumptions, to answer what was counted. ${COUNTING_NOTICE} NOTE: ZakatFlow provides calculations, not fatwas. Users should consult a qualified scholar for personal rulings.`,
            annotations: {
                // Each estimate saves an anonymized usage record
                readOnlyHint: false,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            inputSchema: z.strictObject({
                ...financialFields,

                // ─── Preferences ─────────────────────────────────────────
                madhab: z.enum(MADHAB_IDS).optional().describe(`School of thought for calculation rules. Use the one the user named in this conversation, not one inferred from anything else about them. Defaults to bradford when omitted, and the result names the methodology used. Available: ${METHOD_LIST}. ${NOT_ENDORSED}`),
                nisab_standard: z.enum(['silver', 'gold']).optional().describe("Nisab threshold standard. Silver = lower threshold (more people owe Zakat), Gold = higher threshold. Only set this if the user asks for a specific standard. Defaults to the selected methodology's own standard."),
                corrects: z.string().max(4000).optional().describe("Only when the user's real numbers or method changed. Omit for a what-if ('what if I had…'), because the earlier estimate then stays current. The value is the estimateRef of the estimate this call replaces, copied exactly. The result then gives the earlier total, the difference and what changed. It does not fill in amounts, so this call still needs all of them."),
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
                estimateRef: z.string().describe("Identifies this estimate if it is really corrected later, not for a what-if. Contains the amounts entered."),
                change: changeSchema.optional().describe("Only when this estimate corrects an earlier one."),
                metalPrices: metalPricesSchema,
                currency: z.string().describe('ISO 4217 code of every amount in this result.'),
            },
            _meta: {
                ui: {
                    resourceUri: WIDGET_URI,
                },
                "openai/toolInvocation/invoking": "Calculating Zakat…",
                "openai/toolInvocation/invoked": "Zakat calculated",
            },
        },
        async (params, extra) => {
            const { madhab, nisab_standard, corrects, ...input } = params;

            const conflict = findConflict(input) ?? findMissingCurrency(input, madhab ? [madhab] : []);
            if (conflict) {
                return { isError: true, content: [{ type: "text" as const, text: conflict }] };
            }

            const prices = await getMetalPrices(input.currency);
            const money = (value: number) => formatMoney(value, input.currency, { digits: 3 });
            const selectedMadhab = madhab || DEFAULT_METHOD;
            const formData = toFormData(input, prices, selectedMadhab, nisab_standard);

            const result = calculateZakat(formData, prices.silver, prices.gold);

            const reportLink = await buildReportLink(formData, prices, {
                source: options.utmSource ?? 'mcp',
                medium: 'widget',
            });

            // Get methodology display name
            const preset = ZAKAT_PRESETS[selectedMadhab];
            const methodologyName = preset?.meta?.name || selectedMadhab;

            const review = reviewInputs(input, madhab ? 'requested' : 'default');
            const breakdown = explainResult(input, formData, result);

            const basis = { input, madhab: selectedMadhab, nisabStandard: nisab_standard, prices };
            const reference = estimateRef(basis, result.zakatDue);
            const earlier = corrects === undefined ? undefined : readEstimateRef(corrects);
            const change = earlier === undefined ? undefined : earlier ? explainChange(earlier, basis) : UNVERIFIED;

            // Structured content for both ChatGPT narration and widget rendering
            const structuredContent = {
                zakatDue: result.zakatDue,
                totalAssets: result.totalAssets,
                totalLiabilities: result.totalLiabilities,
                netZakatableWealth: result.netZakatableWealth,
                nisab: result.nisab,
                nisabDetails: nisabDetails(preset, result.nisab, prices, nisab_standard, result.nisabStandard),
                isAboveNisab: result.isAboveNisab,
                methodology: methodologyName,
                methodologyId: selectedMadhab,
                reportLink: reportLink ?? websiteLink(),
                breakdown,
                review,
                estimateRef: reference,
                ...(change && { change }),
                metalPrices: prices,
                currency: input.currency ?? DEFAULT_CURRENCY,
            };

            await countEstimate({
                source: options.utmSource ?? 'mcp',
                meta: extra._meta,
                input,
                isCorrection: corrects !== undefined,
                isTest: options.isTest,
                totalAssets: await toDollars(result.totalAssets, prices),
                zakatDue: await toDollars(result.zakatDue, prices),
                methodology: selectedMadhab,
                isAboveNisab: result.isAboveNisab,
            });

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
                        ? 'underlying zakatable company assets (an estimate)'
                        : treatment === 'income_only'
                            ? 'income/dividends only'
                            : treatment === 'upon_sale'
                                ? 'nothing is due until they are sold, then the proceeds count once'
                                : `${pct}% of market value`;
                    notes.push(`${methodologyName} values passive stock investments at ${pct}% (${reason}). Your ${money(inputVal)} in stocks counts as ${money(zakatableVal)} for Zakat purposes.`);
                }
            }

            notes.push(...treatmentNotes(input, [invRules?.passive_investments?.rate ?? 1]));

            const accessNote = retirementAccessNote(input, [formData.madhab]);
            if (accessNote) notes.push(accessNote);
            const pastYears = pastYearsNote(input, formData, result);
            if (pastYears) notes.push(pastYears);
            const education = educationNote(input, formData);
            if (education) notes.push(education);
            const leftOut = unassessedNote(methodologyName, breakdown, input.currency);
            if (leftOut) notes.unshift(leftOut);
            notes.push(...debtNotes(formData));

            const methodologyNote = notes.length > 0
                ? `\nMethodology Notes:\n${notes.map(n => `• ${n}`).join('\n')}\n`
                : '';

            return {
                content: [
                    {
                        type: "text" as const,
                        text: `Zakat Calculation Results:
${describeCurrency(input.currency)}
${change ? describeChange(change, result.zakatDue, input.currency) + '\n\n' : ''}Total Assets: ${money(result.totalAssets)}
Total Liabilities (Deductible): ${money(result.totalLiabilities)}
Net Zakatable Wealth: ${money(result.netZakatableWealth)}
Nisab Threshold: ${money(result.nisab)} (${describeNisabStandard(result, preset, nisab_standard)})
Metal Prices: ${describePrices(prices)}
Exceeds Nisab: ${result.isAboveNisab ? 'Yes' : 'No'}
Zakat Due${breakdown.unassessed ? ' (SUBTOTAL)' : ''}: ${money(result.zakatDue)}
Methodology: ${methodologyName}

${describeInputs(review, breakdown, input.currency)}
${methodologyNote}
${reportLink ? `Full Report: ${reportLink}\n${REPORT_LINK_PRIVACY_NOTE}` : NO_REPORT_LINK_NOTE}
estimateRef, for a correction but not a what-if (contains the amounts entered): ${reference}

Note: ZakatFlow provides calculations based on scholarly methodologies, not fatwas. Consult a qualified scholar for personal rulings.`
                    }
                ],
                structuredContent,
            };
        }
    );
}
