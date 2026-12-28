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

import { getAccounts } from "@zakatflow/core";
import { countryOf, CURRENCIES, DEFAULT_CURRENCY } from "../currency.js";
import type { FinancialInput } from "./financial_input.js";

type Field = keyof FinancialInput;
type Category =
    | 'cash' | 'gold' | 'silver' | 'stocks' | 'bonds' | 'crypto' | 'retirement' | 'education' | 'loans'
    | 'pension' | 'isa' | 'jewelry' | 'mortgage' | 'rent' | 'income' | 'expenses' | 'bills';

export const UNITS = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'INR', 'PKR', 'SAR', 'AED', 'JPY', 'MYR', 'other_currency', 'grams', 'count'] as const;
type Unit = (typeof UNITS)[number];

/** Why an amount still needs an answer, and the question that settles it. */
export const AMBIGUITIES = {
    active_or_passive: "How much is actively traded, and how much is held long term?",
    part_or_additional: "Is this part of the holding mentioned before it, or in addition to it?",
    jewelry_metal_and_use: "Is the jewelry gold, silver or something else, and is it for personal wear or an investment?",
    jewelry_use: "Is the jewelry for personal wear, or held as an investment?",
    jewelry_value: "What is the jewelry worth in dollars, and is it for personal wear?",
    bullion_or_jewelry: "Is this investment metal (coins, bars, bullion) or wearable jewelry?",
    karat_or_value: "Is this the karat of the gold or its dollar value?",
    dollars_or_weight: "Is this a dollar value or a weight? If a weight, in grams, ounces or tolas?",
    weight_and_value: "Is this weight the same metal as the dollar value given, or separate metal?",
    due_now_or_balance: "How much of this debt is due now, as opposed to the full balance?",
    owed_by_or_to_user: "Is this money the user owes, or money owed to the user that is likely to be repaid?",
    monthly_or_balance: "Is this the monthly mortgage payment or the remaining balance?",
    rent_paid_or_received: "Is this rent the user pays, or rent received and still held?",
    roth_contributions_or_earnings: "How much of the Roth IRA is contributions, and how much is earnings?",
    ira_type: "Is this a traditional or a Roth IRA?",
    may_include_accounts: "Does this retirement figure already include the other retirement accounts mentioned?",
    personal_or_business: "Is this personal cash or business cash?",
    pension_fund_type: "What type of fund does the pension hold (shares, Shariah-compliant, property, mixed or bonds)? The provider's app or statement shows it. If it is not known, send it as retirement_total.",
    isa_type: "Is this a cash ISA, or an ISA that holds shares or funds?",
    range: "Which single amount should be used from this range?",
    possible_repeat: "Is this a second holding, or the same one mentioned again?",
} as const;

export const UNRESOLVED = {
    unknown_category: "What kind of asset or debt is this?",
    unsupported_currency: "What is this worth in US dollars?",
    quantity_without_value: "What is this holding worth in dollars?",
    unreadable_amount: "What is the exact amount? The digits are not grouped like a normal number.",
    unclear_correction: "Which earlier amount does this replace?",
} as const;

export const EXCLUSIONS = {
    superseded: "replaced by a later correction",
    stated_total: "an overall total, not a separate holding",
    aggregate_of_parts: "the total of parts already listed",
    part_of_total: "already inside a larger amount listed",
    mortgage_balance: "remaining mortgage principal; only the monthly payment is used",
    long_term_debt: "a long-term balance; only the part due now is used",
    income: "income, not a holding; money still held belongs in cash",
} as const;

type Ambiguity = keyof typeof AMBIGUITIES;
type Unresolved = keyof typeof UNRESOLVED;
type Exclusion = keyof typeof EXCLUSIONS;

interface Figure { amount: number; unit: Unit }
export interface Extraction {
    /** complete: nothing left to ask. partial: something is ambiguous or unresolved. none: no amounts seen. */
    status: 'complete' | 'partial' | 'none';
    mapped: (Figure & { field: Field })[];
    ambiguous: (Figure & { reason: Ambiguity; question: string; candidateFields: Field[] })[];
    unresolved: (Figure & { reason: Unresolved; question: string; candidateFields: Field[] })[];
    excluded: (Figure & { reason: Exclusion })[];
}

// ─── Reading amounts and keywords ────────────────────────────────

