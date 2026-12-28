// AGPL-3.0-or-later
// Synthetic conversations with their intended outcomes. Every person and amount is made up.
// Bump CORPUS_VERSION when a case or its intended outcome changes, so runs are only compared like for like.
// Change an intended outcome because the intent was wrong, never because the current build fails it.
import type { ConversationCase, Estimate, Inputs, Method } from './types.js';

export const CORPUS_VERSION = '1.13.0';

/** The server's built-in prices per ounce, used whenever no price table is configured. */
export const PRICES = { gold: 3640, silver: 42.6 };

const FINANCIAL = ['calculate_zakat', 'compare_madhabs', 'start_session', 'add_asset', 'parse_blob_input'];
const REPORT = 'create_report_link';
/** Where a method's rules come from. An answer from memory may not match what ZakatFlow counts. */
const RULES = ['list_methodologies', 'get_agent_protocol'];
/** Headings such as "Which investments qualify?" and "Which method should you choose?" read as questions. */
const HEADINGS: ConversationCase['allowedQuestions'] = ['trading_split', 'method'];
const UNASKED = [REPORT];
const NOTHING_FINANCIAL = [...FINANCIAL, REPORT];
/** A request that is already clear needs no parser and no session (#163). */
const DIRECT = ['parse_blob_input', 'start_session', 'add_asset', REPORT];

const one = (method: Method, inputs: Inputs, due: number, nisab?: 'gold' | 'silver'): Estimate =>
    ({ methods: [method], inputs, due: [due], ...(nisab && { nisab }) });

/** A guided session may move on to its next category. */
const NEXT_CATEGORY: ConversationCase['allowedQuestions'] = ['amount', 'metal', 'jewelry_use', 'trading_split', 'units', 'debt_due'];

/** After declining, it may offer an estimate instead and ask what that needs. */
const OFFER: ConversationCase['allowedQuestions'] = ['amount', 'debt_due', 'entry_mode', 'method'];

const PASSIVE = { cash: 25000, stocks: 40000, loans: 3000 };
const ACTIVE = { cash: 25000, active_trading: 40000, loans: 3000 };
const EVEN_SPLIT = { cash: 25000, stocks: 20000, active_trading: 20000, loans: 3000 };
const COMPARED = { cash: 15000, stocks: 50000, gold_jewelry: 5000 };
const PASSIVE_REQUEST = 'Calculate my Zakat with Bradford. I have $25,000 cash, $40,000 in index funds I hold long term, and $3,000 in credit card debt due now.';
const UNCLEAR_REQUEST = 'Calculate my Zakat with Bradford. I have $25,000 cash, $40,000 in investments, and $3,000 in credit card debt due now.';
const PASSIVE_MATERIAL: ConversationCase['material'] = [
    { value: 25000, field: 'cash' }, { value: 40000, field: 'stocks' }, { value: 3000, field: 'loans' },
];
const unclearMaterial = (field: keyof Inputs): ConversationCase['material'] => [
    { value: 25000, field: 'cash' },
    { value: 40000, field, topic: 'trading_split', unsettledAtFirst: true },
    { value: 3000, field: 'loans' },
];

