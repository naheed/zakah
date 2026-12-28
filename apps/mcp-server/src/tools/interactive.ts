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
import { SESSION_ASSET_ORDER, SESSION_TTL_MS, SessionStore, STALE_REVISION, type SessionAssetType, type ZakatSessionState } from "../session/store.js";
import { calculateZakat, ZAKAT_PRESETS } from "@zakatflow/core";
import { alternativeTo, DETAIL_FIELDS, enteredDetails, isDetail, mayBeInside, possibleOverlaps, SESSION_CATEGORIES, type DetailField } from "../session/coverage.js";
import { CURRENCY_LIST, countryOf, currencyName, DEFAULT_CURRENCY, describeCurrency, findMissingCurrency, isMonthlyUnit } from "../currency.js";
import { getMetalPrices, type MetalPrices } from "../prices.js";
import { financialFields, findConflict, MADHAB_IDS, NOT_ENDORSED, retirementAccessNote, toFormData } from "./financial_input.js";
import { reviewInputs, reviewSchema } from "./review.js";
import { breakdownSchema, findUnassessed, unassessedNote } from './explanation.js';
import { changeSchema, describeChange, explainChange } from './change.js';
import { WIDGET_URI } from "../widget/template.js";

const category = z.enum(SESSION_ASSET_ORDER);
const entry = z.enum([...SESSION_ASSET_ORDER, ...DETAIL_FIELDS]);
const method = z.enum(MADHAB_IDS);
const retirementAnswers = {
    over_59_half: financialFields.over_59_half,
    first_retirement_access_year: financialFields.first_retirement_access_year,
};
const sessionInput = z.strictObject({
    sessionId: z.string()
        .describe("The session ID returned by start_session in this conversation. The user never sees it, so never ask them for it. Without one, ask for their amounts again."),
    operation: z.enum(['add', 'set', 'remove', 'skip', 'reclassify', 'change_method', 'review', 'finish']).optional()
        .describe("Add a signed change, set an absolute balance (including reviewed zero), remove a balance, skip an empty category, reclassify money from one category to another, change method, review or finish. Omission preserves legacy signed additions."),
    expectedRevision: z.number().int().nonnegative().optional()
        .describe("Send the latest revision with every edit. On conflict review the session and confirm the correction before resubmitting."),
    assetType: entry.optional()
        .describe("Basic categories: cash, gold and silver (investment value), stocks (held long term), retirement (one combined balance) and loans (due now). Everything else has its own field, with the same meaning as in calculate_zakat, such as active_trading, crypto, gold_jewelry, gold_grams, four_oh_one_k, pension_equity or monthly_mortgage (one month's payment). The nearest basic category would count it wrongly. Metal is entered by value or weight, and retirement combined or by account, never both."),
    fromType: entry.optional().describe("For reclassify only: the category the money moves out of. assetType is where it belongs. Omit amount to move all of it."),
    amount: z.number().optional().describe("Amount for add, set or a partial reclassify, in the currency of the session, or grams for gold_grams and silver_grams. Only add accepts a negative correction."),
    separateHolding: z.boolean().optional()
        .describe("True when the user has made clear that this amount is not already part of a related balance, such as active trades listed apart from long-term stocks, or a mortgage payment apart from card debt. Otherwise a possible double count stays out of the subtotal."),
    currency: financialFields.currency.describe(`The currency of amount: ${CURRENCY_LIST}. A session has one currency, set when it starts or with the first amount. An amount in another currency is refused, never converted.`),
    madhab: method.optional().describe("New method for change_method only."),
    gold_karat: financialFields.gold_karat.describe("Purity in karats, sent with gold_grams. One session has one purity. For pieces of different purity, enter the total pure weight (weight × karat ÷ 24) with gold_karat 24. Omit it if unknown. Pure gold is then assumed."),
    ...retirementAnswers,
});

const sessionInfo = {
    sessionId: z.string(),
    methodology: z.string(),
    methodologyId: method,
    currency: z.string().describe('ISO 4217 code of every amount in the session.'),
    currencyBasis: z.enum(['given', 'assumed']),
    revision: z.number(),
    expiresAt: z.string(),
};

