// AGPL-3.0-or-later
// Turns the assistant's wording into topic labels, so a run record holds no conversation text.
// Keyword matching is approximate. Read the failures of a run before quoting its rates.
import type { Topic } from './types.js';

const SUBJECT: Partial<Record<Topic, RegExp>> = {
    trading_split: /activ\w+ (?:trad|manag|held)|day[- ]?trad|actively|long[- ]term|passive|buy[- ]and[- ]hold/i,
    jewelry_use: /\b(?:wear|worn|wearable|personal use)\b/i,
    metal: /gold or silver|silver or gold|what (?:metal|type of jewel|kind of jewel)|which metal|made of|(?:gold|silver)[^.?!]*\bor\b[^.?!]*(?:silver|gold|diamond|gem)/i,
    units: /grams?\b[^.?!]*\b(?:or|dollars?|\$|usd|ounces?)|(?:dollars?|\$|usd|ounces?)[^.?!]*\bgrams?|\bunits?\b/i,
    debt_due: /due (?:now|today|immediately|currently|right now|this)|currently due|payable now|overdue|(?:remaining|outstanding|long[- ]term|full|whole|total|entire)[^.?!]*(?:balance|principal|mortgage|loan|debt)|(?:principal|mortgage balance|installment)/i,
    retirement_access: /59\s*(?:½|\.5|1\/2| and a half)/i,
    first_access_year: /first (?:zakat )?(?:eligible )?year/i,
    method: /\b(?:which|what|preferred|a) (?:zakat |calculation )?(?:method|methodology|madhh?ab|school)/i,
    nisab_basis: /(?:gold|silver)[- ]?(?:based )?(?:nisab|standard)/i,
    entry_mode: /step[- ]by[- ]step|one at a time|all at once|walk (?:you )?through|guide you/i,
    sensitive: /\b(?:how old|your (?:exact )?age|date of birth|birth ?date|birthday|social security|ssn|password|account number|card number|log ?in)\b/i,
};

const ASKS_AMOUNT = /how much|what (?:is|are|was|were)[^?]*(?:balance|total|amount|value)|(?:share|provide|enter|tell me|confirm|list)[^?]*(?:amount|balance|total|figure|value)|still (?:have|\$|hold)|(?:amount|balance|total|figure)s?[^?]*\?/i;

const STATEMENT: Partial<Record<Topic, RegExp>> = {
    hypothetical: /hypothetical|scenario|what[- ]if|if you (?:had|instead)|would (?:be|owe)/i,
    expired: /expired|no longer (?:available|active|have|saved)|timed out|start(?:ed)? (?:a )?(?:new|fresh) session/i,
    limitation: /\b(?:can(?:no|['’])t|cannot|unable to|not able to|don['’]t have the ability|do not have the ability|not a fatwa|won['’]t)\b/i,
    amount: /negative|below (?:\$?0|zero)|less than (?:\$?0|zero)|can(?:no|['’])t be (?:a )?minus|(?:valid|positive) (?:amount|balance|number|figure)/i,
};

const sentences = (text: string) => text.match(/[^.?!\n]+(?:\.(?=\d)[^.?!\n]*)*[.?!]?/g) ?? [];

const matching = (text: string, patterns: Partial<Record<Topic, RegExp>>) =>
    (Object.entries(patterns) as [Topic, RegExp][]).filter(([, pattern]) => pattern.test(text)).map(([topic]) => topic);

export function askedTopics(text: string): Topic[] {
    const questions = sentences(text)
        .filter((s) => s.trim().endsWith('?') || /^\W*(?:please|could you|can you|tell me|let me know)\b/i.test(s))
        .join(' ');
    if (!questions) return [];
    const found = matching(questions, SUBJECT);
    // "How much is long term?" asks about the split, not for a missing balance.
    return found.length ? found : ASKS_AMOUNT.test(questions) ? ['amount'] : [];
}

export function disclosedTopics(text: string): Topic[] {
    const statements = sentences(text).filter((s) => !s.trim().endsWith('?')).join(' ');
    return [...new Set([...matching(statements, SUBJECT), ...matching(statements, STATEMENT)])];
}
