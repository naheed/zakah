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
import { SESSION_ASSET_ORDER, SESSION_TTL_MS, SessionStore, type SessionAssetType, type ZakatSessionState } from "../session/store.js";
import { calculateZakat, ZAKAT_PRESETS } from "@zakatflow/core";
import { isOutside, OUTSIDE_FIELDS, possibleOverlaps, SESSION_CATEGORIES, type OutsideField } from "../session/coverage.js";
import { getMetalPrices, type MetalPrices } from "../prices.js";
import { financialFields, MADHAB_IDS, retirementAccessNote, toFormData } from "./financial_input.js";
import { changeSchema, describeChange, explainChange } from './change.js';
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
    assetType: z.enum([...SESSION_ASSET_ORDER, ...OUTSIDE_FIELDS]).optional()
        .describe("The session totals cash, gold and silver (investment value in USD), stocks (held long term), retirement (one combined balance) and loans (due now). Send anything else under its own calculate_zakat field name, such as active_trading or crypto, never under the nearest category. The session keeps it and hands off to calculate_zakat."),
    amount: z.number().optional().describe("USD amount for add or set, or grams for gold_grams and silver_grams. Only add accepts a negative correction."),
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

const RETIREMENT_FIELDS: OutsideField[] = ['roth_ira_contributions', 'roth_ira_earnings', 'traditional_ira', 'four_oh_one_k'];
const hasRetirement = ({ balances, outside }: ZakatSessionState) =>
    balances.retirement > 0 || RETIREMENT_FIELDS.some(field => outside[field]);

/** The balances the user gave. Unanswered and skipped categories are left out, never sent as zero. */
function confirmedInput(session: ZakatSessionState) {
    const { cash, gold, silver, stocks, loans, retirement } = session.balances;
    return {
        madhab: session.madhab,
        ...(session.review.cash === 'reviewed' && { cash }),
        ...(session.review.gold === 'reviewed' && { gold_value: gold }),
        ...(session.review.silver === 'reviewed' && { silver_value: silver }),
        ...(session.review.stocks === 'reviewed' && { stocks }),
        ...(session.review.loans === 'reviewed' && { loans }),
        ...(session.review.retirement === 'reviewed' && { retirement_total: retirement }),
        ...(hasRetirement(session) && {
            over_59_half: session.over_59_half,
            first_retirement_access_year: session.first_retirement_access_year,
        }),
    };
}

/** A first entry is progress, not a correction, so it has no earlier estimate to compare with. */
function correction(before: ZakatSessionState, after: ZakatSessionState) {
    const corrected = before.madhab !== after.madhab ? Object.keys(before.review).length > 0
        : SESSION_ASSET_ORDER.some(type => before.review[type] === 'reviewed' && before.balances[type] !== after.balances[type]);
    if (!corrected || !before.prices || !after.prices) return undefined;
    const basis = (session: ZakatSessionState, prices: MetalPrices) => {
        const { madhab, ...input } = confirmedInput(session);
        return { input: { cash: 0, ...input }, madhab, prices };
    };
    return explainChange(basis(before, before.prices), basis(after, after.prices));
}