const KEYWORDS: [category: Category, pattern: string][] = [
    ['mortgage', String.raw`(?:mortgage|home\s+loan)(?:\s+(?:loan|payment)s?)?`],
    ['rent', 'rent'],
    ['income', 'salary'],
    ['expenses', 'expenses'],
    ['bills', 'bills'],
    // Only when it is named as a 529: other money saved for college is ordinary savings
    ['education', String.raw`(?<!\$\s*|\bnot\s+(?:an?|in\s+an?)\s+)529(?:s|\s+(?:(?:college|education|savings)\s+)*(?:plans?|accounts?)|(?=\s+(?:with|worth|has|balance)(?!\w))|(?<=\b(?:a|my|our|the)\s+529)(?!\s*(?:dollars?|usd|shares?)))`],
    ['pension', String.raw`(?:(?:state|workplace|personal|private|company|final\s+salary|defined\s+benefit)\s+)*pensions?(?:\s+(?:pots?|funds?))?|sipps?`],
    ['retirement', String.raw`(?:401|403|457)\s*\(?[kb]\)?|(?:roth\s+|traditional\s+)?ira|retirement(?:\s+savings)?`],
    ['loans', String.raw`(?:student\s+)?loans?|debts?|credit\s+cards?`],
    ['bonds', String.raw`(?:(?:savings?|treasury|corporate|government|municipal)\s+)?bonds?(?:\s+(?:index\s+)?(?:funds?|etfs?))?|treasur(?:y\s+(?:bills?|notes?)|ies)|t-bills?`],
    ['cash', String.raw`cash\s+isas?|current\s+accounts?|cash|checking|savings?|bank`],
    // A mining company is a business that holds little metal
    ['stocks', String.raw`(?:gold|silver)\s+(?:mining|miners?)(?:\s+(?:compan(?:y|ies)|stocks?|shares?|etfs?|funds?))*`],
    ['gold', String.raw`gold(?:\s+(?:jewell?e?ry|etfs?|funds?))?`],
    ['silver', String.raw`silver(?:\s+(?:jewell?e?ry|etfs?|funds?))?`],
    ['jewelry', String.raw`jewell?e?ry`],
    ['stocks', String.raw`(?:stocks?(?:\s+shares)?|shares?)\s+isas?|stocks?|investments?|shares?|etfs?|index\s+funds?`],
    ['isa', String.raw`(?:lifetime\s+)?isas?|lisas?`],
    ['crypto', String.raw`crypto(?:currency)?|bitcoins?|btc|eth(?:ereum)?`],
];
const KEYWORD_PATTERN = new RegExp(KEYWORDS.map(([, p]) => String.raw`(?<!\w)(${p})(?!\w)`).join('|'), 'g');
/** The categories reported in the original `assets` result. */
const ASSET_CATEGORIES: ReadonlySet<Category> = new Set(['cash', 'gold', 'silver', 'stocks', 'crypto', 'retirement', 'loans']);

const SCALES: Record<string, number> = {
    k: 1e3, thousand: 1e3, grand: 1e3,
    m: 1e6, mm: 1e6, mil: 1e6, million: 1e6,
    b: 1e9, bn: 1e9, billion: 1e9,
    lakh: 1e5, lakhs: 1e5, crore: 1e7, crores: 1e7,
};
const AMOUNT_PATTERN = new RegExp(
    String.raw`(?<![\w.,])(\$\s*)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s*(${Object.keys(SCALES).join('|')})(?!\w))?(?![\d,]*\d)`, 'g');

