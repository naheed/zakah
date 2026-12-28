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
import { calculateZakat, DEFAULT_METHOD, ZAKAT_PRESETS } from "@zakatflow/core";

import { getMetalPrices } from "../prices.js";
import { SESSION_ASSET_ORDER, SessionStore, type ZakatSessionState } from "../session/store.js";
import { type FinancialInput, financialFields, findConflict, MADHAB_IDS, retirementAccessNote, toFormData } from "./financial_input.js";
import { confirmedInput, progress } from "./interactive.js";
import { buildReportLink, NO_REPORT_LINK_NOTE, REPORT_LINK_PRIVACY_NOTE } from "./report_link.js";
import { formatEntry, reviewInputs, reviewSchema } from "./review.js";

const firstSentence = (text = "") => text.match(/^.*?\.(?=\s|$)/)?.[0] ?? text;

/** Every amount calculate_zakat takes, so a new one is never missing from a report. The full rules are said there. */
const briefFields = Object.fromEntries(Object.entries(financialFields).map(([name, field]) =>
    [name, field.describe(firstSentence(field.description))])) as typeof financialFields;

const reportInput = z.strictObject({
    sessionId: z.string().optional().describe("The session ID from start_session, when the amounts were entered step by step. The report then takes every balance and the method from the session, so no amounts are needed here."),
    ...briefFields,
    cash: z.number().nonnegative().optional().describe("Total liquid cash in USD."),
    gold_value: z.number().nonnegative().optional().describe("Value of gold investment in USD."),
    silver_value: z.number().nonnegative().optional().describe("Value of silver investment in USD."),
    stocks: z.number().nonnegative().optional().describe("Value of stocks, index funds, or ETFs in USD. Bonds belong in bonds."),
    bonds: financialFields.bonds,
    retirement: z.number().nonnegative().optional().describe("Total vested retirement balance in USD."),
    retirement_total: financialFields.retirement_total.describe("The same as retirement, under its calculate_zakat name. Send one of them."),
    over_59_half: financialFields.over_59_half,
    first_retirement_access_year: financialFields.first_retirement_access_year,
    loans: z.number().nonnegative().optional().describe("Immediate deductible debts due now in USD."),
    madhab: z.enum(MADHAB_IDS).optional().describe("Methodology ID. Defaults to 'bradford', or to the method of the session."),
    nisab_standard: z.enum(["silver", "gold"]).optional().describe("Only if the user asked for a specific nisab. Defaults to the method's own."),
});

const dollars = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });

const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

/** A session is the only source of its amounts. Returns what is wrong if the call says something else. */
function findSessionProblem(session: ZakatSessionState, sent: Partial<FinancialInput>, madhab?: string): string | null {
    const { handoff, nextHint } = progress(session, false);
    if (handoff) return `No link was made, because some amounts are not settled yet. ${nextHint}`;
    const { madhab: method, ...confirmed } = confirmedInput(session);
    if (madhab && madhab !== method) {
        return `No link was made, because the session uses ${method}. To report another method, first use add_asset with operation change_method.`;
    }
    const entered: Partial<FinancialInput> = confirmed;
    // A zero means the same as leaving the amount out
    const different = (Object.keys(sent) as (keyof FinancialInput)[]).filter((field) => sent[field] && sent[field] !== entered[field]);
    if (different.length) {
        return `No link was made, because ${different.join(", ")} differs from the session. Send sessionId without amounts, or change the session with add_asset first.`;
    }
    return Object.values(session.review).includes("reviewed") || Object.keys(session.details).length ? null
        : "No link was made, because the session has no amounts yet.";
}

export function registerReportingTools(server: McpServer) {
    server.registerTool(
        "create_report_link",
        {
            title: "Create Report Link",
            description: "Generate a shareable deep link to a full Zakat calculation breakdown on ZakatFlow.org with the user's asset figures pre-filled in the URL. Use this only when the user asks for a link. It takes a sessionId, or the same amounts as calculate_zakat, each under its own field. calculate_zakat returns a link for its own amounts in reportLink. Returns the total that the report shows and the amounts in it. Anyone who has the link can see the amounts in it, so tell the user before they share it. This tool stores nothing.",
            inputSchema: reportInput,
            outputSchema: {
                reportLink: z.string(),
                methodologyId: z.string(),
                nisabStandard: z.enum(["silver", "gold"]),
                methodology: z.string(),
                zakatDue: z.number().describe("The total that the report shows, in USD."),
                included: reviewSchema.shape.inputs.describe("Every amount in the report. Anything else is not in it."),
                skippedCategories: z.array(z.enum(SESSION_ASSET_ORDER)).optional().describe("Left out of the session by choice."),
                unansweredCategories: z.array(z.enum(SESSION_ASSET_ORDER)).optional().describe("Never mentioned in the session, so not in the report."),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Generating report link…",
                "openai/toolInvocation/invoked": "Report link ready",
            },
        },
        async ({ sessionId, madhab, nisab_standard, retirement, ...amounts }) => {
            if (retirement && amounts.retirement_total) return failure("Send retirement or retirement_total, not both.");
            const sent = { ...amounts, ...(retirement !== undefined && { retirement_total: retirement }) };

            const session = sessionId === undefined ? undefined : SessionStore.get(sessionId);
            if (sessionId !== undefined && !session) {
                return failure("Session not found or expired, so no link was made. Next step: call this tool again without sessionId, with every balance already confirmed in this conversation, each under its own field, and the method.");
            }
            const sessionProblem = session && findSessionProblem(session, sent, madhab);
            if (sessionProblem) return failure(sessionProblem);

            const { madhab: selectedMadhab = DEFAULT_METHOD, ...given } = session ? confirmedInput(session) : { ...sent, madhab };
            const input: FinancialInput = { cash: 0, ...given };
            const problem = findConflict(input, "retirement");
            if (problem) return failure(problem);

            const prices = await getMetalPrices();
            const formData = toFormData(input, prices, selectedMadhab, nisab_standard);
            const result = calculateZakat(formData, prices.silver, prices.gold);
            if (!Number.isFinite(result.zakatDue)) return failure("Check the amounts before making a link.");

            const link = await buildReportLink(formData);
            if (!link) return failure(NO_REPORT_LINK_NOTE);

            const { name } = ZAKAT_PRESETS[selectedMadhab].meta;
            const included = reviewInputs(input).inputs.filter(({ value }) => value);
            const { skipped = [], unanswered = [] } = session ? progress(session, false) : {};
            const lines = [
                `Zakat due in this report: ${dollars(result.zakatDue)} (${name}, estimate)`,
                `Amounts in this report: ${included.map((entry) => `${entry.label} ${formatEntry(entry)}`).join(", ") || "none"}. Anything else is not in it.`,
                ...(skipped.length ? [`Left out by choice: ${skipped.join(", ")}.`] : []),
                ...(unanswered.length ? [`Not asked: ${unanswered.join(", ")}.`] : []),
                retirementAccessNote(input, [selectedMadhab]),
            ].filter((line) => line !== null);

            return {
                content: [{
                    type: "text" as const,
                    text: `Here is your **ZakatFlow Official Report**:
[View Full Breakdown](${link})

${lines.join("\n")}

${REPORT_LINK_PRIVACY_NOTE} The report can be saved or printed from the website.`,
                }],
                structuredContent: {
                    reportLink: link,
                    methodologyId: selectedMadhab,
                    nisabStandard: formData.nisabStandard,
                    methodology: name,
                    zakatDue: result.zakatDue,
                    included,
                    ...(session && { skippedCategories: skipped, unansweredCategories: unanswered }),
                },
            };
        }
    );
}