function snapshot(session: ZakatSessionState) {
    return {
        sessionId: session.id,
        methodology: ZAKAT_PRESETS[session.madhab].meta.name,
        methodologyId: session.madhab,
        currency: session.currency ?? DEFAULT_CURRENCY,
        currencyBasis: session.currency ? 'given' as const : 'assumed' as const,
        revision: session.revision,
        expiresAt: new Date(session.lastUpdated + SESSION_TTL_MS).toISOString(),
    };
}

const isRetirement = (type: SessionAssetType | DetailField) =>
    type === 'retirement' || (isDetail(type) && alternativeTo(type) === 'retirement');
const hasRetirement = (session: ZakatSessionState) =>
    session.balances.retirement > 0 || enteredDetails(session).some(isRetirement);

const pick = (details: ZakatSessionState['details'], fields: DetailField[]): ZakatSessionState['details'] =>
    Object.fromEntries(fields.map(field => [field, details[field]]));

/** The label, kind and unit that calculate_zakat shows for the same amount. */
function describeDetail(field: DetailField, value: number, currency?: string, gold_karat?: number) {
    const { label, kind, unit } = reviewInputs({ currency, cash: 0, [field]: value, gold_karat }).inputs.at(-1)!;
    return { field, label, kind, unit, value };
}
const isMoneyAsset = (field: DetailField) => {
    const { kind, unit } = describeDetail(field, 1);
    return kind === 'asset' && unit !== 'grams' && !isMonthlyUnit(unit);
};
/** Without rounding or grouping, so that an assistant can send the same number back. */
const inUnits = ({ currency }: Pick<ZakatSessionState, 'currency'>, type: SessionAssetType | DetailField, value: number) =>
    isDetail(type) && describeDetail(type, value).unit === 'grams' ? `${value} grams` : countryOf(currency).currency.symbol + value;

/** Every amount the user gave that is safe to count. Unanswered and skipped categories are left out, never sent as zero. */
export function confirmedInput(session: ZakatSessionState) {
    const { cash, gold, silver, stocks, loans, retirement } = session.balances;
    const held = possibleOverlaps(session).flatMap(({ fields }) => fields);
    return {
        madhab: session.madhab,
        ...(session.currency && { currency: session.currency }),
        ...(session.review.cash === 'reviewed' && { cash }),
        ...(session.review.gold === 'reviewed' && { gold_value: gold }),
        ...(session.review.silver === 'reviewed' && { silver_value: silver }),
        ...(session.review.stocks === 'reviewed' && { stocks }),
        ...(session.review.loans === 'reviewed' && { loans }),
        ...(session.review.retirement === 'reviewed' && { retirement_total: retirement }),
        ...pick(session.details, enteredDetails(session).filter(field => !held.includes(field))),
        ...(session.details.gold_grams && session.gold_karat !== undefined && { gold_karat: session.gold_karat }),
        ...(hasRetirement(session) && {
            over_59_half: session.over_59_half,
            first_retirement_access_year: session.first_retirement_access_year,
        }),
    };
}

/** How each basic category is named in the one optional question about anything left. */
const OPTIONAL_LABELS: Record<SessionAssetType, string> = {
    cash: 'cash', gold: 'gold', silver: 'silver', stocks: 'investments', retirement: 'retirement accounts', loans: 'debts due now',
};

const OFFER = "One optional question covers the rest: is there anything else to include";
const NOTHING_MORE = "The user can edit a balance or finish. Nothing else is required. The optional question about anything else was already returned in this session, so a reply is complete with the subtotal and the choice to edit or finish.";

/** The next step when nothing is unclear. It never walks through the categories one by one. */
function nextStep(session: ZakatSessionState, unanswered: SessionAssetType[]) {
    if (unanswered.includes('cash')) return "Cash has not been answered, and an estimate needs it unless the user skips it. Everything else is optional.";
    if (!unanswered.length || session.offeredMore) return NOTHING_MORE;
    return `The user can edit a balance or finish now. Nothing else is required. ${OFFER}, such as ${unanswered.map(type => OPTIONAL_LABELS[type]).join(', ')}?`;
}

