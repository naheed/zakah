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
import { calculateZakat, getOurReadings, ZAKAT_PRESETS } from "@zakatflow/core";
import { describeNisabStandard, nisabDetails, nisabDetailsSchema } from './nisab_details.js';
import { describePrices, getMetalPrices } from "../prices.js";
import { breakdownSchema, differenceSchema, explainDifferences, explainResult, educationNote, pastYearsNote } from './explanation.js';
import { describeAdjustments, describeInputs, reviewInputs, reviewSchema } from './review.js';
import { WIDGET_URI } from "../widget/template.js";
import { countEstimate, COUNTING_NOTICE } from "../analytics.js";
import type { McpClientSource } from "./report_link.js";
import { financialFields, findConflict, MADHAB_IDS, retirementAccessNote, toFormData, treatmentNotes, INPUT_RULES } from "./financial_input.js";

// This tool has always called the combined balance `retirement`, and callers cache tool schemas.
const { retirement_total: retirement, ...sharedFields } = financialFields;

export function registerCompareMadhabs(server: McpServer, options: { clientSource?: McpClientSource; isTest?: boolean } = {}) {
    registerAppTool(
        server,
        "compare_madhabs",
        {
            title: "Compare Methodologies",
            description: `Compare Zakat calculations across 2-4 Islamic jurisprudence methodologies side-by-side. Uses each method’s default Nisab standard. If the user previously chose an override, confirm a switch to defaults or use separate calculate_zakat calls to retain it. ${INPUT_RULES} Returns the amounts entered and what each method counts differently, excludes and deducts. Shows how different schools of thought affect the Zakat obligation for the same financial inputs. ${COUNTING_NOTICE} NOTE: ZakatFlow provides calculations, not fatwas.`,
            annotations: {
                // Each estimate saves an anonymized usage record
                readOnlyHint: false,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            inputSchema: z.strictObject({
                methodologies: z.array(
                    z.enum(MADHAB_IDS)
                ).min(2).max(4)
                    .refine((ids) => new Set(ids).size === ids.length, "Choose different methodologies to compare")
                    .describe("List of different methodology IDs to compare (2-4). Available: bradford, hanafi, shafii, maliki, hanbali, amja, qaradawi, tahir_anwar"),

                ...sharedFields,
                retirement,
            }),
            outputSchema: {
                type: z.literal('comparison'),
                differences: z.array(differenceSchema),
                review: reviewSchema.optional(),
                comparisons: z.array(
                    z.object({
                        methodologyId: z.string(),
                        methodologyName: z.string(),
                        description: z.string().optional(),
                        zakatDue: z.number().optional(),
                        totalAssets: z.number().optional(),
                        totalLiabilities: z.number().optional(),
                        netZakatableWealth: z.number().optional(),
                        nisab: z.number().optional(),
                        nisabDetails: nisabDetailsSchema.optional(),
                        isAboveNisab: z.boolean().optional(),
                        breakdown: breakdownSchema.optional(),
                        keyRules: z.object({
                            passiveInvestmentRate: z.number(),
                            liabilityMethod: z.string(),
                            nisabStandard: z.string(),
                        }).optional(),
                        ourReadings: z.array(z.object({ rule: z.string(), note: z.string().optional() })).optional(),
                        error: z.string().optional(),
                    })
                ),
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
                "openai/toolInvocation/invoking": "Comparing methodologies…",
                "openai/toolInvocation/invoked": "Comparison ready",
            },
        },
        async (params, extra) => {
            const { methodologies, retirement: retirementTotal, ...shared } = params;
            const input = { ...shared, retirement_total: retirementTotal };

            const conflict = findConflict(input, 'retirement');
            if (conflict) {
                return { isError: true, content: [{ type: "text" as const, text: conflict }] };
            }

            const prices = await getMetalPrices();

            const methodNotes: string[] = [];
            const comparisons = methodologies.map((madhabId) => {
                const preset = ZAKAT_PRESETS[madhabId];
                if (!preset) {
                    return {
                        methodologyId: madhabId,
                        methodologyName: madhabId,
                        error: `Unknown methodology: ${madhabId}`,
                    };
                }

                const formData = toFormData(input, prices, madhabId);
                const result = calculateZakat(formData, prices.silver, prices.gold);
                methodNotes.push(...[pastYearsNote(input, formData, result), educationNote(input, formData)].filter((note) => note !== null));

                return {
                    methodologyId: madhabId,
                    methodologyName: preset.meta.name,
                    description: preset.meta.description,
                    zakatDue: result.zakatDue,
                    totalAssets: result.totalAssets,
                    totalLiabilities: result.totalLiabilities,
                    netZakatableWealth: result.netZakatableWealth,
                    nisab: result.nisab,
                    nisabDetails: nisabDetails(preset, result.nisab, prices, undefined, result.nisabStandard),
                    isAboveNisab: result.isAboveNisab,
                    breakdown: explainResult(input, formData, result),
                    ourReadings: getOurReadings(preset),
                    keyRules: {
                        passiveInvestmentRate: preset.assets?.investments?.passive_investments?.rate ?? 1.0,
                        liabilityMethod: preset.liabilities?.method ?? 'unknown',
                        nisabStandard: result.nisabStandard,
                    },
                };
            });

            // Every method was given the same inputs, so they are listed once.
            const review = reviewInputs(input);

            // Build text summary
            const textLines = comparisons.map((c) => {
                if ('error' in c && c.error) return `${c.methodologyId}: ${c.error}`;
                return `${c.methodologyName}:
  Zakat Due: $${c.zakatDue?.toLocaleString()}
  Counted differently: ${c.breakdown ? describeAdjustments(review, c.breakdown) : 'unavailable'}
  Total deducted: $${c.totalLiabilities?.toLocaleString()}
  Net Zakatable: $${c.netZakatableWealth?.toLocaleString()}
  Nisab: $${c.nisab?.toLocaleString()} (${c.keyRules ? describeNisabStandard(c.keyRules, ZAKAT_PRESETS[c.methodologyId]) : ''})
  Investment Rate: ${((c.keyRules?.passiveInvestmentRate ?? 1) * 100)}%
  Liability Method: ${c.keyRules?.liabilityMethod}`;
            });

            const accessNote = retirementAccessNote(input, methodologies);
            const notes = [
                ...treatmentNotes(input, comparisons.map((c) => c.keyRules?.passiveInvestmentRate ?? 1)),
                ...(accessNote ? [accessNote] : []),
                ...methodNotes,
            ];

            // A comparison counts as one estimate, with the totals of its first method. Nobody chose that method.
            const firstValid = comparisons.find(c => !('error' in c && c.error) && c.totalAssets !== undefined);
            if (firstValid && firstValid.totalAssets !== undefined && firstValid.zakatDue !== undefined) {
                await countEstimate({
                    source: options.clientSource ?? 'mcp',
                    meta: extra._meta,
                    input,
                    isTest: options.isTest,
                    totalAssets: firstValid.totalAssets,
                    zakatDue: firstValid.zakatDue,
                    isAboveNisab: firstValid.isAboveNisab ?? false,
                });
            }

            return {
                content: [
                    {
                        type: "text" as const,
                        text: `Methodology Comparison:\n\n${describeInputs(review)}\n\n${textLines.join('\n\n')}\n\nMetal Prices: ${describePrices(prices)}${notes.map((note) => `\n\n${note}`).join('')}\n\nNote: ZakatFlow provides calculations based on scholarly methodologies, not fatwas. Consult a qualified scholar for personal rulings.`
                    }
                ],
                structuredContent: {
                    type: 'comparison',
                    comparisons,
                    differences: explainDifferences(comparisons),
                    review,
                    metalPrices: prices,
                },
            };
        }
    );
}