// A bare number before one of these counts or weighs something; it is not a dollar figure.
const COUNT_AFTER = /^\s*shares?(?!\w)/;
const COIN_AFTER = /^\s*(?:btc|bitcoins?|eth(?:ereum)?)(?!\w)/;
const WEIGHT_AFTER = /^\s*(g|gm|grams?|kg|kilos?|kilograms?|oz|ounces?|tolas?)(?!\w)/;
const NUMBER_AFTER = /^\s*(?:%|½|(?:percent|karats?|carats?|years?|yrs?|y\/?o|months?)(?!\w)|-years?(?!\w))/;
const AGE_BEFORE = /\b(?:i['’]?m|i am|aged?|turn(?:ed|ing)|under|over)\s*$/;
const YEAR_BEFORE = /\b(?:in|since|by|until|year|born|from|for)\s*$/;
const ID_BEFORE = /(?:#|\bending(?:\s+in)?|\brouting|\b(?:account|acct|card|id|ssn|zip)\s*(?:number|no\.?|num|code)|\bnumber)\s*(?:is\b|:)?\s*$/;
// Card, phone, Social Security and account numbers, and dates
const IDENTIFIERS = /(?<![\w$.,])(?:\d+(?:[-/]\d+){2,}|\d{4}(?: \d{4}){2,}|\d{9,})(?![\w,])/g;

const GRAMS: [RegExp, number][] = [[/^k/, 1000], [/^o/, 31.1034768], [/^t/, 11.6638038], [/^g/, 1]];
const WRITTEN: [Unit, before: string, after: string][] = [
    ['CAD', String.raw`(?:c|ca|cad)\s*\$|cad`, 'cad|canadian'],
    ['AUD', String.raw`(?:a|au|aud)\s*\$|aud`, 'aud|australian'],
    ['NZD', String.raw`(?:nz|nzd)\s*\$|nzd`, 'nzd'],
    ['SGD', String.raw`(?:s|sg|sgd)\s*\$|sgd`, 'sgd'],
    ['HKD', String.raw`(?:hk|hkd)\s*\$|hkd`, 'hkd'],
    ['EUR', '€|eur', '€|eur|euros?'],
    ['GBP', '£|gbp', String.raw`£|gbp|quid|pounds?(?!\s+(?:weight\s+)?of\s+(?:\w+\s+){0,2}(?:gold|silver|jewel))`],
    ['INR', '₹|inr', '₹|inr|indian rupees?'],
    ['PKR', 'pkr', 'pkr|pakistani rupees?'],
    ['SAR', 'sar', 'sar|riyals?'],
    ['AED', 'aed', 'aed|dirhams?'],
    ['JPY', '¥|jpy', '¥|jpy|yen'],
    ['MYR', 'myr|rm', 'myr|ringgits?'],
    ['other_currency', String.raw`₨|rs\.?|﷼|₺|৳`, 'rupees?|rs|dinars?|taka|lira|francs?|rupiah|naira|﷼|₺|৳'],
];
const CURRENCY_BEFORE = WRITTEN.map(([unit, p]) => [unit, new RegExp(String.raw`(?<!\w)(?:${p})\s*$`)] as const);
const CURRENCY_AFTER = WRITTEN.map(([unit, , p]) => [unit, new RegExp(String.raw`^\s*(?:${p})(?!\w)`)] as const);
const DOLLARS_BEFORE = /(?<!\w)(?:usd?\s*\$|usd)\s*$/;
const DOLLARS_AFTER = /^\s*(?:usd|dollars?|bucks)(?!\w)/;

const CORRECTION = String.raw`(?:actually|no wait|wait|sorry|correction|i meant?|make that|scratch that|oops)\b`;
const CLAUSE_BREAK = new RegExp(String.raw`[;\n+]|,(?!\d{3})|\.(?=\s|$)|\s(?:and|plus|with)\s|\s(?=${CORRECTION})`);
const STARTS_CORRECTION = new RegExp(String.raw`^\W*(?:(?:and|but|no)\W+)?${CORRECTION}`);
const NEGATED = /\b(?:not|instead of|rather than)\s*$/;

interface Amount {
    value: number; unit: Unit;
    /** Money in the currency that the text is read in. Other money can't be used. */
    home: boolean;
    /** The currency written next to it, if any */
    stated?: Unit;
    /** Written as money: a currency, or shorthand such as 5k */
    marked: boolean;
    grouped: boolean;
    negated: boolean;
    karat: boolean;
    malformed?: boolean;
    /** Opens a bracket after another amount, as in "$60k in stocks ($20k actively traded)" */
    bracketed: boolean;
    rangeLow?: number;
    start: number; end: number;
}
interface Keyword { category: Category; word: string; start: number; end: number }

const cents = (n: number) => Math.round(n * 100) / 100;

function findKeywords(clause: string): Keyword[] {
    return [...clause.matchAll(KEYWORD_PATTERN)].map((m) => ({
        category: KEYWORDS[m.slice(1).findIndex((group) => group !== undefined)][0],
        word: m[0].replace(/\s+/g, ' '),
        start: m.index,
        end: m.index + m[0].length,
    }));
}

function findAmounts(clause: string, keywords: Keyword[], home: Unit): Amount[] {
    const amounts: (Amount & { raw: number; scale: number })[] = [];
    let nextKeyword = 0;

    for (const m of clause.matchAll(AMOUNT_PATTERN)) {
        const [match, dollar, whole, fraction = '', suffix] = m;
        const start = m.index;
        const end = start + match.length;
        // "401k" is an account, not $401,000
        while (keywords[nextKeyword]?.end <= start) nextKeyword++;
        if (keywords[nextKeyword]?.start < end) continue;

        const before = clause.slice(Math.max(0, start - 24), start);
        const after = clause.slice(end, end + 24);
        const raw = parseFloat(whole.replace(/,/g, '') + fraction);
        const scale = suffix ? SCALES[suffix] : 1;
        const foreign = CURRENCY_AFTER.find(([, p]) => p.test(after)) ?? CURRENCY_BEFORE.find(([, p]) => p.test(before));
        const dollars = !!dollar || DOLLARS_BEFORE.test(before) || DOLLARS_AFTER.test(after);
        const grouped = whole.includes(',');

        let value = raw * scale;
        const stated: Unit | undefined = foreign?.[0] ?? (dollars ? 'USD' : /^(?:lakh|crore)/.test(suffix ?? '') ? 'other_currency' : undefined);
        let unit: Unit = stated ?? home;
        let marked = !!stated || !!suffix;
        if (!stated) {
            const weight = WEIGHT_AFTER.exec(after);
            if (weight) {
                value *= GRAMS.find(([p]) => p.test(weight[1]))![1];
                unit = 'grams';
            } else if (COUNT_AFTER.test(after) || (!suffix && COIN_AFTER.test(after))) {
                unit = 'count';
            } else if (NUMBER_AFTER.test(after)
                || (!marked && !grouped && ((raw < 130 && AGE_BEFORE.test(before))
                    || (/^(?:19|20)\d\d$/.test(whole) && YEAR_BEFORE.test(before))
                    || ID_BEFORE.test(before)))) {
                continue;
            }
            if (unit !== home) marked = false;
        }

        const amount = {
            value: cents(value), unit, home: unit === home, stated, marked, grouped, raw, scale, start, end,
            negated: NEGATED.test(before),
            bracketed: amounts.length > 0 && /\(\s*$/.test(before),
            karat: !stated && suffix === 'k' && [8, 9, 10, 14, 18, 21, 22, 24].includes(raw)
                && /^\s*(?:(?:white|yellow|rose)\s+)?gold(?!\w)/.test(after),
        };
        const prev = amounts.at(-1);
        if (prev && /^\s*(?:dollars?|usd|pounds?|gbp)?\s*(?:-|–|—|to)\s*£?\s*$/.test(clause.slice(prev.end, start)) && prev.raw * (prev.scale === 1 ? scale : prev.scale) < value) {
            // "$10-15k" is one figure given as a range
            amounts[amounts.length - 1] = {
                ...amount, start: prev.start, marked: marked || prev.marked,
                rangeLow: cents(prev.scale === 1 && prev.raw < raw ? prev.raw * scale : prev.value),
            };
        } else {
            amounts.push(amount);
        }
    }
    // "$1,5000" is money, but guessing which digit is wrong would be worse than asking
    for (const m of clause.matchAll(/[$£]\s*(\d[\d,]*)/g)) {
        const end = m.index + m[0].length;
        if (/,$/.test(m[1]) || !/\d{4},|,\d{1,2}(?:,|$)|,\d{4}/.test(m[1]) || amounts.some((a) => a.start < end && m.index < a.end)) continue;
        const raw = Number(m[1].replace(/,/g, ''));
        amounts.push({
            value: raw, raw, scale: 1, unit: m[0][0] === '£' ? 'GBP' : 'USD', home: (m[0][0] === '£' ? 'GBP' : 'USD') === home, marked: true, grouped: true, negated: false, karat: false, bracketed: false,
            malformed: true, start: m.index, end,
        });
        amounts.sort((a, b) => a.start - b.start);
    }
    // "50 grams of 22k gold": purity, when something else in the clause gives the size
    return amounts.length > 1 ? amounts.filter((a) => !a.karat) : amounts;
}

const isMetal = (c?: Category) => c === 'gold' || c === 'silver';

/** Keeps one keyword for each holding: "credit card debt" and "jewelry (gold)" each name one thing. */
function distinctKeywords(amounts: Amount[], keywords: Keyword[]): Keyword[] {
    const distinct: Keyword[] = [];
    keywords.forEach((k, i) => {
        const prev = keywords[i - 1];
        const adjacent = prev && !amounts.some((a) => a.start >= prev.end && a.end <= k.start);
        const last = distinct.at(-1);
        if (adjacent && last) {
            if (prev.category === k.category || (isMetal(prev.category) && k.category === 'jewelry')) return;
            // "A pension in share funds"
            if (last.category === 'pension' && (k.category === 'stocks' || k.category === 'bonds')) return;
            if (prev.category === 'jewelry' && isMetal(k.category)) {
                distinct[distinct.length - 1] = k;
                return;
            }
        }
        distinct.push(k);
    });
    return distinct;
}

function pairAmounts(amounts: Amount[], distinct: Keyword[]): [Amount, Keyword | null][] {
    // In "$100k ($60k cash, ...)" the bracket names what is inside it, not the total before it
    const [first, second, ...rest] = amounts;
    if (second?.bracketed && distinct[0].start > second.start) return [[first, null], ...pairAmounts([second, ...rest], distinct)];
    if (amounts.length === distinct.length) return amounts.map((a, i) => [a, distinct[i]]);

    const distance = (a: Amount, k: Keyword) => (k.start >= a.end ? k.start - a.end : a.start - k.end);
    const nearest = (a: Amount) => distinct.reduce((best, k) => (distance(a, k) < distance(a, best) ? k : best));
    if (!amounts.some((a) => a.marked)) return amounts.map((a) => [a, nearest(a)]);

    const valued = new Set(amounts.filter((a) => a.marked).map(nearest));
    return amounts.flatMap((a): [Amount, Keyword | null][] => {
        if (a.marked) return [[a, nearest(a)]];
        // "100 shares worth $15k" is one holding. A quantity with no value is still a holding.
        if (!a.home) return valued.has(nearest(a)) ? [] : [[a, nearest(a)]];
        return a.grouped ? [[a, null]] : [];
    });
}

// ─── Reading what is said about each amount ──────────────────────

const NOT_ACTIVE = /\b(?:not|never|non|isn['’]?t|aren['’]?t|don['’]?t)[\s-]+(?:\w+\s+)?(?:active(?:ly)?|day)[\s-]*(?:trad\w*)?|\binactive\b/g;
const ACTIVE = /\b(?:active(?:ly)?|(?:day|swing)[\s-]?trad\w*|trading|short[\s-]term|speculat\w*)\b/;
const PASSIVE = /\b(?:passive(?:ly)?|long[\s-]?term|buy[\s-]and[\s-]hold|index\s+funds?|etfs?)\b/;
const SPLIT = new RegExp(String.raw`(?:(\d{1,3}(?:\.\d+)?)\s*(?:%|percent)|\b(half|third|quarter))\s+(?:[a-z']+\s+){0,3}?(?:(${ACTIVE.source})|(${PASSIVE.source}))`);
const PARTIAL = /\b(?:half|third|quarter|some|part(?:ly|ially)?|most(?:ly)?|majority)\b|%|percent/;
const MONTHLY = /\b(?:monthly|(?:per|a|each|every)\s+month)\b|\/\s*mo(?:nth)?\b/;
const DUE_NOW = /\b(?:due\s+(?:now|today|immediately|this\s+(?:week|month))|(?:currently|past)\s+due|overdue)\b/;
const OWED_TO_USER = /\bow(?:es|ed)\s+(?:to\s+)?me\b|\bi\s+(?:lent|loaned)\b|\bloans?\s+to\s+(?:my|a)\b/;
const OF_PREVIOUS = /\b(?:of\s+(?:which|it|that|them|those|this)|including)\b/;
const TOTAL = /\b(?:total|altogether|in\s+all|net\s+worth)\b/;

interface Item {
    amount: Amount;
    category: Category | null;
    word: string;
    /** The words around this amount. Never returned to the caller. */
    context: string;
    outcome?: Outcome;
    /** The larger amount this one is part of, and what it left over */
    parent?: { item: Item; rest: number };
    /** False when counting this in `assets` would count money twice */
    counted: boolean;
}
type Outcome =
    | { kind: 'mapped'; parts: [Field, number][] }
    | { kind: 'ambiguous'; reason: Ambiguity; fields: Field[] }
    | { kind: 'unresolved'; reason: Unresolved; fields: Field[] }
    | { kind: 'excluded'; reason: Exclusion };

const ask = (reason: Ambiguity, ...fields: Field[]): Outcome => ({ kind: 'ambiguous', reason, fields });
const exclude = (reason: Exclusion): Outcome => ({ kind: 'excluded', reason });

function outcomeFields(outcome: Outcome): Field[] {
    if (outcome.kind === 'excluded') return [];
    return outcome.kind === 'mapped' ? outcome.parts.map(([field]) => field) : outcome.fields;
}

function tradingStyle(context: string): 'active' | 'passive' | 'both' | null {
    const passive = context.search(NOT_ACTIVE) >= 0;
    const rest = context.replace(NOT_ACTIVE, ' ');
    const isPassive = passive || PASSIVE.test(rest);
    return ACTIVE.test(rest) ? (isPassive ? 'both' : 'active') : isPassive ? 'passive' : null;
}

function classifyStocks(value: number, context: string): Outcome {
    const mapped = (...parts: [Field, number][]): Outcome => ({ kind: 'mapped', parts: parts.filter(([, n]) => n > 0) });
    const split = SPLIT.exec(context.replace(NOT_ACTIVE, ' passive '));
    if (split) {
        const share = split[1] ? Number(split[1]) / 100 : { half: 1 / 2, third: 1 / 3, quarter: 1 / 4 }[split[2]]!;
        if (share <= 1) {
            const named = cents(value * share);
            const active = split[3] ? named : cents(value - named);
            return mapped(['stocks', cents(value - active)], ['active_trading', active]);
        }
    }
    const style = tradingStyle(context);
    if (style && style !== 'both' && !PARTIAL.test(context)) {
        return mapped([style === 'active' ? 'active_trading' : 'stocks', value]);
    }
    return ask('active_or_passive', 'stocks', 'active_trading');
}

/** The words that say what a pension is invested in */
const PENSION_FUNDS: [Field, RegExp][] = [
    ['pension_equity', /\b(?:shares?|equit(?:y|ies)|stocks?)\b/],
    ['pension_shariah', /\b(?:shari['’]?ah?|islamic|halal)\b/],
    ['pension_property', /\bproperty\b/],
    ['pension_mixed', /\b(?:mixed|balanced|multi[\s-]asset)\b/],
    ['pension_fixed_income', /\b(?:bonds?|gilts?|fixed[\s-]income)\b/],
];

function classify({ amount, category, word, context }: Item, home: Unit): Outcome {
    const { value } = amount;
    const to = (field: Field): Outcome => ({ kind: 'mapped', parts: [[field, value]] });

    switch (category) {
        case null:
            return TOTAL.test(context) ? exclude('stated_total') : { kind: 'unresolved', reason: 'unknown_category', fields: [] };
        case 'cash':
            if (!/\bbusiness\b/.test(context)) return to('cash');
            return /\bbusiness\s+(?:cash|checking|savings?|bank)\b/.test(context)
                ? to('business_cash') : ask('personal_or_business', 'cash', 'business_cash');
        case 'gold':
        case 'silver': {
            const jewelry: Field = `${category}_jewelry`;
            const bullion: Field = amount.unit === 'grams' ? `${category}_grams` : `${category}_value`;
            if (value === 0) return to(bullion);
            if (amount.home && !amount.marked && !amount.grouped && value < 1000) {
                return ask('dollars_or_weight', `${category}_grams`, `${category}_value`);
            }
            if (amount.karat) return ask('karat_or_value', bullion, jewelry);
            if (/\b(?:jewell?e?ry|rings?|necklaces?|bracelets?|bangles?|earrings?)\b/.test(context)) {
                if (amount.unit === 'grams') return ask('jewelry_value', jewelry);
                return /\b(?:wear(?:able|ing)?|worn|personal)\b/.test(context) ? to(jewelry) : ask('jewelry_use', jewelry, bullion);
            }
            return /\b(?:coins?|bars?|bullion|investment|etfs?|funds?)\b/.test(context) ? to(bullion) : ask('bullion_or_jewelry', bullion, jewelry);
        }
        case 'jewelry':
            return ask('jewelry_metal_and_use', 'gold_jewelry', 'silver_jewelry', 'gold_value', 'silver_value');
        case 'stocks':
            return value === 0 ? to('stocks') : classifyStocks(value, context);
        case 'bonds':
            return to('bonds');
        case 'crypto':
            return to(/\bstak(?:ed|ing)\b/.test(context) ? 'staked_assets' : 'crypto');
        case 'retirement':
            if (word.startsWith('roth')) return ask('roth_contributions_or_earnings', 'roth_ira_contributions', 'roth_ira_earnings');
            if (word === 'ira') return ask('ira_type', 'traditional_ira', 'roth_ira_contributions', 'roth_ira_earnings');
            return to(word.startsWith('retirement') ? 'retirement_total' : word.startsWith('traditional') ? 'traditional_ira' : 'four_oh_one_k');
        case 'pension': {
            // Paid as income, and counted only once it is paid
            if (/\b(?:state|final\s+salary|defined\s+benefit)\b/.test(word)) return exclude('income');
            if (!getAccounts(countryOf(home), 'fund_pension').length) return { kind: 'unresolved', reason: 'unknown_category', fields: [] };
            if (value === 0) return to('retirement_total');
            const funds = PENSION_FUNDS.filter(([, name]) => name.test(context));
            return funds.length === 1 ? to(funds[0][0]) : ask('pension_fund_type', ...PENSION_FUNDS.map(([field]) => field), 'retirement_total');
        }
        case 'isa':
            return ask('isa_type', 'cash', 'stocks', 'active_trading');
        case 'education':
            return to('plan_529_balance');
        case 'loans': {
            const field = /\bstudent\b/.test(context) ? 'student_loans' : 'loans';
            if (OWED_TO_USER.test(context)) return ask('owed_by_or_to_user', 'good_debt_owed', field);
            if (value === 0 || DUE_NOW.test(context) || /\bcredit\s+card/.test(context)) return to(field);
            // The field takes one month's payment
            if (field === 'student_loans' && /\b(?:(?:a|per|each|every)\s+month|monthly)\b/.test(context) && !/\bbalance\b/.test(context)) return to(field);
            return /\b(?:remaining|principal|long[\s-]term)\b/.test(context) ? exclude('long_term_debt') : ask('due_now_or_balance', field);
        }
        case 'bills':
            return to('unpaid_bills');
        case 'mortgage':
            // No monthly payment is this large, whatever the wording around it
            if (value >= 50_000) return exclude('mortgage_balance');
            if (MONTHLY.test(context)) return to('monthly_mortgage');
            return /\b(?:remaining|left|balance|principal|outstanding)\b/.test(context)
                ? exclude('mortgage_balance') : ask('monthly_or_balance', 'monthly_mortgage');
        case 'rent':
            return /\b(?:pay|paying|my|monthly)\b/.test(context) && !/\b(?:receive|collect|income|from)\b/.test(context)
                ? to('living_expenses') : ask('rent_paid_or_received', 'living_expenses', 'rental_income');
        case 'expenses':
            return to('living_expenses');
        case 'income':
            return exclude('income');
    }
}

/** The kind of holding implied by wording alone, such as "$3k due now" or "$20k actively traded". */
function impliedKeyword(context: string, previous: Item | undefined, mentionsStocks: boolean): Pick<Keyword, 'category' | 'word'> | null {
    if (OWED_TO_USER.test(context)) return { category: 'loans', word: 'owed' };
    if (previous && /\bpay(?:ments?|ing)?\b/.test(context) && (previous.category === 'mortgage' || previous.category === 'loans')) {
        return { category: previous.category, word: 'payment' };
    }
    if (DUE_NOW.test(context)) return { category: 'loans', word: 'debt' };
    const style = tradingStyle(context);
    return style && (style === 'active' || mentionsStocks) ? { category: 'stocks', word: 'stocks' } : null;
}

const GENERIC_WORD = /^(?:cash|bank|retirement.*|stocks?|investments?|crypto.*|debts?|gold|silver)$/;
/** "actually $5k in savings" adds to a checking balance, but replaces a cash or savings figure. */
const canReplace = (a: Item, k: Keyword) =>
    a.category === k.category && (a.word === k.word || GENERIC_WORD.test(a.word) || GENERIC_WORD.test(k.word));

function lastCounted(items: Item[]): Item | undefined {
    for (let i = items.length - 1; i >= 0; i--) {
        if (items[i].outcome?.kind !== 'excluded') return items[i];
    }
    return undefined;
}

function readItems(blob: string, home: Unit): Item[] {
    const text = blob.toLowerCase()
        .replace(/\bstocks?\s*(?:and|&|\+|\/)\s*shares\b|\bs&s(?=\s+isa)/g, 'stocks shares')
        .replace(IDENTIFIERS, (id) => 'x'.repeat(id.length))
        .replace(/\bbetween\s+([^\s,;]+(?:\s(?:thousand|million|k|m))?)\s+and\s+(?=[$£\d])/g, '$1 to ');
    const mentionsStocks = findKeywords(text).some((k) => k.category === 'stocks');
    const items: Item[] = [];
    let waiting: { text: string; keywords: Keyword[] }[] = []; // clauses since the last amount
    let correcting = false;

    /** "$40k in stocks, half actively traded": the later clause describes the amount before it. */
    const describePrevious = () => {
        const previous = items.at(-1);
        for (const clause of waiting) {
            if (!previous || clause.keywords.some((k) => k.category !== previous.category)) break;
            previous.context += ` ${clause.text}`;
        }
        waiting = [];
    };

    for (const clause of text.split(CLAUSE_BREAK)) {
        const keywords = findKeywords(clause);
        const found = findAmounts(clause, keywords, home);
        correcting ||= STARTS_CORRECTION.test(clause);
        if (found.length === 0) {
            if (clause.trim()) waiting.push({ text: clause, keywords });
            continue;
        }

        // An amount alone on its line belongs to the heading before it
        const alone = keywords.length === 0 && !/[a-z]/.test(clause.replace(AMOUNT_PATTERN, ''));
        const heading = alone ? waiting.pop() : undefined;
        describePrevious();

        const amounts = found.filter((a) => !a.negated);
        for (const amount of found) {
            if (amount.negated && amount.marked) {
                items.push({ amount, category: null, word: '', context: '', counted: false, outcome: exclude('superseded') });
            }
        }

        const distinct = heading
            ? heading.keywords.slice(-1).map((k) => ({ ...k, start: 0, end: 0 }))
            : distinctKeywords(amounts, keywords);
        const pairs: [Amount, Keyword | null][] = distinct.length
            ? pairAmounts(amounts, distinct)
            : amounts.filter((a) => (a.marked || a.grouped || heading) && a.unit !== 'count' && a.unit !== 'grams').map((a) => [a, null]);

        // Each amount is described by the words between its neighbours
        const tokens = [...amounts, ...distinct].sort((a, b) => a.start - b.start);
        const position = new Map(tokens.map((t, i) => [t, i]));
        for (const [amount, keyword] of pairs) {
            const at = position.get(amount)!;
            const keywordAt = keyword && !heading ? position.get(keyword)! : at;
            const near = Math.abs(keywordAt - at) <= 1;
            const from = tokens[(near ? Math.min(at, keywordAt) : at) - 1]?.end ?? 0;
            const until = tokens[(near ? Math.max(at, keywordAt) : at) + 1]?.start ?? clause.length;
            let context = `${heading?.text ?? ''} ${near ? '' : keyword!.word} ${clause.slice(from, until)}`;

            const previous = lastCounted(items);
            const named = keyword ?? (amount.unit === 'grams' ? null : impliedKeyword(context, previous, mentionsStocks));
            let category = named?.category ?? null;
            let word = named?.word ?? '';
            // Wording alone was never enough for the original `assets` result
            let counted = !!keyword && ASSET_CATEGORIES.has(keyword.category);
            let outcome: Outcome | undefined;
            let replaced = false;

            if (amount.malformed) {
                outcome = { kind: 'unresolved', reason: 'unreadable_amount', fields: [] };
                counted = false;
            } else if (correcting && previous && amount.unit !== 'count') {
                const targets = keyword
                    ? items.filter((item) => item.outcome?.kind !== 'excluded' && canReplace(item, keyword))
                    : [previous];
                if (targets.length === 1) {
                    const [target] = targets;
                    if (!keyword) ({ category, word, counted } = target);
                    if (!tradingStyle(context)) context = `${target.context} ${context}`;
                    target.outcome = exclude('superseded');
                    target.counted = false;
                    replaced = true;
                } else if (targets.length > 1) {
                    outcome = { kind: 'unresolved', reason: 'unclear_correction', fields: [] };
                    counted = false;
                }
                correcting = false;
            }
            const item: Item = { amount, category, word, context, counted, outcome };
            if (previous && !outcome && !replaced) relateToPrevious(previous, item, !!keyword, home);
            items.push(item);
        }
        correcting = false;
    }
    describePrevious();
    return items;
}

/** Settles "$40k in stocks, of which $20k is actively traded" so that no dollar is counted twice. */
function relateToPrevious(previous: Item, item: Item, named: boolean, home: Unit) {
    const { amount, category, context } = item;
    if (!amount.home || !previous.amount.home) return;
    const settle = (outcome: Outcome) => {
        item.outcome = outcome;
        item.counted = false;
    };
    const partOf = amount.bracketed || OF_PREVIOUS.test(context);
    const style = tradingStyle(context);
    const total = previous.amount.value;

    if (category === 'stocks' && previous.category === 'stocks' && (style === 'active' || style === 'passive')) {
        const [field, other]: Field[] = style === 'active' ? ['active_trading', 'stocks'] : ['stocks', 'active_trading'];
        if (previous.parent && !named) {
            // "(... $15k active, $25k long term)": the second part is what the first one left over
            const { item: whole, rest } = previous.parent;
            if (rest !== amount.value || tradingStyle(previous.context) === style) return settle(ask('part_or_additional', field));
            whole.outcome = exclude('aggregate_of_parts');
            return settle({ kind: 'mapped', parts: [[field, amount.value]] });
        }
        if (partOf && !previous.outcome && amount.value <= total) {
            const rest = cents(total - amount.value);
            previous.outcome = rest ? { kind: 'mapped', parts: [[other, rest]] } : exclude('aggregate_of_parts');
            item.parent = { item: previous, rest };
            return settle({ kind: 'mapped', parts: [[field, amount.value]] });
        }
        if (!named && !previous.outcome && !tradingStyle(previous.context)) return settle(ask('part_or_additional', field));
    }
    if (!partOf || !previous.category) return;
    if (category && category === previous.category && amount.value <= total) return settle(exclude('part_of_total'));
    settle(ask('part_or_additional', ...outcomeFields(classify(item, home))));
}

/** Looks across the whole text for money that was mentioned twice. */
function findOverlaps(items: Item[], home: Unit) {
    const byCategory = new Map<Category, Item[]>();
    const seen = new Set<string>();
    for (const item of items) {
        if (!item.category || item.outcome) continue;
        const key = `${item.category}|${item.word}|${item.amount.unit}|${item.amount.value}|${tradingStyle(item.context)}`;
        if (item.amount.value > 0 && item.amount.unit !== 'count' && seen.has(key)) {
            item.outcome = ask('possible_repeat', ...outcomeFields(classify(item, home)));
            item.counted = false;
            continue;
        }
        seen.add(key);
        const group = byCategory.get(item.category);
        if (group) group.push(item);
        else byCategory.set(item.category, [item]);
    }

    // "$100k: $60k cash and $40k in index funds"
    const everything = items.filter((i) => i.amount.home && i.amount.rangeLow === undefined && i.outcome?.kind !== 'excluded');
    if (everything.length >= 3) {
        const sum = everything.reduce((total, i) => total + i.amount.value, 0);
        const whole = [everything[0], everything[everything.length - 1]]
            .find((i) => !i.category && !i.outcome && cents(sum - i.amount.value) === i.amount.value);
        if (whole) whole.outcome = exclude('stated_total');
    }

    for (const group of byCategory.values()) {
        // "$20k cash: $15k checking and $5k savings"
        const money = group.filter((i) => i.amount.home && i.amount.rangeLow === undefined);
        if (money.length < 3) continue;
        const sum = money.reduce((total, i) => total + i.amount.value, 0);
        const whole = [money[0], money[money.length - 1]].find((i) => i.amount.value > 0 && cents(sum - i.amount.value) === i.amount.value);
        if (whole) {
            whole.outcome = exclude('aggregate_of_parts');
            // The parts add up to the whole, so either gives the same total. The whole always named its category.
            for (const item of money) item.counted = item === whole;
        }
    }

    const retirement = (byCategory.get('retirement') ?? []).filter((i) => !i.outcome);
    if (retirement.some((i) => !i.word.startsWith('retirement'))) {
        for (const item of retirement) {
            if (item.word.startsWith('retirement')) item.outcome = ask('may_include_accounts', 'retirement_total');
        }
    }
    for (const metal of ['gold', 'silver'] as const) {
        const group = byCategory.get(metal) ?? [];
        if (!group.some((i) => i.amount.home)) continue;
        for (const item of group) {
            if (item.amount.unit === 'grams') item.outcome = ask('weight_and_value', `${metal}_grams`, `${metal}_value`);
        }
    }
}

/** The questions are written for dollars. */
const inCurrency = (question: string, home: Unit) => {
    if (home === DEFAULT_CURRENCY) return question;
    const { name } = countryOf(home).currency;
    return question.replace(/US dollars|dollars/g, name).replace(/dollar value/g, `value in ${name}`);
};

/**
 * Accounts for every amount in the text exactly once. `assets` keeps the original result: totals by broad
 * category, where checking and savings are added up. `extraction` says where each amount belongs, or why
 * it cannot be used yet. Neither contains any of the original wording.
 * Without `currency`, the text is read in the only currency it names, or in dollars. Money in any other
 * currency is never counted, because nothing here converts it.
 */
export function extractAmounts(blob: string, currency?: string): { assets: Record<string, number>; currency: string; extraction: Extraction } {
    let home = (currency ?? DEFAULT_CURRENCY) as Unit;
    let items = readItems(blob, home);
    if (!currency) {
        const stated = [...new Set(items.flatMap(({ amount }) => amount.stated ?? []))];
        if (stated.length === 1 && stated[0] !== home && CURRENCIES.includes(stated[0])) {
            [home] = stated;
            items = readItems(blob, home);
        }
    }
    findOverlaps(items, home);

    const assets: Record<string, number> = {};
    const extraction: Extraction = { status: 'none', mapped: [], ambiguous: [], unresolved: [], excluded: [] };

    for (const item of items) {
        const { amount: { value, unit, home: isHome, rangeLow }, category } = item;
        let outcome = item.outcome ?? classify(item, home);
        const fields = outcomeFields(outcome);

        if (outcome.kind !== 'excluded') {
            if (unit === 'count') {
                outcome = { kind: 'unresolved', reason: 'quantity_without_value', fields };
            } else if (unit === 'grams' && !(category === 'gold' || category === 'silver' || category === 'jewelry')) {
                continue;
            } else if (!isHome && unit !== 'grams') {
                outcome = { kind: 'unresolved', reason: 'unsupported_currency', fields };
            } else if (rangeLow !== undefined) {
                outcome = { kind: 'ambiguous', reason: 'range', fields };
            }
        }

        if (item.counted && category && isHome && rangeLow === undefined) {
            assets[category] = cents((assets[category] ?? 0) + value);
        }

        if (outcome.kind === 'mapped') {
            extraction.mapped.push(...outcome.parts.map(([field, amount]) => ({ amount, unit, field })));
            continue;
        }
        for (const amount of rangeLow === undefined ? [value] : [rangeLow, value]) {
            if (outcome.kind === 'excluded') extraction.excluded.push({ amount, unit, reason: outcome.reason });
            else if (outcome.kind === 'ambiguous') extraction.ambiguous.push({ amount, unit, reason: outcome.reason, question: inCurrency(AMBIGUITIES[outcome.reason], home), candidateFields: fields });
            else extraction.unresolved.push({ amount, unit, reason: outcome.reason, question: inCurrency(UNRESOLVED[outcome.reason], home), candidateFields: fields });
        }
    }

    if (extraction.ambiguous.length || extraction.unresolved.length) extraction.status = 'partial';
    else if (extraction.mapped.length || extraction.excluded.length) extraction.status = 'complete';
    return { assets, currency: home, extraction };
}