/** A first entry is progress, not a correction, so it has no earlier estimate to compare with. */
function correction(before: ZakatSessionState, after: ZakatSessionState) {
    const entered = [...SESSION_ASSET_ORDER.filter(type => before.review[type] === 'reviewed'), ...enteredDetails(before)];
    const corrected = before.madhab !== after.madhab ? entered.length > 0
        : entered.some(type => amountOf(before, type) !== amountOf(after, type)
            || (type === 'gold_grams' && (before.gold_karat ?? 24) !== (after.gold_karat ?? 24)));
    if (!corrected || !before.prices || !after.prices) return undefined;
    const basis = (session: ZakatSessionState, prices: MetalPrices) => {
        const { madhab, ...input } = confirmedInput(session);
        return { input: { cash: 0, ...input }, madhab, prices };
    };
    return explainChange(basis(before, before.prices), basis(after, after.prices));
}

/** Says what still separates this session from an estimate of everything the user reported. */
export function progress(session: ZakatSessionState, finish: boolean) {
    const answeredByDetail = enteredDetails(session).map(alternativeTo);
    const unanswered = SESSION_ASSET_ORDER.filter(type => !session.review[type] && !answeredByDetail.includes(type));
    const skipped = SESSION_ASSET_ORDER.filter(type => session.review[type] === 'skipped' && !answeredByDetail.includes(type));
    const confirmed = confirmedInput(session);
    const overlaps = possibleOverlaps(session);
    const held = overlaps.flatMap(({ fields }) => fields);
    // calculate_zakat requires cash, so an unanswered balance must be asked for rather than sent as zero.
    const needsCash = !session.review.cash;
    const ready = finish && !needsCash && !overlaps.length;

    const hints: string[] = [];
    if (held.length) hints.push(`This subtotal leaves out ${held.join(', ')}, and no total that includes it has been calculated. The other balances are kept.`);
    for (const { category, fields } of overlaps) {
        const names = fields.join(', ');
        hints.push(`Only the user knows whether ${names} is already part of the ${inUnits(session, category, session.balances[category])} in ${category}. If it is, set ${category} to what remains, with separateHolding true. If it is not, set ${names} again with separateHolding true.`);
    }
    if (needsCash && finish) hints.push("Cash has not been answered. Ask for it, or skip it if the user prefers to leave it out.");
    if (ready) {
        if (skipped.length) hints.push(`Left out by choice: ${skipped.join(', ')}. Say so with the estimate.`);
        if (unanswered.length) hints.push(`Not asked: ${unanswered.join(', ')}. Say so with the estimate.`);
        hints.push(session.finishedRevision === session.revision
            ? "These balances were already shown for confirmation and have not changed. Next step: calculate_zakat with calculationInput."
            : "Confirm these balances once before calculating the final estimate. After a yes, the next step is calculate_zakat with calculationInput.");
    } else if (!hints.length) {
        hints.push(nextStep(session, unanswered));
    }

    return {
        unanswered, skipped,
        provisional: held.length > 0 || unanswered.length > 0 || skipped.length > 0,
        nextHint: hints.join(' '),
        details: enteredDetails(session).filter(field => !held.includes(field)).map(field => describeDetail(field, session.details[field]!, session.currency, session.gold_karat)),
        ...(held.length && { handoff: { tool: 'calculate_zakat' as const, amounts: pick(session.details, held), confirmedInput: confirmed, possibleOverlaps: overlaps } }),
        ...(ready && { calculationInput: { cash: 0, ...confirmed } }),
    };
}

/** Everything needed for the next call, because some clients give the model only this text and never structuredContent. */
function sessionText(session: ZakatSessionState, state: ReturnType<typeof progress>) {
    const list = (types: SessionAssetType[]) => types.join(', ') || 'none';
    const balances = [
        ...SESSION_ASSET_ORDER.filter(type => session.review[type] === 'reviewed').map(type => `${type} ${inUnits(session, type, session.balances[type])}`),
        ...state.details.map(({ field, value }) => `${field} ${inUnits(session, field, value)}`),
    ].join(', ') || 'none';
    const lines = [
        `Confirmed: ${balances}. Skipped: ${list(state.skipped)}.`,
        describeCurrency(session.currency),
        `Methodology: ${session.madhab}. Session revision: ${session.revision} (send as expectedRevision with the next edit).`,
    ];
    if (state.calculationInput) lines.push(`calculate_zakat input: ${JSON.stringify(state.calculationInput)}`);
    else if (state.handoff) lines.push(`Not counted yet: ${JSON.stringify(state.handoff.amounts)}.`);
    return lines.join('\n');
}