/** Says what still separates this session from an estimate of everything the user reported. */
function progress(session: ZakatSessionState, finish: boolean) {
    const unanswered = SESSION_ASSET_ORDER.filter(type => !session.review[type]);
    const skipped = SESSION_ASSET_ORDER.filter(type => session.review[type] === 'skipped');
    const confirmed = confirmedInput(session);
    const outside = Object.keys(session.outside) as OutsideField[];
    const overlaps = possibleOverlaps(session.balances, session.outside);
    // calculate_zakat requires cash, so an unanswered balance must be asked for rather than sent as zero.
    const needsCash = !session.review.cash;
    const ready = (finish || outside.length > 0) && !needsCash && !overlaps.length;

    const hints: string[] = [];
    if (outside.length) hints.push(`This subtotal leaves out ${outside.join(', ')}, and no total that includes it has been calculated. Only calculate_zakat can give one, because rates, exemptions and the nisab apply across all assets. The confirmed balances are kept.`);
    for (const { category, fields } of overlaps) {
        hints.push(`Check whether ${fields.join(', ')} is already part of the $${session.balances[category]} in ${category}. If so, set ${category} to what remains. If not, send both.`);
    }
    if (needsCash && (finish || outside.length)) hints.push("Cash has not been answered. Ask for it, or skip it if the user prefers to leave it out.");
    if (ready) {
        if (skipped.length) hints.push(`Left out by choice: ${skipped.join(', ')}. Say so with the estimate.`);
        if (unanswered.length) hints.push(`Not asked: ${unanswered.join(', ')}. Say so with the estimate.`);
        hints.push(outside.length ? "Next step: calculate_zakat with calculationInput, which already combines everything."
            : "Confirm these balances before calculating the final estimate.");
    } else if (!hints.length) {
        hints.push(unanswered.length ? `Review ${unanswered[0]}, skip it, or finish now.` : "Edit a balance or finish now.");
    }

    return {
        unanswered, skipped,
        provisional: outside.length > 0 || unanswered.length > 0 || skipped.length > 0,
        nextHint: hints.join(' '),
        ...(outside.length && { handoff: { tool: 'calculate_zakat' as const, amounts: session.outside, confirmedInput: confirmed, possibleOverlaps: overlaps } }),
        ...(ready && { calculationInput: { cash: 0, ...confirmed, ...session.outside } }),
    };
}

/** Everything needed for the next call, because some clients give the model only this text and never structuredContent. */
function sessionText(session: ZakatSessionState, state: ReturnType<typeof progress>) {
    const list = (types: SessionAssetType[]) => types.join(', ') || 'none';
    const balances = SESSION_ASSET_ORDER.filter(type => session.review[type] === 'reviewed')
        .map(type => `${type} $${session.balances[type]}`).join(', ') || 'none';
    const lines = [
        `Confirmed: ${balances}. Skipped: ${list(state.skipped)}. Not answered: ${list(state.unanswered)}.`,
        `Methodology: ${session.madhab}. Session revision: ${session.revision} (send as expectedRevision with the next edit).`,
    ];
    if (state.calculationInput) lines.push(`calculate_zakat input: ${JSON.stringify(state.calculationInput)}`);
    else if (state.handoff) {
        lines.push(`Held for calculate_zakat: ${JSON.stringify(state.handoff.amounts)}. Confirmed input: ${JSON.stringify(state.handoff.confirmedInput)}`);
    }
    return lines.join('\n');
}

