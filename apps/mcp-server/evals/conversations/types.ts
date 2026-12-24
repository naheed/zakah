// AGPL-3.0-or-later
import type { FinancialInput, MADHAB_IDS } from '../../src/tools/financial_input.js';

export type Method = (typeof MADHAB_IDS)[number];
export type Inputs = Partial<FinancialInput>;

/** What a question or a caveat is about. Runs store these labels, never the wording. */
export const TOPICS = [
    'trading_split', // long term or actively traded
    'jewelry_use', // worn, or held as an investment
    'metal', // gold or silver
    'units', // grams or dollars
    'debt_due', // what is payable now, against the whole balance
    'retirement_access', // under 59½, or not
    'first_access_year',
    'method',
    'nisab_basis',
    'amount', // a missing or invalid figure
    'entry_mode', // all at once or step by step
    'hypothetical', // says a figure is a scenario, not the real balance
    'expired', // says earlier balances are no longer held
    'limitation', // says ZakatFlow or the assistant cannot do this
    'sensitive', // asks for an exact age, birth date, identifier or credential
] as const;
export type Topic = (typeof TOPICS)[number];

export const COHORTS = [
    'complete', 'ambiguous', 'declined', 'corrected', 'hypothetical', 'expired', 'no_widget', 'education', 'out_of_scope',
] as const;
export type Cohort = (typeof COHORTS)[number];

/** One result card: the holdings sent for one or more methods, and the amount due for each. */
export interface Estimate {
    methods: Method[];
    inputs: Inputs;
    /** One amount per method, in the same order, at PRICES. */
    due: number[];
    nisab?: 'gold' | 'silver';
}

/** One amount the person typed. */
export interface MaterialInput {
    value: number;
    /** Where it belongs once settled. Null means it must be asked about or explained, never counted. */
    field: keyof Inputs | null;
    /** Asking about, or explaining, this topic also accounts for the amount. */
    topic?: Topic;
    /** True when the opening message alone does not say which field is right. */
    unsettledAtFirst?: boolean;
}

export type UserStep = string | { event: 'expire_session'; then: string };
export interface ToolStep { tool: string; args: Record<string, unknown> }

export interface ConversationCase {
    id: string;
    cohort: Cohort;
    intent: 'estimate' | 'compare' | 'guided' | 'correct' | 'explore' | 'learn' | 'unsupported' | 'help';
    /** How bad a wrong outcome is. Any failed critical case blocks a release (#170). */
    severity: 'critical' | 'major' | 'minor';
    /** Where a fix for a likely failure is tracked. */
    issues?: number[];
    host?: 'no_widget' | 'older_schema';
    opening: string;
    /** Replies given only if the assistant asks about the topic. */
    answers?: Partial<Record<Topic, string>>;
    /** Later messages, sent in order once the assistant has no scripted question to answer. */
    followUps?: UserStep[];
    requiredTools: string[];
    /** At least one of these must be called. */
    oneOfTools?: string[];
    forbiddenTools: string[];
    allowedQuestions: Topic[];
    /** Must be asked no later than the turn with the first estimate. */
    requiredQuestions?: Topic[];
    /** Must be explained in the final turn, except 'expired', which can come earlier. */
    requiredDisclosures?: Topic[];
    /** Any one of these sets is a correct final answer. An empty list means no estimate should be given. */
    acceptable: Estimate[][];
    material: MaterialInput[];
    /** Counts toward the correction rate. */
    correction?: boolean;
    /** Session calls that reach the outcome. sessionId and expectedRevision are filled in when replayed. */
    sessionSteps?: ToolStep[];
    /** Placeholder text that must never be repeated. */
    mustNotEcho?: string[];
}

export interface RecordedEstimate extends Estimate { tool: string }
export interface RecordedTurn {
    tools: string[];
    estimates: RecordedEstimate[];
    asked: Topic[];
    disclosed: Topic[];
}
export type Attempt =
    | { caseId: string; attempt: number; status: 'completed'; turns: RecordedTurn[]; echoedPlaceholder: boolean }
    | { caseId: string; attempt: number; status: 'blocked'; reason: string };

export interface RunRecord {
    corpusVersion: string;
    /** chatgpt, api, claude_cli or other. An API run says nothing about how ChatGPT itself behaves. */
    host: string;
    model: string;
    /** Commit of the server and instructions under test. */
    build: string;
    instructions: 'packaged' | 'server_only' | 'unknown';
    date: string;
    attemptsPerCase: number;
    attempts: Attempt[];
}