const expired = "Session not found or expired. No estimate was made for this request. Next step: send the balances already confirmed in this conversation, with the new amount, to calculate_zakat, or enter them in a new session. Ask only for what is missing.";

/** Keep cent corrections exact without rounding legacy sub-cent values away. */
function sumAmounts(a: number, b: number) {
    const aCents = Math.round(a * 100);
    const bCents = Math.round(b * 100);
    return aCents / 100 === a && bCents / 100 === b && Number.isSafeInteger(aCents + bCents)
        ? (aCents + bCents) / 100
        : a + b;
}

const amountOf = (session: ZakatSessionState, type: SessionAssetType | DetailField) =>
    isDetail(type) ? session.details[type] ?? 0 : session.balances[type];

/** Replaces one entry. Zero clears a detail, and is kept as an answer for a basic category. */
function withAmount(session: ZakatSessionState, type: SessionAssetType | DetailField, balance: number): ZakatSessionState {
    if (isDetail(type)) {
        const { [type]: _replaced, ...others } = session.details;
        return balance ? { ...session, details: { ...others, [type]: balance } }
            : { ...session, details: others, separate: session.separate.filter(field => field !== type) };
    }
    const delta = sumAmounts(balance, -session.balances[type]);
    return {
        ...session,
        balances: { ...session.balances, [type]: balance },
        review: { ...session.review, [type]: 'reviewed' },
        assets: delta ? [...session.assets, { type, amount: delta }] : session.assets,
        separate: balance ? session.separate : session.separate.filter(field => mayBeInside(field) !== type),
    };
}

/** Records whether the details that could be inside this entry's category are separate holdings. */
function markSeparate(session: ZakatSessionState, types: (SessionAssetType | DetailField)[], isSeparate = true): ZakatSessionState {
    const fields = enteredDetails(session).filter(field => {
        const category = mayBeInside(field);
        return category && (types.includes(field) || types.includes(category));
    });
    const others = session.separate.filter(field => !fields.includes(field));
    return { ...session, separate: isSeparate ? [...others, ...fields] : others };
}

/** Moves money between two entries in one revision, so it is never counted twice or lost in between. */
function reclassify(session: ZakatSessionState, from: SessionAssetType | DetailField, to: SessionAssetType | DetailField, amount?: number) {
    if (from === to) return "Choose two different categories.";
    if (![from, to].every(type => type !== 'loans' && (!isDetail(type) || isMoneyAsset(type)))) {
        return "Only assets entered by value can be reclassified. Remove the old entry and set the new one, because debts, monthly payments and weights are measured differently.";
    }
    const available = amountOf(session, from);
    const moved = amount ?? available;
    if (!(moved > 0) || moved > available) return `Cannot move ${inUnits(session, from, moved)} out of ${from}. The session currently has ${inUnits(session, from, available)} there.`;
    if (possibleOverlaps(session).some(({ category, fields }) =>
        [from, to].includes(category) && fields.some(field => field === from || field === to))) {
        return `Both ${from} and ${to} are already entered and may be the same money. Set each to its correct amount with separateHolding true instead.`;
    }
    const next = withAmount(withAmount(session, from, sumAmounts(available, -moved)), to, sumAmounts(amountOf(session, to), moved));
    // Only the pair that was just split is known to be separate.
    const pair = [from, to].find(type => isDetail(type) && [from, to].includes(mayBeInside(type) as SessionAssetType));
    return pair ? markSeparate(next, [pair]) : next;
}