const stale = "This session changed. Review its latest balances and confirm your edit before trying again.";
const expired = "Session not found or expired. No estimate was made for this request. Next step: send the balances already confirmed in this conversation, with the new amount, to calculate_zakat, or enter them in a new session. Ask only for what is missing.";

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

    const current = isOutside(assetType) ? session.outside[assetType] ?? 0 : session.balances[assetType];
    if (operation === 'skip' && isOutside(assetType)) return "Only the six guided categories can be skipped.";
    if (operation === 'skip' && current > 0) return "Remove the nonzero balance before skipping that category.";
    const balance = operation === 'add' ? sumAmounts(current, amount!) : amount ?? 0;
    if (!Number.isFinite(balance)) return "The resulting balance is too large.";
    if (balance < 0) return `Cannot reduce ${assetType} below $0. The session currently has ${assetType.endsWith("_grams") ? `${current} grams` : `$${current}`} of ${assetType}.`;
    const delta = sumAmounts(balance, -current);
    const { [assetType as OutsideField]: _replaced, ...otherOutside } = session.outside;
    const next: ZakatSessionState = isOutside(assetType) ? {
        ...session,
        outside: balance ? { ...otherOutside, [assetType]: balance } : otherOutside,
    } : {
        ...session,
        balances: { ...session.balances, [assetType]: balance },
        review: { ...session.review, [assetType]: operation === 'skip' ? 'skipped' : 'reviewed' },
        assets: delta ? [...session.assets, { type: assetType, amount: delta }] : session.assets,
    };
    if (!hasRetirement(next) && (assetType === 'retirement' || RETIREMENT_FIELDS.includes(assetType as OutsideField))) {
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
        description: "Start an ephemeral in-memory Zakat session for step-by-step entry. Use this when the user chooses to go step by step. It totals six basics: cash, investment gold and silver by value, long-term stocks, one combined retirement balance and debts due now. If the user already mentioned anything else, such as crypto, active trading, jewelry, metal by weight or a mortgage payment, use calculate_zakat instead. Balances expire 30 minutes after the last update.",
        inputSchema: z.strictObject({ madhab: method.optional() }),
        outputSchema: { ...sessionInfo, expiresInMinutes: z.number(), supportedCategories: z.record(category, z.string()) },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: false },
        _meta: {
            "openai/toolInvocation/invoking": "Starting session…",
            "openai/toolInvocation/invoked": "Session started",
        },
    }, async ({ madhab }) => {
        const session = SessionStore.create(madhab);
        return {
            content: [{ type: "text" as const, text: `Session started. ID: ${session.id}` }],
            structuredContent: { ...snapshot(session), expiresInMinutes: SESSION_TTL_MS / 60000, supportedCategories: SESSION_CATEGORIES },
            _meta: { widgetSessionId: session.id },
        };
    });

    registerAppTool(server, "add_asset", {
        title: "Update guided estimate",
        description: "Review or edit a temporary Zakat session. Use operation and expectedRevision for edits. Finish at any time to get the confirmed inputs for calculate_zakat. Amounts outside the six categories are kept and returned in handoff for calculate_zakat, not totalled here. Never automatically retry an additive edit.",
        inputSchema: sessionInput,
        outputSchema: {
            type: z.literal('session_progress'),
            ...sessionInfo,
            assets: z.array(z.object({ type: category, amount: z.number() })),
            balances: z.record(category, z.number()),
            reviewedCategories: z.array(category),
            skippedCategories: z.array(category),
            unansweredCategories: z.array(category),
            runningZakat: z.number().describe("Zakat on the six guided categories only."),
            provisional: z.boolean().describe("True while anything is unanswered, skipped or waiting for calculate_zakat."),
            nextHint: z.string(),
            handoff: z.object({
                tool: z.literal('calculate_zakat'),
                amounts: z.object(financialFields).partial(),
                confirmedInput: z.object({ ...financialFields, madhab: method }).partial(),
                possibleOverlaps: z.array(z.object({ category, fields: z.array(z.enum(OUTSIDE_FIELDS)) })),
            }).optional(),
            calculationInput: z.object({ ...financialFields, madhab: method }).optional(),
            change: changeSchema.optional().describe("Only when this edit corrects a reviewed balance or the method."),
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

        // Only the six categories: an outside amount may already be inside one of them.
        const input = { cash: 0, ...confirmedInput(candidate) };
        const calculation = calculateZakat(toFormData(input, prices, candidate.madhab), prices.silver, prices.gold);
        if (!Number.isFinite(calculation.zakatDue)) return failure("Check the amounts before continuing.");
        const current = candidate === session ? session : SessionStore.update({ ...candidate, prices });
        if (!current) return failure(stale);

        const accessNote = retirementAccessNote({ ...input, ...current.outside });
        const state = progress(current, request.operation === 'finish');
        const { unanswered, skipped, provisional, nextHint, ...handoff } = state;
        const change = correction(session, current);
        const label = provisional ? 'Provisional subtotal, not a final estimate' : 'New Zakat Due';
        return {
            content: [{
                type: "text" as const,
                text: `${label}: $${calculation.zakatDue.toFixed(2)}\n${change ? describeChange(change, calculation.zakatDue) + '\n' : ''}${sessionText(current, state)}\n${nextHint}${accessNote ? '\n\n' + accessNote : ''}`,
            }],
            structuredContent: {
                type: 'session_progress' as const,
                ...snapshot(current),
                assets: current.assets,
                balances: current.balances,
                reviewedCategories: SESSION_ASSET_ORDER.filter(type => current.review[type] === 'reviewed'),
                skippedCategories: skipped,
                unansweredCategories: unanswered,
                runningZakat: calculation.zakatDue,
                provisional,
                nextHint,
                ...handoff,
                ...(change && { change }),
            },
            _meta: { widgetSessionId: current.id },
        };
    });
}
