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
import { GRAMS_PER_OUNCE } from "@zakatflow/core";
import { describePrices, getMetalPrices, perGram } from "../prices.js";

export function registerMarketTools(server: McpServer) {
    server.registerTool(
        "get_market_prices",
        {
            title: "Get Market Prices",
            description: "Get the current gold and silver spot prices in USD used for ZakatFlow Nisab threshold calculations.",
            inputSchema: z.strictObject({
                currency: z.string().default("USD").describe("Currency to return prices in (currently only USD is supported)."),
            }),
            outputSchema: {
                goldPerOunce: z.number(),
                silverPerOunce: z.number(),
                goldPerGram: z.number(),
                silverPerGram: z.number(),
                gramsPerOunce: z.number(),
                asOf: z.string().nullable(),
                currency: z.string(),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Fetching metal prices…",
                "openai/toolInvocation/invoked": "Metal prices ready",
            },
        },
        async ({ currency }) => {
            const prices = await getMetalPrices();
            const goldPerGram = perGram(prices.gold);
            const silverPerGram = perGram(prices.silver);
            const normalizedCurrency = (currency || "USD").trim().toUpperCase();
            const currencyNote = normalizedCurrency !== "USD"
                ? `\nNote: ${normalizedCurrency} conversion is not yet supported; returning USD prices.`
                : "";

            return {
                content: [
                    {
                        type: "text" as const,
                        text: `Metal prices used for Nisab: ${describePrices(prices)}
Gold: $${goldPerGram.toFixed(2)}/gram
Silver: $${silverPerGram.toFixed(2)}/gram
Grams per Ounce: ${GRAMS_PER_OUNCE}${currencyNote}`,
                    },
                ],
                structuredContent: {
                    goldPerOunce: prices.gold,
                    silverPerOunce: prices.silver,
                    goldPerGram,
                    silverPerGram,
                    gramsPerOunce: GRAMS_PER_OUNCE,
                    asOf: prices.asOf,
                    currency: "USD",
                },
            };
        }
    );
}
