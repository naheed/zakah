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
import {
    ZAKAT_PRESETS,
    calculateNisab
} from "@zakatflow/core";
import { nisabDetails, nisabDetailsSchema } from './nisab_details.js';
import { describePrices, getMetalPrices } from "../prices.js";

const VALID_METHODOLOGY_IDS = Object.keys(ZAKAT_PRESETS);

export function registerDiscoveryTools(server: McpServer) {
    // 1. List Methodologies
    server.registerTool(
        "list_methodologies",
        {
            title: "List Methodologies",
            description: "List all available Zakat calculation methodologies supported by ZakatFlow along with their default Nisab standard. Use this when the user wants to choose or compare supported schools of thought.",
            outputSchema: {
                methodologies: z.array(
                    z.object({
                        id: z.string(),
                        name: z.string(),
                        description: z.string(),
                        default_nisab: z.enum(["silver", "gold"]),
                    })
                ),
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
            const list = Object.entries(ZAKAT_PRESETS).map(([id, p]) => ({
                id,
                name: p.meta.name,
                description: p.meta.description,
                default_nisab: p.thresholds.nisab.default_standard,
            }));

            return {
                content: [{
                    type: "text" as const,
                    text: `Available Zakat Methodologies:\n${JSON.stringify(list, null, 2)}`,
                }],
                structuredContent: {
                    methodologies: list,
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
            description: "Get the default Nisab threshold in USD for a specific Zakat methodology, including the gold or silver standard and gram requirement.",
            inputSchema: z.strictObject({
                methodology_id: z.string().optional().describe("ID of the methodology to check. Defaults to 'bradford'."),
            }),
            outputSchema: {
                type: z.literal("nisab_info"),
                nisabDetails: nisabDetailsSchema,
                methodologyId: z.string(),
                methodologyName: z.string(),
                standard: z.enum(["silver", "gold"]),
                nisabValue: z.number(),
                gramsRequired: z.number(),
                metalPrices: z.object({
                    gold: z.number(),
                    silver: z.number(),
                    asOf: z.string().nullable(),
                }),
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
        async ({ methodology_id }) => {
            const requestedId = methodology_id ? methodology_id.trim().toLowerCase() : 'bradford';
            const preset = ZAKAT_PRESETS[requestedId];
            if (!VALID_METHODOLOGY_IDS.includes(requestedId) || !preset) {
                return {
                    isError: true,
                    content: [{
                        type: "text" as const,
                        text: `Unknown methodology ID: ${methodology_id}. Available: ${VALID_METHODOLOGY_IDS.join(', ')}`,
                    }],
                };
            }

            const standard = preset.thresholds.nisab.default_standard;

            const prices = await getMetalPrices();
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
- Threshold: $${nisabValue.toFixed(2)} USD
- Grams Required: ${details.gramsRequired}g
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
                },
            };
        }
    );
}
