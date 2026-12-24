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
import { SESSION_ASSET_ORDER, SESSION_TTL_MS, SessionStore, type ZakatSessionState } from "../session/store.js";
import { calculateZakat, ZAKAT_PRESETS } from "@zakatflow/core";
import { getMetalPrices } from "../prices.js";
import { financialFields, MADHAB_IDS, retirementAccessNote, toFormData } from "./financial_input.js";
import { WIDGET_URI } from "../widget/template.js";

const category = z.enum(SESSION_ASSET_ORDER);
const method = z.enum(MADHAB_IDS);
const retirementAnswers = {
    over_59_half: financialFields.over_59_half,
    first_retirement_access_year: financialFields.first_retirement_access_year,
};
const sessionInput = z.strictObject({
    sessionId: z.string().describe("The session ID returned by start_session."),
    operation: z.enum(['add', 'set', 'remove', 'skip', 'change_method', 'review', 'finish']).optional()
        .describe("Add a signed change, set an absolute balance (including reviewed zero), remove a balance, skip an empty category, change method, review or finish. Omission preserves legacy signed additions."),
    expectedRevision: z.number().int().nonnegative().optional()
        .describe("Send the latest revision with every edit. On conflict review the session and confirm the correction before resubmitting."),
    assetType: category.optional(),
    amount: z.number().optional().describe("USD amount for add or set. Only add accepts a negative correction."),
    madhab: method.optional().describe("New method for change_method only."),
    ...retirementAnswers,
});

const sessionInfo = {
    sessionId: z.string(),
    methodology: z.string(),
    methodologyId: method,
    revision: z.number(),
    expiresAt: z.string(),
};

function snapshot(session: ZakatSessionState) {
    return {
        sessionId: session.id,
        methodology: ZAKAT_PRESETS[session.madhab].meta.name,
        methodologyId: session.madhab,
        revision: session.revision,
        expiresAt: new Date(session.lastUpdated + SESSION_TTL_MS).toISOString(),
    };
}

function calculationInput(session: ZakatSessionState) {
    const { cash, gold, silver, stocks, loans, retirement } = session.balances;
    return {
        cash, madhab: session.madhab,
        ...(session.review.gold === 'reviewed' && { gold_value: gold }),
        ...(session.review.silver === 'reviewed' && { silver_value: silver }),
        ...(session.review.stocks === 'reviewed' && { stocks }),
        ...(session.review.loans === 'reviewed' && { loans }),
        ...(session.review.retirement === 'reviewed' && { retirement_total: retirement }),
        ...(retirement > 0 && {
            over_59_half: session.over_59_half,
            first_retirement_access_year: session.first_retirement_access_year,
        }),
    };
}

const stale = "This session changed. Review its latest balances and confirm your edit before trying again.";
const expired = "Session not found or expired. Start a new session to continue.";

/** Keep USD cent corrections exact without rounding legacy sub-cent values away. */
function sumAmounts(a: number, b: number) {
    const aCents = Math.round(a * 100);
    const bCents = Math.round(b * 100);
    return aCents / 100 === a && bCents / 100 === b && Number.isSafeInteger(aCents + bCents)
        ? (aCents + bCents) / 100
        : a + b;
}

/** Build a candidate first. Validation failures never mutate the stored session. */
function edit(session: ZakatSessionState, request: z.infer<typeof sessionInput>): ZakatSessionState | string {
    const { operation = 'add', assetType, amount, madhab, over_59_half, first_retirement_access_year } = request;
    const reading = operation === 'review' || operation === 'finish';
    if (request.expectedRevision !== undefined && request.expectedRevision !== session.revision) return stale;
    if (!reading && request.operation && request.expectedRevision === undefined) {
        return "Send expectedRevision from the latest session response. Use review if needed.";
    }
    const needsAmount = operation === 'add' || operation === 'set';
    const needsCategory = needsAmount || operation === 'skip' || operation === 'remove';
    if (needsCategory !== (assetType !== undefined) || needsAmount !== (amount !== undefined)
            || (operation === 'change_method') !== (madhab !== undefined)) {
        return "Use category and amount for add or set, category only for skip or remove, and madhab only for change_method.";
    }
    const answersAccess = over_59_half !== undefined || first_retirement_access_year !== undefined;
    if (answersAccess && !needsAmount) return "Retirement answers can only accompany add or set.";
    if (over_59_half === false && first_retirement_access_year) return "Check the two retirement access answers.";
    if (reading) return session;
    if (madhab) return { ...session, madhab };
    if (!assetType) return "Choose a category.";

    const current = session.balances[assetType];
    if (operation === 'skip' && current > 0) return "Remove the nonzero balance before skipping that category.";
    const balance = operation === 'add' ? sumAmounts(current, amount!) : amount ?? 0;
    if (!Number.isFinite(balance)) return "The resulting balance is too large.";
    if (balance < 0) return `Cannot reduce ${assetType} below $0. The session currently has $${current} of ${assetType}.`;
    const delta = sumAmounts(balance, -current);
    const next: ZakatSessionState = {
        ...session,
        balances: { ...session.balances, [assetType]: balance },
        review: { ...session.review, [assetType]: operation === 'skip' ? 'skipped' : 'reviewed' },
        assets: delta ? [...session.assets, { type: assetType, amount: delta }] : session.assets,
    };
    if (assetType === 'retirement' && !balance) {
        next.over_59_half = next.first_retirement_access_year = undefined;
    } else if (answersAccess) {
        next.over_59_half = first_retirement_access_year ? true : over_59_half ?? session.over_59_half;
        next.first_retirement_access_year = over_59_half === false ? false
            : first_retirement_access_year ?? session.first_retirement_access_year;
    }
    return next;
}

