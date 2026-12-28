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
import { CURRENCIES, CURRENCY_LIST, DEFAULT_CURRENCY, formatMoney } from "../currency.js";
import { describePrices, getMetalPrices, perGram, updatedAtSchema } from "../prices.js";

export function registerMarketTools(server: McpServer) {
    server.registerTool(
        "get_market_prices",
        {
            title: "Get Market Prices",
            description: `Get the current gold and silver spot prices used for ZakatFlow Nisab threshold calculations, in ${CURRENCY_LIST}.`,
            inputSchema: z.strictObject({
                currency: z.string().default(DEFAULT_CURRENCY).describe(`Currency to return prices in: ${CURRENCY_LIST}. Any other currency returns USD prices, and the result says so.`),
            }),
            outputSchema: {
                goldPerOunce: z.number(),
                silverPerOunce: z.number(),
                goldPerGram: z.number(),
                silverPerGram: z.number(),
                gramsPerOunce: z.number(),
                asOf: z.string().nullable(),
                updatedAt: updatedAtSchema,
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
            const requested = (currency || DEFAULT_CURRENCY).trim().toUpperCase();
            const supported = CURRENCIES.includes(requested);
            const used = supported ? requested : DEFAULT_CURRENCY;
            const prices = await getMetalPrices(used);
            const goldPerGram = perGram(prices.gold);
            const silverPerGram = perGram(prices.silver);
            const currencyNote = supported ? "" : `\nNote: ZakatFlow has no prices in ${requested}. These are in ${used}, not converted.`;

            return {
                content: [
                    {
                        type: "text" as const,
                        text: `Metal prices used for Nisab: ${describePrices(prices)}
Gold: ${formatMoney(goldPerGram, used, { fixed: true })}/gram
Silver: ${formatMoney(silverPerGram, used, { fixed: true })}/gram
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
                    ...(prices.updatedAt && { updatedAt: prices.updatedAt }),
                    currency: used,
                },
            };
        }
    );
}
