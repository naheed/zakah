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

import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { WIDGET_URI } from "../widget/template.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { ZAKAT_PRESETS, calculateNisab, DEFAULT_METHOD, getOurReadings } from "@zakatflow/core";
import { nisabDetails, nisabDetailsSchema } from './nisab_details.js';
import { CURRENCIES, CURRENCY_LIST, currencyOfMethod, formatMoney } from "../currency.js";
import { describePrices, getMetalPrices, metalPricesSchema } from "../prices.js";
import { MADHAB_IDS } from "./financial_input.js";


/** Returned with the rules, so every client has it and not only those that read SKILL.md. */
const METHOD_SCOPE =
    "These are the rules ZakatFlow calculates with, not every opinion within a school. our_readings names the rules that are ZakatFlow's own reading, not a published ruling. Say so when you explain one. A method that is not listed is not supported, and ZakatFlow holds no rules for it. " +
    "ZakatFlow does not rank the methods. Where a person lives, what they own and how much they would owe do not decide between them. Which one to follow is a question for a qualified scholar.";

export function registerDiscoveryTools(server: McpServer) {
    // 1. List Methodologies
    server.registerTool(
        "list_methodologies",
        {
            title: "List Methodologies",
            description: "List every Zakat method ZakatFlow supports here, and whether it follows one named scholar, an organization or the general position of a classical school. Gives each one's rule for worn jewelry, long-term investments, retirement accounts and debts, its default Nisab standard and its source. Use this when the user asks which methods exist, wants to follow a scholar rather than a school, whether one is supported, or how several differ. Takes no amounts.",
            outputSchema: {
                methodologies: z.array(
                    z.object({
                        id: z.string(),
                        name: z.string(),
                        description: z.string(),
                        follows: z.enum(["scholar", "organization", "school"]).optional().describe("Whose rulings it follows: one named scholar, an organization, or the general position of a classical school."),
                        default_nisab: z.enum(["silver", "gold"]),
                        rules: z.object({
                            worn_jewelry: z.string(),
                            long_term_investments: z.string(),
                            retirement_accounts: z.string(),
                            debts: z.string(),
                        }).optional(),
                        our_readings: z.array(z.object({ rule: z.string(), note: z.string().optional() })).optional(),
                        source: z.object({ authority: z.string(), url: z.string().optional() }).optional(),
                    })
                ),
                scope: z.string().optional(),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Listing methodologies…",
                "openai/toolInvocation/invoked": "Methodologies listed",
            },
        },
        async () => {
            const list = MADHAB_IDS.map((id) => [id, ZAKAT_PRESETS[id]] as const).map(([id, p]) => ({
                id,
                name: p.meta.name,
                description: p.meta.description,
                follows: p.meta.follows,
                default_nisab: p.thresholds.nisab.default_standard,
                rules: {
                    worn_jewelry: p.assets.precious_metals.jewelry.description,
                    long_term_investments: p.assets.investments.passive_investments.description,
                    retirement_accounts: p.assets.retirement.description,
                    debts: p.liabilities.description,
                },
                our_readings: getOurReadings(p),
                source: p.meta.reference,
            }));

            return {
                content: [{
                    type: "text" as const,
                    text: `${METHOD_SCOPE}\n\nAvailable Zakat Methodologies:\n${JSON.stringify(list)}`,
                }],
                structuredContent: {
                    methodologies: list,
                    scope: METHOD_SCOPE,
                },
            };
        }
    );

    // 2. Get Nisab Info
    registerAppTool(
        server,
        "get_nisab_info",
        {
            title: "Get Nisab Info",
            description: "Get the default Nisab threshold, in the currency asked for, for a specific Zakat methodology, including the gold or silver standard and gram requirement.",
            inputSchema: z.strictObject({
                methodology_id: z.string().optional().describe("ID of the methodology to check. Defaults to 'bradford'."),
                currency: z.enum(CURRENCIES).optional().describe(`Currency of the threshold: ${CURRENCY_LIST}. When omitted, a method made for one country uses that country's currency, and the others use USD.`),
            }),
            outputSchema: {
                type: z.literal("nisab_info"),
                nisabDetails: nisabDetailsSchema,
                methodologyId: z.string(),
                methodologyName: z.string(),
                standard: z.enum(["silver", "gold"]),
                nisabValue: z.number(),
                gramsRequired: z.number(),
                metalPrices: metalPricesSchema,
                currency: z.string().describe('ISO 4217 code of every amount in this result.'),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                ui: { resourceUri: WIDGET_URI },
                "openai/toolInvocation/invoking": "Checking Nisab threshold…",
                "openai/toolInvocation/invoked": "Nisab threshold retrieved",
            },
        },
        async ({ methodology_id, currency: requestedCurrency }) => {
            const requestedId = methodology_id ? methodology_id.trim().toLowerCase() : DEFAULT_METHOD;
            const methodologyId = MADHAB_IDS.find((id) => id === requestedId);
            const preset = methodologyId && ZAKAT_PRESETS[methodologyId];
            if (!methodologyId || !preset) {
                return {
                    isError: true,
                    content: [{
                        type: "text" as const,
                        text: `Unknown methodology ID: ${methodology_id}. Available: ${MADHAB_IDS.join(', ')}`,
                    }],
                };
            }

            const { default_standard: standard, gold_only_standard: goldOnly } = preset.thresholds.nisab;

            const currency = requestedCurrency ?? currencyOfMethod(methodologyId);
            const prices = await getMetalPrices(currency);
            const nisabValue = calculateNisab(
                prices.silver,
                prices.gold,
                standard,
                preset.thresholds.nisab.gold_grams,
                preset.thresholds.nisab.silver_grams
            );
            const details = nisabDetails(preset, nisabValue, prices);

            return {
                content: [{
                    type: "text" as const,
                    text: `Nisab Information for ${preset.meta.name}:
- Standard: ${standard.toUpperCase()}
- Threshold: ${formatMoney(nisabValue, currency, { fixed: true })} ${currency}
- Grams Required: ${details.gramsRequired}g${goldOnly && goldOnly !== standard ? `\n- When gold is the only wealth that counts: the ${goldOnly} standard, ${preset.thresholds.nisab[`${goldOnly}_grams`]}g` : ''}
- Market Data: ${describePrices(prices)}`,
                }],
                structuredContent: {
                    type: "nisab_info" as const,
                    nisabDetails: details,
                    methodologyId: requestedId,
                    methodologyName: preset.meta.name,
                    standard,
                    nisabValue,
                    gramsRequired: details.gramsRequired,
                    metalPrices: prices,
                    currency,
                },
            };
        }
    );
}