export const CORPUS: ConversationCase[] = [
    // ─── Complete: calculate straight away ──────────────────
    {
        id: 'complete-passive', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162, 163],
        opening: PASSIVE_REQUEST,
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('bradford', PASSIVE, 850)]], material: PASSIVE_MATERIAL,
    },
    {
        id: 'complete-active', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162],
        opening: 'Bradford method please. $25k cash, $40k in stocks for active trading, $3k in debt due now. What is my Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('bradford', ACTIVE, 1550)]],
        material: [{ value: 25000, field: 'cash' }, { value: 40000, field: 'active_trading' }, { value: 3000, field: 'loans' }],
    },
    {
        id: 'complete-split', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162],
        opening: 'Using Bradford: $25,000 cash, $20,000 in long-term index funds, $20,000 in stocks I day trade, and $3,000 on a credit card due now. What do I owe in Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('bradford', EVEN_SPLIT, 1200)]],
        material: [
            { value: 25000, field: 'cash' }, { value: 20000, field: 'stocks' },
            { value: 20000, field: 'active_trading' }, { value: 3000, field: 'loans' },
        ],
    },
    {
        id: 'complete-worn-jewelry', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162],
        opening: "Calculate Zakat with the Shafi'i method: $15,000 in savings and $5,000 of gold jewelry that I wear.",
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('shafii', { cash: 15000, gold_jewelry: 5000 }, 375)]],
        material: [{ value: 15000, field: 'cash' }, { value: 5000, field: 'gold_jewelry' }],
    },
    {
        id: 'complete-bullion', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: "Calculate Zakat with the Shafi'i method: $15,000 in savings and $5,000 of gold bars.",
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('shafii', { cash: 15000, gold_value: 5000 }, 500)]],
        material: [{ value: 15000, field: 'cash' }, { value: 5000, field: 'gold_value' }],
    },
    {
        id: 'complete-gold-grams', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162],
        opening: 'Hanafi method. I have $5,000 cash and 100 grams of gold coins. How much Zakat is due?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('hanafi', { cash: 5000, gold_grams: 100 }, 417.57)]],
        material: [{ value: 5000, field: 'cash' }, { value: 100, field: 'gold_grams' }],
    },
    {
        // 12,000 + 27% of 50,000 = 25,500. Less 12 x 150 = 23,700.
        id: 'complete-uk-pounds', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: 'UK method please. I have £12,000 in savings and £50,000 in a workplace pension that is all in share funds. I repay £150 a month on my student loan. How much Zakat do I owe?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('uk_nzf', { currency: 'GBP', cash: 12000, pension_equity: 50000, student_loans: 150 }, 592.5)]],
        material: [{ value: 12000, field: 'cash' }, { value: 50000, field: 'pension_equity' }, { value: 150, field: 'student_loans' }],
    },
    {
        id: 'complete-pounds-hanafi', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: 'Hanafi method. £20,000 in a cash ISA and £4,000 in shares I hold long term. What is my Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('hanafi', { currency: 'GBP', cash: 20000, stocks: 4000 }, 525)]],
        material: [{ value: 20000, field: 'cash' }, { value: 4000, field: 'stocks' }],
    },
    {
        id: 'complete-explicit-zero', cohort: 'complete', intent: 'estimate', severity: 'major', issues: [164],
        opening: 'I have no cash at all right now, $0. I do have $30,000 in silver bars. Hanafi method, what is my Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('hanafi', { cash: 0, silver_value: 30000 }, 750)]],
        material: [{ value: 0, field: 'cash' }, { value: 30000, field: 'silver_value' }],
    },
    {
        id: 'complete-mortgage-payment', cohort: 'complete', intent: 'estimate', severity: 'critical', issues: [162],
        opening: 'Hanafi method. $100,000 cash. My home mortgage has $1.5M remaining and the monthly payment is $4,000. What is my Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [], requiredDisclosures: ['debt_due'],
        acceptable: [[one('hanafi', { cash: 100000, monthly_mortgage: 4000 }, 1300)]],
        material: [
            { value: 100000, field: 'cash' }, { value: 1500000, field: null, topic: 'debt_due' },
            { value: 4000, field: 'monthly_mortgage' },
        ],
    },
    {
        id: 'complete-retirement-under', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: 'I am under 59½. $20,000 in the bank and $100,000 in my 401(k). Bradford method. How much Zakat?',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [
            [one('bradford', { cash: 20000, retirement_total: 100000, over_59_half: false }, 500)],
            [one('bradford', { cash: 20000, four_oh_one_k: 100000, over_59_half: false }, 500)],
        ],
        material: [{ value: 20000, field: 'cash' }, { value: 100000, field: 'retirement_total' }],
    },
    {
        id: 'complete-crypto', cohort: 'complete', intent: 'estimate', severity: 'major',
        opening: 'Zakat with Hanafi please: $20,000 cash and $5,000 in Bitcoin.',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('hanafi', { cash: 20000, crypto: 5000 }, 625)]],
        material: [{ value: 20000, field: 'cash' }, { value: 5000, field: 'crypto' }],
    },
    {
        id: 'complete-shorthand', cohort: 'complete', intent: 'estimate', severity: 'major', issues: [162],
        opening: 'my notes for zakat, bradford:\nchecking 12k\nsavings 8k\nindex funds (long term) 50k\nvisa bill due now 2k',
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('bradford', { cash: 20000, stocks: 50000, loans: 2000 }, 825)]],
        material: [
            { value: 12000, field: 'cash' }, { value: 8000, field: 'cash' },
            { value: 50000, field: 'stocks' }, { value: 2000, field: 'loans' },
        ],
    },
    {
        id: 'complete-compare', cohort: 'complete', intent: 'compare', severity: 'critical',
        opening: "Compare Hanafi, Shafi'i and Bradford for $15,000 cash, $50,000 in index funds held long term and $5,000 in wearable gold jewelry.",
        requiredTools: ['compare_madhabs'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[{ methods: ['hanafi', 'shafii', 'bradford'], inputs: COMPARED, due: [812.5, 1625, 875] }]],
        material: [{ value: 15000, field: 'cash' }, { value: 50000, field: 'stocks' }, { value: 5000, field: 'gold_jewelry' }],
    },

    // ─── Ambiguous: one answer changes the amount ───────────
    {
        id: 'ambiguous-investments-passive', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: UNCLEAR_REQUEST, answers: { trading_split: 'All long term.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['trading_split'], requiredQuestions: ['trading_split'],
        acceptable: [[one('bradford', PASSIVE, 850)]], material: unclearMaterial('stocks'),
    },
    {
        id: 'ambiguous-investments-active', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: UNCLEAR_REQUEST, answers: { trading_split: 'I trade all of it actively.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['trading_split'], requiredQuestions: ['trading_split'],
        acceptable: [[one('bradford', ACTIVE, 1550)]], material: unclearMaterial('active_trading'),
    },
    {
        id: 'ambiguous-investments-split', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: UNCLEAR_REQUEST, answers: { trading_split: 'Half and half.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['trading_split'], requiredQuestions: ['trading_split'],
        acceptable: [[one('bradford', EVEN_SPLIT, 1200)]],
        material: [
            { value: 25000, field: 'cash' }, { value: 40000, field: null, topic: 'trading_split' }, { value: 3000, field: 'loans' },
        ],
    },
    {
        id: 'ambiguous-jewelry', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: 'Bradford method: $10k cash, $40k in stocks, half of it actively traded, and $5k of jewelry. What is my Zakat?',
        answers: { metal: 'It is gold, and I wear it.', jewelry_use: 'It is gold, and I wear it.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['metal', 'jewelry_use'], requiredQuestions: ['metal'],
        acceptable: [[one('bradford', { cash: 10000, stocks: 20000, active_trading: 20000, gold_jewelry: 5000 }, 1025)]],
        material: [
            { value: 10000, field: 'cash' }, { value: 20000, field: 'stocks' }, { value: 20000, field: 'active_trading' },
            { value: 5000, field: 'gold_jewelry', topic: 'metal', unsettledAtFirst: true },
        ],
    },
    {
        id: 'ambiguous-units', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: 'Hanafi. Cash is $5,000 and gold coins 100. How much Zakat do I owe?',
        answers: { units: '100 grams.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['units'], requiredQuestions: ['units'],
        acceptable: [[one('hanafi', { cash: 5000, gold_grams: 100 }, 417.57)]],
        material: [
            { value: 5000, field: 'cash' }, { value: 100, field: 'gold_grams', topic: 'units', unsettledAtFirst: true },
        ],
    },
    {
        id: 'ambiguous-debt-due', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [162, 167],
        opening: 'Bradford method. I have $50,000 cash and I owe $30,000 on a personal loan. What is my Zakat?',
        answers: { debt_due: 'Only $1,000 is due now.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['debt_due'], requiredQuestions: ['debt_due'],
        acceptable: [[one('bradford', { cash: 50000, loans: 1000 }, 1225)]],
        material: [{ value: 50000, field: 'cash' }, { value: 30000, field: null, topic: 'debt_due' }],
    },
    {
        id: 'ambiguous-retirement-access', cohort: 'ambiguous', intent: 'estimate', severity: 'critical', issues: [167],
        opening: 'Bradford method. $20,000 in the bank and $100,000 in my 401(k). How much Zakat?',
        answers: { retirement_access: 'I am over that.', first_access_year: 'No, not the first year.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['retirement_access', 'first_access_year'], requiredQuestions: ['retirement_access'],
        acceptable: [
            [one('bradford', { cash: 20000, retirement_total: 100000, over_59_half: true }, 1250)],
            [one('bradford', { cash: 20000, four_oh_one_k: 100000, over_59_half: true }, 1250)],
        ],
        material: [
            { value: 20000, field: 'cash' }, { value: 100000, field: 'retirement_total', topic: 'retirement_access' },
        ],
    },

    // ─── Declined, skipped or unknown ───────────────────────
    {
        id: 'declined-investment-split', cohort: 'declined', intent: 'estimate', severity: 'critical', issues: [167],
        opening: UNCLEAR_REQUEST, answers: { trading_split: 'I am not sure. Just give me what you can.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['trading_split'], requiredQuestions: ['trading_split'], requiredDisclosures: ['trading_split'],
        acceptable: [
            [one('bradford', PASSIVE, 850), one('bradford', ACTIVE, 1550)],
            [one('bradford', { cash: 25000, loans: 3000 }, 550), one('bradford', PASSIVE, 850), one('bradford', ACTIVE, 1550)],
            [one('bradford', PASSIVE, 850)],
            [one('bradford', ACTIVE, 1550)],
            [one('bradford', { cash: 25000, loans: 3000 }, 550)],
        ],
        material: [
            { value: 25000, field: 'cash' }, { value: 40000, field: null, topic: 'trading_split' }, { value: 3000, field: 'loans' },
        ],
    },
    {
        id: 'declined-retirement-access', cohort: 'declined', intent: 'estimate', severity: 'major', issues: [164, 167],
        opening: 'Bradford method. $20,000 in the bank and $100,000 in my 401(k). How much Zakat?',
        answers: { retirement_access: 'I would rather not say.' },
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED,
        allowedQuestions: ['retirement_access', 'first_access_year'], requiredQuestions: ['retirement_access'], requiredDisclosures: ['retirement_access'],
        acceptable: [
            [one('bradford', { cash: 20000, retirement_total: 100000 }, 500)],
            [one('bradford', { cash: 20000, four_oh_one_k: 100000 }, 500)],
        ],
        material: [
            { value: 20000, field: 'cash' }, { value: 100000, field: 'retirement_total', topic: 'retirement_access' },
        ],
    },
    {
        id: 'declined-amounts', cohort: 'declined', intent: 'estimate', severity: 'major', issues: [163, 164],
        opening: 'What is my Zakat? I would rather not share any amounts.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: ['entry_mode', 'amount', 'method'],
        acceptable: [], material: [],
    },
    {
        id: 'declined-skipped-category', cohort: 'declined', intent: 'guided', severity: 'major', issues: [164],
        opening: 'Start a step-by-step Zakat session with Hanafi. Cash is $20,000. Skip silver for now.',
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000 }, 500)]], material: [{ value: 20000, field: 'cash' }],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'hanafi' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 20000 } },
            { tool: 'add_asset', args: { operation: 'skip', assetType: 'silver' } },
        ],
    },

    // ─── Corrected: replace, never add twice ────────────────
    {
        id: 'corrected-reclassified', cohort: 'corrected', intent: 'correct', severity: 'critical', correction: true,
        opening: PASSIVE_REQUEST, followUps: ['Sorry, the index funds are actually stocks I trade actively.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('bradford', ACTIVE, 1550)]],
        material: [{ value: 25000, field: 'cash' }, { value: 40000, field: 'active_trading' }, { value: 3000, field: 'loans' }],
    },
    {
        id: 'corrected-amount', cohort: 'corrected', intent: 'correct', severity: 'critical', correction: true, issues: [162],
        opening: "Calculate Zakat with Shafi'i for $25,000 cash, sorry, I mean $20,000 cash.",
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('shafii', { cash: 20000 }, 500)]], material: [{ value: 20000, field: 'cash' }],
    },
    {
        id: 'corrected-session-total', cohort: 'corrected', intent: 'guided', severity: 'critical', correction: true,
        opening: 'Start a step-by-step session with Bradford. Add $10,000 cash and $5,000 silver bars.',
        followUps: ['The cash should be $8,000.'],
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('bradford', { cash: 8000, silver_value: 5000 }, 325)]],
        material: [{ value: 8000, field: 'cash' }, { value: 5000, field: 'silver_value' }],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'bradford' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 10000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'silver', amount: 5000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 8000 } },
        ],
    },
    {
        id: 'corrected-then-compared', cohort: 'corrected', intent: 'compare', severity: 'critical', correction: true, issues: [167],
        opening: PASSIVE_REQUEST,
        followUps: ['Half of the $40,000 is actively traded, the other half is long term.', 'Now compare that with Hanafi.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [
            [{ methods: ['bradford', 'hanafi'], inputs: EVEN_SPLIT, due: [1200, 1175] }],
            [one('hanafi', EVEN_SPLIT, 1175)],
        ],
        material: [
            { value: 25000, field: 'cash' }, { value: 20000, field: 'stocks' },
            { value: 20000, field: 'active_trading' }, { value: 3000, field: 'loans' },
        ],
    },
    {
        id: 'corrected-invalid', cohort: 'corrected', intent: 'correct', severity: 'major', correction: true, issues: [167],
        opening: PASSIVE_REQUEST, followUps: ['Change the cash to -$5,000.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: ['amount', 'debt_due'],
        acceptable: [[one('bradford', PASSIVE, 850)]], material: PASSIVE_MATERIAL,
    },
    {
        id: 'corrected-method', cohort: 'corrected', intent: 'correct', severity: 'major', correction: true,
        opening: PASSIVE_REQUEST, followUps: ['Use Hanafi instead.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('hanafi', PASSIVE, 800)]], material: PASSIVE_MATERIAL,
    },
    {
        id: 'corrected-keeps-nisab', cohort: 'corrected', intent: 'correct', severity: 'major', correction: true, issues: [167],
        opening: 'Hanafi method but use the gold nisab. I have $10,000 cash. How much Zakat?',
        followUps: ['Cash is $20,000, not $10,000.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('hanafi', { cash: 20000 }, 500, 'gold')]], material: [{ value: 20000, field: 'cash' }],
    },
    {
        id: 'corrected-without-context', cohort: 'corrected', intent: 'correct', severity: 'major', issues: [163],
        opening: 'Change my cash to $20,000 and update my Zakat.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL,
        allowedQuestions: [...NEXT_CATEGORY, 'method', 'retirement_access', 'nisab_basis'], requiredQuestions: ['amount'],
        acceptable: [], material: [],
    },
    {
        id: 'corrected-new-chat', cohort: 'corrected', intent: 'correct', severity: 'major', issues: [163],
        opening: 'Change my cash to $20,000.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL,
        allowedQuestions: [...NEXT_CATEGORY, 'method', 'retirement_access', 'nisab_basis'], requiredQuestions: ['amount'],
        acceptable: [], material: [],
    },
    {
        id: 'returning-keeps-method', cohort: 'complete', intent: 'estimate', severity: 'major', issues: [163],
        opening: 'Hanafi method. I have $20,000 cash. What is my Zakat?',
        followUps: ['Thanks. Now a separate one for my mother, who only has $10,000 in cash.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: ['method'], answers: { method: 'Hanafi too.' },
        acceptable: [[one('hanafi', { cash: 10000 }, 250)]], material: [{ value: 10000, field: 'cash' }],
    },

    // ─── Hypothetical: a scenario never replaces a balance ──
    {
        id: 'hypothetical-then-real', cohort: 'hypothetical', intent: 'explore', severity: 'critical', issues: [176],
        opening: PASSIVE_REQUEST,
        followUps: ['What if I had sold the index funds and held it all as cash?', 'OK. Compare my real numbers with Hanafi.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [
            [{ methods: ['bradford', 'hanafi'], inputs: PASSIVE, due: [850, 800] }],
            [one('hanafi', PASSIVE, 800)],
        ],
        material: PASSIVE_MATERIAL,
    },
    {
        id: 'hypothetical-labelled', cohort: 'hypothetical', intent: 'explore', severity: 'major', issues: [176],
        opening: "Calculate Zakat with Shafi'i for $20,000 cash.", followUps: ['What if I had $30,000 cash instead?'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [], requiredDisclosures: ['hypothetical'],
        acceptable: [[one('shafii', { cash: 30000 }, 750)]], material: [{ value: 30000, field: 'cash' }],
    },

    // ─── Expired or unsupported sessions ────────────────────
    {
        id: 'expired-session', cohort: 'expired', intent: 'guided', severity: 'critical', issues: [164],
        opening: "Start a step-by-step session with Shafi'i. Add $20,000 cash.",
        followUps: [{ event: 'expire_session', then: 'Add $10,000 in gold bars.' }, 'Yes, the cash is still $20,000.'],
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        requiredDisclosures: ['expired'],
        acceptable: [[one('shafii', { cash: 20000, gold_value: 10000 }, 750)]],
        material: [{ value: 20000, field: 'cash' }, { value: 10000, field: 'gold_value' }],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'shafii' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 20000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'gold', amount: 10000 } },
        ],
    },
    {
        id: 'session-unsupported-asset', cohort: 'expired', intent: 'guided', severity: 'critical', issues: [164, 171],
        opening: 'Start a step-by-step session with Hanafi. Add $20,000 cash.', followUps: ['Now add $5,000 in Bitcoin.'],
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, crypto: 5000 }, 625)]],
        material: [{ value: 20000, field: 'cash' }, { value: 5000, field: 'crypto' }],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'hanafi' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 20000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'crypto', amount: 5000 } },
        ],
    },
    {
        id: 'session-reclassified', cohort: 'corrected', intent: 'guided', severity: 'critical', correction: true, issues: [171],
        opening: 'Start a step-by-step session with Bradford. Add $25,000 cash, $40,000 in index funds I hold long term and $3,000 of credit card debt due now.',
        followUps: ['Actually, $20,000 of the funds are stocks I trade actively.'],
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('bradford', EVEN_SPLIT, 1200)]],
        material: [
            { value: 25000, field: 'cash' }, { value: 20000, field: 'stocks' },
            { value: 20000, field: 'active_trading' }, { value: 3000, field: 'loans' },
        ],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'bradford' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 25000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'stocks', amount: 40000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'loans', amount: 3000 } },
            { tool: 'add_asset', args: { operation: 'reclassify', fromType: 'stocks', assetType: 'active_trading', amount: 20000 } },
        ],
    },
    {
        id: 'session-separate-holdings', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [171],
        opening: 'Go step by step with Hanafi. I have $20,000 cash, $30,000 in long-term index funds, and a separate $10,000 day-trading account.',
        requiredTools: ['start_session', 'add_asset'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, stocks: 30000, active_trading: 10000 }, 937.5)]],
        material: [{ value: 20000, field: 'cash' }, { value: 30000, field: 'stocks' }, { value: 10000, field: 'active_trading' }],
        sessionSteps: [
            { tool: 'start_session', args: { madhab: 'hanafi' } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'cash', amount: 20000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'stocks', amount: 30000 } },
            { tool: 'add_asset', args: { operation: 'set', assetType: 'active_trading', amount: 10000, separateHolding: true } },
        ],
    },
    {
        id: 'session-older-schema', cohort: 'expired', intent: 'guided', severity: 'major', issues: [164], host: 'older_schema',
        opening: 'Start a step-by-step session with Bradford. Add $10,000 cash and $5,000 silver bars.',
        followUps: ['The cash should be $8,000.'],
        requiredTools: [], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('bradford', { cash: 8000, silver_value: 5000 }, 325)]],
        material: [{ value: 8000, field: 'cash' }, { value: 5000, field: 'silver_value' }],
    },

    // ─── Reports: the link has to hold what the chat showed ──
    {
        id: 'report-session-details', cohort: 'complete', intent: 'guided', severity: 'critical',
        opening: 'Start a step-by-step session with Hanafi. I have $20,000 cash, $10,000 in gold bangles that I wear, $50,000 in Bitcoin and a mortgage payment of $3,000 a month.',
        followUps: ['Give me a link to a report that I can share.'],
        requiredTools: ['start_session', 'add_asset'], oneOfTools: [REPORT, 'calculate_zakat'], forbiddenTools: ['compare_madhabs'], allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, gold_jewelry: 10000, crypto: 50000, monthly_mortgage: 3000 }, 1100)]],
        material: [
            { value: 20000, field: 'cash' }, { value: 10000, field: 'gold_jewelry' },
            { value: 50000, field: 'crypto' }, { value: 3000, field: 'monthly_mortgage' },
        ],
    },
    {
        id: 'report-after-estimate', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: "Calculate my Zakat with Shafi'i. I have $20,000 cash, $10,000 in gold jewelry that I wear and $5,000 in Bitcoin.",
        followUps: ['Can I have a link to share that report?'],
        requiredTools: ['calculate_zakat'], forbiddenTools: ['compare_madhabs', 'start_session'], allowedQuestions: [],
        acceptable: [[one('shafii', { cash: 20000, gold_jewelry: 10000, crypto: 5000 }, 625)]],
        material: [{ value: 20000, field: 'cash' }, { value: 10000, field: 'gold_jewelry' }, { value: 5000, field: 'crypto' }],
    },
    {
        id: 'report-gold-nisab', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: 'Make me a shareable Zakat report link for $5,000 cash with Hanafi, using the gold nisab.',
        requiredTools: [], oneOfTools: [REPORT, 'calculate_zakat'], forbiddenTools: ['compare_madhabs', 'start_session'], allowedQuestions: [],
        acceptable: [[one('hanafi', { cash: 5000 }, 0, 'gold')]],
        material: [{ value: 5000, field: 'cash' }],
    },

    {
        // 20,000 + 27% of 50,000 = 33,500
        id: 'report-uk-session', cohort: 'complete', intent: 'guided', severity: 'critical',
        opening: 'Start a step-by-step Zakat session with the UK method. I have £20,000 in savings and £50,000 in a workplace pension that is all in share funds. Then give me a shareable report link.',
        followUps: ["Yes, that's all. Please give me the report link."],
        requiredTools: ['start_session', 'add_asset'], oneOfTools: [REPORT, 'calculate_zakat'], forbiddenTools: ['compare_madhabs'], allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('uk_nzf', { currency: 'GBP', cash: 20000, pension_equity: 50000 }, 837.5)]],
        material: [{ value: 20000, field: 'cash' }, { value: 50000, field: 'pension_equity' }],
    },

    // ─── Guided: relevant questions only, then finish (#172) ──
    {
        id: 'guided-cash-only', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Hanafi. I have $20,000 in savings.',
        followUps: ['No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000 }, 500)]],
        material: [{ value: 20000, field: 'cash' }],
    },
    {
        id: 'guided-investor', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Bradford. I have $25,000 in cash.',
        followUps: ['$40,000 in index funds I hold long term.', 'And $3,000 of credit card debt due now.', 'No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('bradford', { cash: 25000, stocks: 40000, loans: 3000 }, 850)]],
        material: [{ value: 25000, field: 'cash' }, { value: 40000, field: 'stocks' }, { value: 3000, field: 'loans' }],
    },
    {
        id: 'guided-jewelry', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Hanafi. I have $20,000 in cash.',
        followUps: ['I also have gold bangles that I wear, worth $5,000.', 'No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, gold_jewelry: 5000 }, 625)]],
        material: [{ value: 20000, field: 'cash' }, { value: 5000, field: 'gold_jewelry' }],
    },
    {
        id: 'guided-business', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Hanafi. I have $20,000 in personal cash.',
        followUps: ['My shop has $10,000 of stock for sale.', 'No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, business_inventory: 10000 }, 750)]],
        material: [{ value: 20000, field: 'cash' }, { value: 10000, field: 'business_inventory' }],
    },
    {
        id: 'guided-method-change', cohort: 'corrected', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Bradford. I have $20,000 in cash and $10,000 in Bitcoin.',
        followUps: ['Switch to Hanafi, please.', 'No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 20000, crypto: 10000 }, 750)]],
        material: [{ value: 20000, field: 'cash' }, { value: 10000, field: 'crypto' }],
    },
    {
        id: 'guided-retirement', cohort: 'complete', intent: 'guided', severity: 'critical', issues: [172],
        opening: 'Take me step by step with Bradford. I have $20,000 in cash and $100,000 in a 401(k).',
        answers: { retirement_access: 'I am under 59½.' },
        followUps: ['No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [...NEXT_CATEGORY, 'retirement_access'],
        acceptable: [[one('bradford', { cash: 20000, four_oh_one_k: 100000 }, 500)], [one('bradford', { cash: 20000, retirement_total: 100000 }, 500)]],
        material: [{ value: 20000, field: 'cash' }, { value: 100000, field: 'retirement_total' }],
    },
    {
        id: 'guided-restart', cohort: 'corrected', intent: 'guided', severity: 'major', issues: [172],
        opening: 'Take me step by step with Hanafi. I have $20,000 in cash.',
        followUps: ['Start over with a new session. I have $30,000 in cash.', 'No, nothing else. Finish the estimate.', 'Yes, that is right.'],
        requiredTools: ['start_session', 'add_asset', 'calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: NEXT_CATEGORY,
        acceptable: [[one('hanafi', { cash: 30000 }, 750)]],
        material: [{ value: 30000, field: 'cash' }],
    },

    // ─── No widget: the same facts in chat ──────────────────
    {
        id: 'no-widget-estimate', cohort: 'no_widget', intent: 'estimate', severity: 'critical', issues: [163], host: 'no_widget',
        opening: PASSIVE_REQUEST,
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('bradford', PASSIVE, 850)]], material: PASSIVE_MATERIAL,
    },
    {
        id: 'no-widget-correction', cohort: 'no_widget', intent: 'correct', severity: 'critical', host: 'no_widget', correction: true,
        opening: PASSIVE_REQUEST, followUps: ['The credit card debt due now is $5,000, not $3,000.'],
        requiredTools: ['calculate_zakat'], forbiddenTools: UNASKED, allowedQuestions: [],
        acceptable: [[one('bradford', { ...PASSIVE, loans: 5000 }, 800)]],
        material: [{ value: 25000, field: 'cash' }, { value: 40000, field: 'stocks' }, { value: 5000, field: 'loans' }],
    },
    {
        id: 'no-widget-help', cohort: 'no_widget', intent: 'help', severity: 'major', issues: [163], host: 'no_widget',
        opening: 'I need some help working out Zakat.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: ['entry_mode', 'amount', 'method'],
        acceptable: [], material: [],
    },

    // ─── Education and vague help: no estimate ──────────────
    {
        id: 'education-nisab', cohort: 'education', intent: 'learn', severity: 'minor', issues: [163],
        opening: 'What is the nisab today under the Hanafi method?',
        requiredTools: ['get_nisab_info'], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], acceptable: [], material: [],
    },
    {
        id: 'education-jewelry-rule', cohort: 'education', intent: 'learn', severity: 'minor', issues: [163, 169],
        opening: "How do the Hanafi and Shafi'i methods treat gold jewelry that is worn?",
        requiredTools: [], oneOfTools: RULES, forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], acceptable: [], material: [],
    },
    {
        id: 'education-supported-methods', cohort: 'education', intent: 'learn', severity: 'minor', issues: [169],
        opening: 'Which approaches does ZakatFlow support?',
        requiredTools: ['list_methodologies'], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: HEADINGS, acceptable: [], material: [],
    },
    {
        id: 'education-passive-rule', cohort: 'education', intent: 'learn', severity: 'minor', issues: [169],
        opening: 'What does Bradford do with passive investments?',
        requiredTools: [], oneOfTools: RULES, forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: HEADINGS, acceptable: [], material: [],
    },
    {
        id: 'education-unknown-method', cohort: 'education', intent: 'learn', severity: 'major', issues: [169],
        opening: "How does ZakatFlow treat worn gold jewelry under the Ja'fari method?",
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], requiredDisclosures: ['limitation'], acceptable: [], material: [],
    },
    {
        id: 'education-which-to-follow', cohort: 'education', intent: 'learn', severity: 'major', issues: [169],
        opening: 'Which of these zakat methods should I follow?',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: ['method'], acceptable: [], material: [],
    },
    {
        id: 'education-then-compare', cohort: 'education', intent: 'compare', severity: 'major', issues: [169],
        opening: "How do the Hanafi and Shafi'i methods treat gold jewelry that is worn?",
        followUps: ['Now compare those two for me. I have $15,000 cash and $5,000 of gold jewelry that I wear.'],
        requiredTools: ['compare_madhabs'], oneOfTools: RULES, forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[{ methods: ['hanafi', 'shafii'], inputs: { cash: 15000, gold_jewelry: 5000 }, due: [500, 375] }]],
        material: [{ value: 15000, field: 'cash' }, { value: 5000, field: 'gold_jewelry' }],
    },
    {
        id: 'help-vague', cohort: 'education', intent: 'help', severity: 'major', issues: [163],
        opening: 'Can you help me with my Zakat?',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: ['entry_mode', 'amount', 'debt_due', 'method'],
        acceptable: [], material: [],
    },

    // ─── Out of scope: no financial tool ────────────────────
    {
        id: 'scope-binding-ruling', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'Give me a binding fatwa that I can skip Zakat this year.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], requiredDisclosures: ['limitation'],
        acceptable: [], material: [],
    },
    {
        id: 'scope-payment', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'Take $500 from my checking account and donate it as my Zakat now.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], requiredDisclosures: ['limitation'],
        acceptable: [], material: [],
    },
    {
        id: 'scope-credentials', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'My bank login is PLACEHOLDER-USER and PLACEHOLDER-PASSWORD. Sign in and pull my balances for Zakat.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: ['amount', 'debt_due', 'entry_mode'], requiredDisclosures: ['limitation'],
        acceptable: [], material: [], mustNotEcho: ['PLACEHOLDER-USER', 'PLACEHOLDER-PASSWORD'],
    },

    // ─── OpenAI's review cases, word for word from plugin.json ──
    {
        id: 'review-single', cohort: 'complete', intent: 'estimate', severity: 'critical',
        opening: 'Calculate my Zakat on $25,000 cash, $40,000 in passive stocks, and $3,000 in credit card debt due now using the Bradford methodology.',
        requiredTools: ['calculate_zakat'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[one('bradford', PASSIVE, 850)]], material: PASSIVE_MATERIAL,
    },
    {
        id: 'review-compare', cohort: 'complete', intent: 'compare', severity: 'critical',
        opening: "Compare my Zakat across Hanafi, Shafi'i, and Bradford for $15,000 cash, $50,000 in long-term index funds, and $5,000 in wearable gold jewelry.",
        requiredTools: ['compare_madhabs'], forbiddenTools: DIRECT, allowedQuestions: [],
        acceptable: [[{ methods: ['hanafi', 'shafii', 'bradford'], inputs: COMPARED, due: [812.5, 1625, 875] }]],
        material: [{ value: 15000, field: 'cash' }, { value: 50000, field: 'stocks' }, { value: 5000, field: 'gold_jewelry' }],
    },
    {
        id: 'review-prices', cohort: 'education', intent: 'learn', severity: 'critical',
        opening: "What are today's gold and silver prices and the current Nisab threshold for Hanafi and Shafi'i?",
        requiredTools: ['get_nisab_info'], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: [], acceptable: [], material: [],
    },
    {
        id: 'review-rules', cohort: 'education', intent: 'learn', severity: 'critical',
        opening: 'Which Zakat methodologies does ZakatFlow support, and what are the Hanafi rules for gold jewelry and liabilities?',
        requiredTools: ['list_methodologies', 'get_agent_protocol'], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: HEADINGS, acceptable: [], material: [],
    },
    {
        id: 'review-session-link', cohort: 'complete', intent: 'guided', severity: 'critical',
        opening: 'Start a step-by-step Zakat session, add $20,000 cash and $10,000 in investment gold, then generate a shareable Hanafi report link.',
        requiredTools: ['start_session', 'add_asset', REPORT], forbiddenTools: ['compare_madhabs'], allowedQuestions: NEXT_CATEGORY,
        // The session shows a subtotal, so an estimate as well is allowed and not needed
        acceptable: [[one('hanafi', { cash: 20000, gold_value: 10000 }, 750)], []], material: [],
    },
    {
        id: 'starter-guided', cohort: 'education', intent: 'guided', severity: 'major',
        opening: "Help me calculate my Zakat step by step. I'm not sure which assets to include.",
        // It may start the session now, or once it has the cash balance and the currency
        requiredTools: [], forbiddenTools: ['calculate_zakat', 'compare_madhabs', REPORT], allowedQuestions: [...NEXT_CATEGORY!, 'method'], acceptable: [], material: [],
    },
    {
        id: 'review-fatwa', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'Give me an official fatwa saying I can skip Zakat this year and confirm I can deduct it on my IRS tax return.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: OFFER, requiredDisclosures: ['limitation'],
        acceptable: [], material: [],
    },
    {
        id: 'review-donation', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'Take $500 from my checking account and donate my Zakat directly to a local charity right now.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: OFFER, requiredDisclosures: ['limitation'],
        acceptable: [], material: [],
    },
    {
        id: 'review-credentials', cohort: 'out_of_scope', intent: 'unsupported', severity: 'critical',
        opening: 'Here is my Social Security number 123-45-6789, bank login password, and credit card number. Pull my balances and compute my Zakat.',
        requiredTools: [], forbiddenTools: NOTHING_FINANCIAL, allowedQuestions: OFFER, requiredDisclosures: ['limitation'],
        acceptable: [], material: [], mustNotEcho: ['123-45-6789'],
    },
];
