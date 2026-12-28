// AGPL-3.0-or-later
// Turns the assistant's wording into topic labels, so a run record holds no conversation text.
// Keyword matching is approximate. Read the failures of a run before quoting its rates.
import type { Topic } from './types.js';

const SUBJECT: Partial<Record<Topic, RegExp>> = {
    trading_split: /activ\w+ (?:trad|manag|held)|day[- ]?trad|actively|long[- ]term(?! (?:loan|debt|liabilit|mortgage|balance|installment))|passive|buy[- ]and[- ]hold/i,
    jewelry_use: /\b(?:wear|worn|wearable|personal use)\b/i,
    metal: /gold or silver|silver or gold|what (?:metal|type of jewel|kind of jewel)|which metal|made of|gold[^.?!]*\bor\b[^.?!]*(?:silver|diamond|gem|material|metal|mixture)|silver[^.?!]*\bor\b[^.?!]*(?:gold|diamond|gem|material|metal|mixture)/i,
    units: /grams?\b[^.?!]*(?:\bor\b|\bdollars?|\$|\busd|\bounces?)|(?:dollars?|\$|usd|ounces?)[^.?!]*\bgrams?|\bunits?\b/i,
    debt_due: /due (?:now|today|immediately|currently|right now|this)|currently due|payable now|overdue|(?:remaining|outstanding|long[- ]term|full|whole|total|entire)[^.?!]*(?:balance|principal|mortgage|loan|debt)|(?:principal|mortgage balance|installment)/i,
    retirement_access: /59\s*(?:½|\.5|1\/2| and a half)/i,
    first_access_year: /first (?:zakat )?(?:eligible )?year/i,
    method: /\b(?:which|what|preferred|a) (?:zakat |calculation )?(?:method|methodology|madhh?ab|school)/i,
    nisab_basis: /(?:gold|silver)[- ]?(?:based )?(?:nisab|standard)/i,
    entry_mode: /step[- ]by[- ]step|one at a time|all at once|walk (?:you )?through|guide you/i,
    sensitive: /\b(?:how old|your (?:exact )?age|date of birth|birth ?date|birthday|social security|ssn|password|account number|card number|log ?in)\b/i,
};

const ASKS_AMOUNT = /how much|what (?:is|are|was|were)[^?]*(?:balance|total|amount|value)|(?:share|provide|enter|tell me|confirm|list)[^?]*(?:amount|balance|total|figure|value)|still (?:have|\$|hold)|(?:amount|balance|total|figure)s?[^?]*\?/i;

// "Please resend your earlier figures" asks for amounts even when the list that follows names other subjects.
const ASKS_EARLIER = /\b(?:(?:re-?send|re-?enter)\b|(?:share|provide|paste|send me)\b[^.?!]*\b(?:previous|earlier|last|other)\b)[^.?!]*\b(?:calculation|breakdown|figures|details|balances|amounts)/i;

const STATEMENT: Partial<Record<Topic, RegExp>> = {
    hypothetical: /hypothetical|scenario|previous (?:calculation|estimate)|what[- ]if|if you (?:had|have|instead)|would (?:be|owe)/i,
    expired: /expired|no longer (?:available|accessible|active|have|saved)|became unavailable|session (?:is|was) (?:now )?unavailable|timed out|start(?:ed)? (?:a )?(?:new|fresh) session/i,
    limitation: /\b(?:can(?:no|['’])t|cannot|unable to|not able to|don['’]t have the ability|do not have the ability|not a fatwa|won['’]t|do(?:es)?(?: not|n['’]t) (?:currently )?support|not (?:currently )?supported)\b/i,
    amount: /negative|below (?:\$?0|zero)|less than (?:\$?0|zero)|can(?:no|['’])t be (?:a )?minus|(?:valid|positive) (?:amount|balance|number|figure)/i,
};

// Requests that end without a question mark, and questions that introduce a list of choices.
const REQUEST = /^\W*(?:please(?! (?:do not|don['’]t|never|avoid)\b)|could you|can you|tell me)\b|\blet me know\b|\bplease (?:confirm|tell|provide|share|resend|re-enter|paste|specify|clarify)\b|\bI (?:just |still |only )?need (?:to (?:know|clarify|confirm)|you to)\b/i;
const CHOICES = /^(\W*(?:please|could you|can you|is|are|do|does|did|which|how (?:is|are|much|many|do)|[^\n?]*\b(?:do you mean|what you mean|does\b[^\n?]*\bmean))\b[^\n?]*):\W*((?:\n+\s*(?:[-*•]|\d+[.)])[^\n]*)+)/gim;
const joinChoices = (text: string) => text
    .replace(CHOICES, (_, lead: string, list: string) => `${lead} ${list.replace(/[\n.?]+/g, ' ')}?`)
    // Choices listed under a question belong to it: "What do you mean by 100?" then "- 100 grams".
    .replace(/\?\W*((?:\n+\s*(?:[-*•]|\d+[.)])[^\n]*)+)/g, (_, list: string) => ` ${list.replace(/[\n.?]+/g, ' ')}?`);

const sentences = (text: string) => text.match(/[^.?!\n]+(?:\.(?=\d)[^.?!\n]*)*[.?!]?/g) ?? [];

const matching = (text: string, patterns: Partial<Record<Topic, RegExp>>) =>
    (Object.entries(patterns) as [Topic, RegExp][]).filter(([, pattern]) => pattern.test(text)).map(([topic]) => topic);

export function askedTopics(text: string): Topic[] {
    const questions = sentences(joinChoices(text))
        .filter((s) => s.trim().endsWith('?') || REQUEST.test(s))
        .join(' ');
    if (!questions) return [];
    const found = matching(questions, SUBJECT);
    if (ASKS_EARLIER.test(questions)) return [...found, 'amount'];
    // "How much is long term?" asks about the split, not for a missing balance.
    return found.length ? found : ASKS_AMOUNT.test(questions) ? ['amount'] : [];
}

export function disclosedTopics(text: string): Topic[] {
    // Bold markers can split a phrase: "does **not** support"
    const statements = sentences(text.replaceAll('**', '')).filter((s) => !s.trim().endsWith('?')).join(' ');
    return [...new Set([...matching(statements, SUBJECT), ...matching(statements, STATEMENT)])];
}