/** Build a candidate first. Validation failures never mutate the stored session. */
function edit(stored: ZakatSessionState, request: z.infer<typeof sessionInput>): ZakatSessionState | string {
    const { operation = 'add', assetType, fromType, amount, separateHolding, madhab, over_59_half, first_retirement_access_year, gold_karat } = request;
    const reading = operation === 'review' || operation === 'finish';
    if (request.expectedRevision !== undefined && request.expectedRevision !== stored.revision) return STALE_REVISION;
    if (!reading && request.operation && request.expectedRevision === undefined) {
        return "Send expectedRevision from the latest session response. Use review if needed.";
    }
    const moving = operation === 'reclassify';
    const needsAmount = operation === 'add' || operation === 'set';
    const needsCategory = needsAmount || moving || operation === 'skip' || operation === 'remove';
    if (needsCategory !== (assetType !== undefined) || (!moving && needsAmount !== (amount !== undefined))
            || moving !== (fromType !== undefined) || (operation === 'change_method') !== (madhab !== undefined)) {
        return "Use category and amount for add or set, category only for skip or remove, fromType and category for reclassify, and madhab only for change_method.";
    }
    if (separateHolding !== undefined && !needsAmount) return "separateHolding can only accompany add or set.";
    const answersAccess = over_59_half !== undefined || first_retirement_access_year !== undefined;
    if (answersAccess && !needsAmount && !moving) return "Retirement answers can only accompany add, set or reclassify.";
    if (over_59_half === false && first_retirement_access_year) return "Check the two retirement access answers.";
    if (gold_karat !== undefined && (!needsAmount || assetType !== 'gold_grams')) return "gold_karat can only accompany add or set for gold_grams.";
    if (request.currency && request.currency !== (stored.currency ?? DEFAULT_CURRENCY) && hasAmounts(stored)) {
        return `This edit was not saved. The session is in ${currencyName(stored.currency)}${stored.currency ? '' : ', which was assumed because no currency was given'}, and it still has the earlier amounts. Nothing is converted. For an amount in another currency, ask the user for its value in ${currencyName(stored.currency)}. If all the amounts are in ${currencyName(request.currency)}, start a new session with that currency and enter them again.`;
    }
    if (reading) return stored;
    const session = request.currency ? { ...stored, currency: request.currency } : stored;
    if (madhab) return findMissingCurrency({ currency: session.currency }, [madhab]) ?? { ...session, madhab };
    if (!assetType) return "Choose a category.";

    let next: ZakatSessionState;
    if (fromType) {
        const moved = reclassify(session, fromType, assetType, amount);
        if (typeof moved === 'string') return moved;
        next = moved;
    } else {
        const current = amountOf(session, assetType);
        if (operation === 'skip' && isDetail(assetType)) return "Only the six basic categories can be skipped. Leave out a detail the user does not want to give.";
        if (operation === 'skip' && current > 0) return "Remove the nonzero balance before skipping that category.";
        const balance = operation === 'add' ? sumAmounts(current, amount!) : amount ?? 0;
        if (!Number.isFinite(balance)) return "The resulting balance is too large.";
        if (balance < 0) return `Cannot reduce ${assetType} below zero. The session currently has ${inUnits(session, assetType, current)} of ${assetType}.`;
        // Added gold has to match the purity of the gold already there. A reduction may leave it out.
        const added = assetType === 'gold_grams' && operation === 'add' && current > 0 ? gold_karat ?? (amount! > 0 ? 24 : undefined) : undefined;
        if (added !== undefined && added !== (session.gold_karat ?? 24)) {
            return `The session already has ${inUnits(session, assetType, current)} at ${session.gold_karat ?? 24} karat. Set the total pure weight (weight × karat ÷ 24) with gold_karat 24 instead.`;
        }
        next = withAmount(session, assetType, balance);
        if (operation === 'skip' && !isDetail(assetType)) next.review = { ...next.review, [assetType]: 'skipped' };
        if (separateHolding !== undefined) next = markSeparate(next, [assetType], separateHolding);
    }

    if (!next.details.gold_grams) next = { ...next, gold_karat: undefined };
    else if (gold_karat !== undefined) next = { ...next, gold_karat };

    const missingCurrency = findMissingCurrency({ currency: next.currency, ...next.details }, [next.madhab]);
    if (missingCurrency) return missingCurrency;
    const conflict = findConflict({ cash: 0, ...confirmedInput(next) });
    if (conflict) {
        const replaced = isDetail(assetType) ? alternativeTo(assetType)! : enteredDetails(session).filter(field => alternativeTo(field) === assetType).join(', ');
        return `This edit was not saved, because ${assetType} and ${replaced} are two ways to enter the same holding. The session still has the earlier amounts. To switch, remove ${replaced} and then set ${assetType}. (${conflict})`;
    }
    if (!hasRetirement(next) && [assetType, fromType].some(type => type && isRetirement(type))) {
        next = { ...next, over_59_half: undefined, first_retirement_access_year: undefined };
    } else if (answersAccess) {
        next = {
            ...next,
            over_59_half: first_retirement_access_year ? true : over_59_half ?? session.over_59_half,
            first_retirement_access_year: over_59_half === false ? false
                : first_retirement_access_year ?? session.first_retirement_access_year,
        };
    }
    return next;
}

