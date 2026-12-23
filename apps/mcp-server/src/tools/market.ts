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
    server.tool(
        "get_market_prices",
        "Get current gold and silver market prices used for Nisab threshold calculations.",
        {
            currency: z.string().default("USD").describe("Currency to return prices in (Currently only USD supported).")
        },
        {
            title: "Get Market Prices",
            readOnlyHint: true,
            destructiveHint: false,
            openWorldHint: false,
        },
        async () => {
            const prices = await getMetalPrices();

            return {
                content: [
                    {
                        type: "text",
                        text: `Metal prices used for Nisab: ${describePrices(prices)}
Gold: $${perGram(prices.gold).toFixed(2)}/gram
Silver: $${perGram(prices.silver).toFixed(2)}/gram
Grams per Ounce: ${GRAMS_PER_OUNCE}`
                    }
                ]
            };
        }
    );
}
