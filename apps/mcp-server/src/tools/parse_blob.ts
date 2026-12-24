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

const KEYWORDS: [category: string, pattern: string][] = [
    // Monthly costs, not assets or debts due now. Matched so their amounts are not given to a neighbour.
    ['ignored', String.raw`mortgage(?:\s+(?:loan|payment)s?)?|rent|salary|expenses`],
    ['retirement', String.raw`40[13]\s*\(?[kb]\)?|(?:roth\s+|traditional\s+)?ira|retirement`],
    ['loans', String.raw`loans?|debts?|credit\s+cards?`],
    ['cash', String.raw`cash|checking|savings?|bank`],
    ['gold', 'gold'],
    ['silver', 'silver'],
    ['stocks', String.raw`stocks?|investments?|shares?|etfs?|index\s+funds?`],
    ['crypto', String.raw`crypto(?:currency)?|bitcoins?|btc|eth(?:ereum)?`],
];
const KEYWORD_PATTERN = new RegExp(KEYWORDS.map(([, p]) => String.raw`(?<!\w)(${p})(?!\w)`).join('|'), 'g');
const AMOUNT_PATTERN =
    /(?<![\w.,])(\$\s*)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s*(k|m|thousand|million)(?!\w))?(?![\d,]*\d)/g;
// A bare number before one of these counts or weighs something; it is not a dollar figure.
const NOT_DOLLARS =
    /^\s*(?:%|(?:percent|g|gm|grams?|kg|oz|ounces?|tolas?|shares?|btc|bitcoins?|eth(?:ereum)?|years?|yrs?|months?)(?!\w))/;
const CLAUSE_BREAK = /[;\n+]|,(?!\d{3})|\.(?=\s|$)|\s(?:and|plus|with)\s/;

interface Amount { value: number; marked: boolean; usable: boolean; start: number; end: number }
interface Keyword { category: string; start: number; end: number }

function findKeywords(clause: string): Keyword[] {
    return [...clause.matchAll(KEYWORD_PATTERN)].map((m) => ({
        category: KEYWORDS[m.slice(1).findIndex((group) => group !== undefined)][0],
        start: m.index,
        end: m.index + m[0].length,
    }));
}

function findAmounts(clause: string, keywords: Keyword[]): Amount[] {
    return [...clause.matchAll(AMOUNT_PATTERN)]
        .map((m) => {
            const [match, dollar, whole, fraction = '', suffix] = m;
            const scale = !suffix ? 1 : suffix.startsWith('m') ? 1_000_000 : 1_000;
            const end = m.index + match.length;
            const marked = !!(dollar || suffix);
            return {
                value: Math.round(parseFloat(whole.replace(/,/g, '') + fraction) * scale * 100) / 100,
                marked,
                usable: marked || !NOT_DOLLARS.test(clause.slice(end)),
                start: m.index,
                end,
            };
        })
        // "401k" is an account, not $401,000
        .filter((a) => !keywords.some((k) => a.start < k.end && k.start < a.end));
}

function pairAmounts(amounts: Amount[], keywords: Keyword[]): [Amount, Keyword][] {
    // "$2k in credit card debt" names one category twice, so keep the first of each run
    const distinct = keywords.filter((k, i) => {
        const prev = keywords[i - 1];
        return prev?.category !== k.category || amounts.some((a) => a.start >= prev.end && a.end <= k.start);
    });
    if (amounts.length === distinct.length) return amounts.map((a, i) => [a, distinct[i]]);

    const distance = (a: Amount, k: Keyword) => (k.start >= a.end ? k.start - a.end : a.start - k.end);
    const candidates = amounts.some((a) => a.marked) ? amounts.filter((a) => a.marked) : amounts;
    return candidates.map((a) => [a, distinct.reduce((best, k) => (distance(a, k) < distance(a, best) ? k : best))]);
}

/** Dollar amounts by category. Several amounts in one category (checking and savings) are added up. */
export function extractAssetsFromText(blob: string): Record<string, number> {
    const assets: Record<string, number> = {};
    let pending: Keyword[] = [];

    for (const clause of blob.toLowerCase().split(CLAUSE_BREAK)) {
        let keywords = findKeywords(clause);
        const amounts = findAmounts(clause, keywords);
        if (amounts.length === 0) {
            if (clause.trim()) pending = keywords;
            continue;
        }
        // An amount alone on its line belongs to the heading before it
        if (keywords.length === 0 && !/[a-z]/.test(clause.replace(AMOUNT_PATTERN, ''))) {
            keywords = pending.slice(-1).map((k) => ({ ...k, start: 0, end: 0 }));
        }
        pending = [];
        if (keywords.length === 0) continue;

        for (const [amount, { category }] of pairAmounts(amounts, keywords)) {
            if (amount.usable && category !== 'ignored') {
                assets[category] = (assets[category] ?? 0) + amount.value;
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
            description: "Extract structured asset and liability dollar amounts (cash, gold, silver, stocks, crypto, retirement, loans) from unstructured text, supporting both 'cash: $50,000' and '$50,000 in cash' plus k/m shorthand. Only for long or messy notes. When the amounts are already clear, call calculate_zakat directly.",
            inputSchema: z.strictObject({
                blob: z.string().describe("The unstructured user text describing their financial assets and liabilities."),
            }),
            outputSchema: {
                assets: z.record(z.string(), z.number()),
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