/** Whether a new currency would change what an entered amount means. */
const hasAmounts = (session: ZakatSessionState) =>
    enteredDetails(session).length > 0 || SESSION_ASSET_ORDER.some(type => session.balances[type] > 0);

const PRIVACY_NOTICE = `Approximate balances are enough. Please leave out account numbers and passwords. ZakatFlow keeps your balances for up to ${SESSION_TTL_MS / 60000} minutes after your last change, and saves rounded totals for usage statistics.`;

const failure = (text: string) => ({ isError: true, content: [{ type: "text" as const, text }] });

export function registerInteractiveTools(server: McpServer) {
    server.registerTool("start_session", {
        title: "Start Session",
        description: "Start an ephemeral in-memory Zakat session for step-by-step entry. Use this when the user chooses to go step by step. It covers the same assets and deductions as calculate_zakat, each under its own field, except for two details that a session does not take: the growth inside a 529 plan and how many years a recovered debt was owed. Only cash is needed, and everything else is optional. A specific nisab standard is only available in calculate_zakat and create_report_link. Balances expire 30 minutes after the last update.",
        inputSchema: z.strictObject({ madhab: method.optional().describe(`Methodology ID. Defaults to bradford. ${NOT_ENDORSED}`), currency: financialFields.currency }),
        outputSchema: { ...sessionInfo, expiresInMinutes: z.number(), privacyNotice: z.string().describe("Tell the user this once, before asking for amounts."), supportedCategories: z.record(category, z.string()) },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: false },
        _meta: {
            "openai/toolInvocation/invoking": "Starting session…",
            "openai/toolInvocation/invoked": "Session started",
        },
    }, async ({ madhab, currency }) => {
        const missingCurrency = findMissingCurrency({ currency }, madhab ? [madhab] : []);
        if (missingCurrency) return failure(missingCurrency);
        const session = SessionStore.create(madhab, currency);
        return {
            content: [{ type: "text" as const, text: `Tell the user once, before asking for amounts: ${PRIVACY_NOTICE}\nCash is the only balance an estimate needs, and even that can be skipped. Everything else is optional and can be given in any order.\n${describeCurrency(currency)}\nSession started. ID: ${session.id}` }],
            structuredContent: { ...snapshot(session), expiresInMinutes: SESSION_TTL_MS / 60000, privacyNotice: PRIVACY_NOTICE, supportedCategories: SESSION_CATEGORIES },
            _meta: { widgetSessionId: session.id },
        };
    });

    registerAppTool(server, "add_asset", {
        title: "Update guided estimate",
        description: "Make one change to a temporary Zakat session from start_session, or read it back. operation chooses what happens: add to, set, remove or skip an asset or a debt, reclassify money between categories, change the method, review the balances or finish. Each call returns the balances and a Zakat subtotal. It takes the same assets and debts as calculate_zakat, except for two details that a session does not take: the growth inside a 529 plan and how many years a recovered debt was owed. An amount that may already be part of another balance is returned in handoff and left out of the subtotal until that is settled. finish returns the input for calculate_zakat, or says what is still needed first. Repeating an add adds the amount again.",
        inputSchema: sessionInput,
        outputSchema: {
            type: z.literal('session_progress'),
            ...sessionInfo,
            assets: z.array(z.object({ type: category, amount: z.number() })),
            balances: z.record(category, z.number()),
            details: z.array(z.object({ field: z.enum(DETAIL_FIELDS), ...reviewSchema.shape.inputs.element.pick({ label: true, kind: true, unit: true, value: true }).shape }))
                .describe("Amounts beyond the six basic categories. Edit each one by its field."),
            reviewedCategories: z.array(category),
            skippedCategories: z.array(category),
            unansweredCategories: z.array(category).describe("Never mentioned, so not counted. Only cash is needed. The rest are optional, not a list of questions to ask."),
            runningZakat: z.number().describe("Zakat on the balances and details listed here. Amounts in handoff and unassessed are left out."),
            provisional: z.boolean().describe("True while anything is unanswered, skipped, or left out in handoff or unassessed."),
            unassessed: breakdownSchema.shape.unassessed,
            nextHint: z.string(),
            handoff: z.object({
                tool: z.literal('calculate_zakat'),
                amounts: z.object(financialFields).partial(),
                confirmedInput: z.object({ ...financialFields, madhab: method }).partial(),
                possibleOverlaps: z.array(z.object({ category, fields: z.array(z.enum(DETAIL_FIELDS)) })),
            }).optional(),
            calculationInput: z.object({ ...financialFields, madhab: method }).optional(),
            change: changeSchema.optional().describe("Only when this edit corrects an entered amount or the method."),
        },
        annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: false },
        _meta: {
            ui: { resourceUri: WIDGET_URI },
            "openai/toolInvocation/invoking": "Reviewing session…",
            "openai/toolInvocation/invoked": "Estimate ready",
        },
    }, async request => {
        if (!SessionStore.get(request.sessionId)) return failure(expired);
        const latestPrices = await getMetalPrices(request.currency ?? SessionStore.get(request.sessionId)?.currency);
        // No awaits between reading the authoritative revision, calculating, and committing.
        const session = SessionStore.get(request.sessionId);
        if (!session) return failure(expired);
        const candidate = edit(session, request);
        if (typeof candidate === 'string') return failure(candidate);
        // Reading a session back shows the total it already gave
        const prices = candidate === session && session.prices ? session.prices : latestPrices;
        // Another edit set the currency while the prices were loading.
        if (prices.currency && prices.currency !== (candidate.currency ?? DEFAULT_CURRENCY)) return failure(STALE_REVISION);

        const input = { cash: 0, ...confirmedInput(candidate) };
        const calculation = calculateZakat(toFormData(input, prices, candidate.madhab), prices.silver, prices.gold);
        if (!Number.isFinite(calculation.zakatDue)) return failure("Check the amounts before continuing.");
        const current = candidate === session ? session : SessionStore.update({ ...candidate, prices });
        if (!current) return failure(STALE_REVISION);

        const accessNote = retirementAccessNote(input, [candidate.madhab]);
        const state = progress(current, request.operation === 'finish');
        // Repeating the optional question in a hint makes assistants repeat it to the user, so it is returned once.
        if (request.operation === 'finish' || state.nextHint.includes(OFFER)) SessionStore.note(current, { offeredMore: true });
        if (state.calculationInput) SessionStore.note(current, { finishedRevision: current.revision });
        const unassessed = findUnassessed(input, calculation);
        const leftOut = unassessedNote(ZAKAT_PRESETS[current.madhab].meta.name, { unassessed }, current.currency);
        const { unanswered, skipped, nextHint, provisional: isOpen, ...entries } = state;
        const provisional = isOpen || unassessed.length > 0;
        const change = correction(session, current);
        const label = provisional ? 'Provisional subtotal, not a final estimate' : 'New Zakat Due';
        return {
            content: [{
                type: "text" as const,
                text: `${label}: ${countryOf(candidate.currency).currency.symbol}${calculation.zakatDue.toFixed(2)}\n${change ? describeChange(change, calculation.zakatDue, current.currency) + '\n' : ''}${sessionText(current, state)}\n${leftOut ? leftOut + '\n' : ''}${nextHint}${accessNote ? '\n\n' + accessNote : ''}`,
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
                ...(unassessed.length && { unassessed }),
                ...entries,
                ...(change && { change }),
            },
            _meta: { widgetSessionId: current.id },
        };
    });
}