const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

export function registerInteractiveTools(server: McpServer) {
    server.registerTool("start_session", {
        title: "Start Session",
        description: "Start an ephemeral in-memory Zakat session. Balances expire 30 minutes after the last update.",
        inputSchema: z.strictObject({ madhab: method.optional() }),
        outputSchema: { ...sessionInfo, expiresInMinutes: z.number() },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: false },
        _meta: {
            "openai/toolInvocation/invoking": "Starting session…",
            "openai/toolInvocation/invoked": "Session started",
        },
    }, async ({ madhab }) => {
        const session = SessionStore.create(madhab);
        return {
            content: [{ type: "text" as const, text: `Session started. ID: ${session.id}` }],
            structuredContent: { ...snapshot(session), expiresInMinutes: SESSION_TTL_MS / 60000 },
            _meta: { widgetSessionId: session.id },
        };
    });

    registerAppTool(server, "add_asset", {
        title: "Update guided estimate",
        description: "Review or edit a temporary Zakat session. Use operation and expectedRevision for edits. Finish at any time to get the confirmed inputs for calculate_zakat. Never automatically retry an additive edit.",
        inputSchema: sessionInput,
        outputSchema: {
            type: z.literal('session_progress'),
            ...sessionInfo,
            assets: z.array(z.object({ type: category, amount: z.number() })),
            balances: z.record(category, z.number()),
            reviewedCategories: z.array(category),
            skippedCategories: z.array(category),
            runningZakat: z.number(),
            nextHint: z.string(),
            calculationInput: z.object({
                cash: financialFields.cash, madhab: method,
                gold_value: financialFields.gold_value, silver_value: financialFields.silver_value,
                stocks: financialFields.stocks, loans: financialFields.loans,
                retirement_total: financialFields.retirement_total, ...retirementAnswers,
            }).optional(),
        },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: false },
        _meta: {
            ui: { resourceUri: WIDGET_URI },
            "openai/toolInvocation/invoking": "Reviewing session…",
            "openai/toolInvocation/invoked": "Estimate ready",
        },
    }, async request => {
        if (!SessionStore.get(request.sessionId)) return failure(expired);
        const prices = await getMetalPrices();
        // No awaits between reading the authoritative revision, calculating, and committing.
        const session = SessionStore.get(request.sessionId);
        if (!session) return failure(expired);
        const candidate = edit(session, request);
        if (typeof candidate === 'string') return failure(candidate);

        const input = calculationInput(candidate);
        const calculation = calculateZakat(toFormData(input, prices, candidate.madhab), prices.silver, prices.gold);
        if (!Number.isFinite(calculation.zakatDue)) return failure("Check the amounts before continuing.");
        const current = candidate === session ? session : SessionStore.update(candidate);
        if (!current) return failure(stale);

        const accessNote = retirementAccessNote(input);
        const finish = request.operation === 'finish';
        const remaining = SESSION_ASSET_ORDER.find(type => !current.review[type]);
        return {
            content: [{
                type: "text" as const,
                text: `New Zakat Due: $${calculation.zakatDue.toFixed(2)}${accessNote ? '\n\n' + accessNote : ''}`,
            }],
            structuredContent: {
                type: 'session_progress' as const,
                ...snapshot(current),
                assets: current.assets,
                balances: current.balances,
                reviewedCategories: SESSION_ASSET_ORDER.filter(type => current.review[type] === 'reviewed'),
                skippedCategories: SESSION_ASSET_ORDER.filter(type => current.review[type] === 'skipped'),
                runningZakat: calculation.zakatDue,
                nextHint: finish ? "Confirm these balances before calculating the final estimate."
                    : remaining ? `Review ${remaining}, skip it, or finish now.` : "Edit a balance or finish now.",
                ...(finish && { calculationInput: input }),
            },
            _meta: { widgetSessionId: current.id },
        };
    });
}
