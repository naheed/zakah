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
import { CURRENCIES, currencyName, CURRENCY_LIST, formatMoney } from "../currency.js";
import { AMBIGUITIES, EXCLUSIONS, extractAmounts, type Extraction, UNITS, UNRESOLVED } from "./extract_amounts.js";
import { type FinancialInput, financialFields } from "./financial_input.js";

/** Amounts by category. Several amounts in one category (checking and savings) are added up. */
export function extractAssetsFromText(blob: string): Record<string, number> {
    return extractAmounts(blob).assets;
}

const codes = <T extends object>(table: T) => Object.keys(table) as [keyof T & string, ...(keyof T & string)[]];
const fieldSchema = z.enum(codes(financialFields) as [keyof FinancialInput, ...(keyof FinancialInput)[]]);
const figure = { amount: z.number(), unit: z.enum(UNITS) };

const extractionSchema = z.object({
    status: z.enum(['complete', 'partial', 'none'])
        .describe("complete: every amount found is mapped or excluded. partial: some amounts are ambiguous or unresolved, so the mapped ones give only a subtotal. none: no amounts found."),
    mapped: z.array(z.object({ ...figure, field: fieldSchema }))
        .describe("Ready to send to calculate_zakat under this field. Add up entries that share a field."),
    ambiguous: z.array(z.object({ ...figure, reason: z.enum(codes(AMBIGUITIES)), question: z.string(), candidateFields: z.array(fieldSchema) }))
        .describe("The amount is clear but where it belongs is not. question says what only the user can settle."),
    unresolved: z.array(z.object({ ...figure, reason: z.enum(codes(UNRESOLVED)), question: z.string(), candidateFields: z.array(fieldSchema) }))
        .describe("A holding or debt that cannot be used as given, which is not the same as zero. question says what is missing."),
    excluded: z.array(z.object({ ...figure, reason: z.enum(codes(EXCLUSIONS)) }))
        .describe("Deliberately not counted, to avoid counting money twice or deducting a long-term balance."),
}).describe("Accounts for each amount found, once.");

/** Says in words exactly what the structured result says. */
function describeExtraction({ status, mapped, ambiguous, unresolved, excluded }: Extraction, currency: string): string {
    const show = ({ amount, unit }: { amount: number; unit: string }) =>
        unit === currency ? formatMoney(amount, currency, { digits: 3 })
            : `${amount.toLocaleString('en-US')} ${unit === 'count' ? 'units' : unit === 'other_currency' ? 'in another currency' : unit}`;
    const section = (title: string, lines: string[]) => (lines.length ? [`${title}\n${lines.map((l) => `- ${l}`).join('\n')}`] : []);
    const options = (fields: string[]) => (fields.length ? ` (${fields.join(' or ')})` : '');

    return [
        ...section('Ready for calculate_zakat:', mapped.map((e) => `${show(e)}: ${e.field}`)),
        ...section('Needs an answer first:', [
            ...ambiguous.map((e) => `${show(e)}${options(e.candidateFields)}: ${e.question}`),
            ...unresolved.map((e) => `${show(e)}${options(e.candidateFields)}: ${e.question}`),
        ]),
        ...section('Not counted:', excluded.map((e) => `${show(e)}: ${EXCLUSIONS[e.reason]}`)),
        ...(status === 'partial' ? ['This is incomplete. The ready amounts alone give a subtotal, not a final total.'] : []),
    ].join('\n\n');
}

export function registerParseBlob(server: McpServer) {
    server.registerTool(
        "parse_blob_input",
        {
            title: "Parse Financial Text",
            description: "Extract structured asset and liability amounts, in dollars or pounds, (cash, gold, silver, stocks, crypto, retirement, loans) from unstructured text, supporting both 'cash: $50,000' and '$50,000 in cash' plus k/m shorthand. Use this for long or unstructured notes. calculate_zakat accepts amounts directly. The extraction result accounts for each amount found: ready for a calculate_zakat field, in need of an answer from the user (with the question), or left out (with the reason). It reads common phrasings and can miss unusual ones. found only means at least one category was recognized.",
            inputSchema: z.strictObject({
                currency: z.enum(CURRENCIES).optional().describe(`The currency of amounts written without one: ${CURRENCY_LIST}. When omitted, it is the only currency the text names, or USD. Amounts in any other currency are returned as unresolved.`),
                blob: z.string().describe("The unstructured user text describing their financial assets and liabilities."),
            }),
            outputSchema: {
                currency: z.string().describe('ISO 4217 code of the mapped amounts and of assets. Send the same currency to calculate_zakat.'),
                assets: z.record(z.string(), z.number()).describe("Totals by broad category. Does not separate active from passive stocks or flag unclear amounts; use extraction for that."),
                found: z.boolean().describe("At least one category was recognized. Not proof that every amount was."),
                extraction: extractionSchema,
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
        async ({ blob, currency: requested }) => {
            const { assets, currency, extraction } = extractAmounts(blob, requested);
            const found = Object.keys(assets).length > 0;
            const text = [
                ...(found ? [`Parsed assets from text: ${JSON.stringify(assets, null, 2)}`] : []),
                ...(extraction.status === 'none' ? [] : [`Currency: ${currencyName(currency)}`, describeExtraction(extraction, currency)]),
            ].join('\n\n');

            return {
                content: [{
                    type: "text" as const,
                    text: text || "Could not identify any specific assets in the text. Please try listing them like 'I have $50,000 in cash and $10k in gold'.",
                }],
                structuredContent: {
                    currency,
                    assets,
                    found,
                    extraction,
                },
            };
        }
    );
}
