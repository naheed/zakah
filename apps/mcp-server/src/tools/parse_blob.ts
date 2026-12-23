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

const AMOUNT_PATTERN = String.raw`\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?(?:\s*([kKmM])(?![a-z]))?`;

const CATEGORY_KEYWORDS: Record<string, string> = {
    cash: String.raw`(?:cash|checking|savings?|bank)`,
    gold: String.raw`gold`,
    silver: String.raw`silver`,
    stocks: String.raw`(?:stocks?|investments?|shares?|etfs?|index\s+funds?)`,
    crypto: String.raw`(?:crypto(?:currency)?|bitcoin|btc|eth(?:ereum)?)`,
    retirement: String.raw`(?:401\s*\(?k\)?|ira|retirement)`,
    loans: String.raw`(?:loans?|debt|credit\s+cards?)`,
};

function parseAmount(rawNumber: string, rawFraction: string | undefined, suffix: string | undefined): number {
    const base = parseFloat(`${rawNumber.replace(/,/g, '')}${rawFraction ? `.${rawFraction}` : ''}`);
    if (!Number.isFinite(base)) return NaN;
    const mult = suffix ? (suffix.toLowerCase() === 'm' ? 1_000_000 : 1_000) : 1;
    return base * mult;
}

export function extractAssetsFromText(blob: string): Record<string, number> {
    const text = blob.toLowerCase();
    const assets: Record<string, number> = {};

    for (const [category, kw] of Object.entries(CATEGORY_KEYWORDS)) {
        // Pattern 1: keyword followed by amount (e.g., "cash: $50,000", "gold 10k")
        const kwFirst = new RegExp(`${kw}[^\\d$]{0,20}${AMOUNT_PATTERN}`, 'i');
        // Pattern 2: amount followed by keyword (e.g., "$50,000 in cash", "10k of gold")
        const amtFirst = new RegExp(`${AMOUNT_PATTERN}\\s*(?:in|of|worth\\s+of)?\\s*${kw}\\b`, 'i');

        const match = text.match(amtFirst) || text.match(kwFirst);
        if (match) {
            const value = parseAmount(match[1], match[2], match[3]);
            if (Number.isFinite(value) && value >= 0) {
                assets[category] = value;
            }
        }
    }

    return assets;
}

export function registerParseBlob(server: McpServer) {
    server.registerTool(
        "parse_blob_input",
        {
            title: "Parse Financial Text",
            description: "Extract structured asset and liability dollar amounts (cash, gold, silver, stocks, crypto, retirement, loans) from unstructured text, supporting both 'cash: $50,000' and '$50,000 in cash' plus k/m shorthand.",
            inputSchema: {
                blob: z.string().describe("The unstructured user text describing their financial assets and liabilities."),
            },
            outputSchema: {
                assets: z.record(z.number()),
                found: z.boolean(),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Parsing asset figures…",
                "openai/toolInvocation/invoked": "Asset figures parsed",
            },
        },
        async ({ blob }: { blob: string }) => {
            const assets = extractAssetsFromText(blob);
            const found = Object.keys(assets).length > 0;

            return {
                content: [{
                    type: "text" as const,
                    text: found
                        ? `Parsed assets from text: ${JSON.stringify(assets, null, 2)}`
                        : "Could not identify any specific assets in the text. Please try listing them like 'I have $50,000 in cash and $10k in gold'.",
                }],
                structuredContent: {
                    assets,
                    found,
                },
            };
        }
    );
}
