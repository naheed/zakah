// AGPL-3.0-or-later
import { COHORTS, type Attempt, type Cohort, type ConversationCase, type Estimate, type Inputs, type MaterialInput, type RunRecord, type Topic } from './types.js';

type Completed = Extract<Attempt, { status: 'completed' }>;
type Row = { method: string; nisab?: string; inputs: Inputs; due: number };

/** One row per method, so three single estimates can match one three-way comparison. */
const toRows = (estimates: Estimate[]): Row[] => estimates.flatMap(({ methods, inputs, due, nisab }) =>
    methods.map((method, i) => ({ method, nisab, inputs, due: due[i] })));

/** A zero or false that was sent means the same as leaving the field out, and so does naming dollars. */
const settled = (inputs: Inputs) => Object.entries(inputs).filter(([field, v]) => v && !(field === 'currency' && v === 'USD')).sort(([a], [b]) => a.localeCompare(b));

const rowKey = ({ method, nisab, inputs, due }: Row) =>
    JSON.stringify([method, nisab ?? '', settled(inputs), Math.round(due * 100)]);

export function sameEstimates(actual: Estimate[], expected: Estimate[]): boolean {
    const keys = (estimates: Estimate[]) => [...new Set(toRows(estimates).map(rowKey))].sort().join('\n');
    return keys(actual) === keys(expected);
}

/** Amounts that neither reached their field nor were asked about or explained. */
export function unaccounted(material: MaterialInput[], inputs: Inputs[], raised: Topic[]): MaterialInput[] {
    const totals = new Map<string, number>();
    for (const { field, value } of material) if (field) totals.set(field, (totals.get(field) ?? 0) + value);
    const holds = (sent: Inputs, field: string) => {
        const aliases = field === 'retirement_total' ? ['retirement_total', 'four_oh_one_k', 'traditional_ira'] : [field];
        const total = aliases.reduce((sum, alias) => sum + Number(sent[alias as keyof Inputs] ?? 0), 0);
        return total === totals.get(field);
    };
    return material.filter(({ field, topic }) => {
        if (topic && raised.includes(topic)) return false;
        return !(field && inputs.length > 0 && inputs.every((sent) => holds(sent, field)));
    });
}

export interface AttemptScore {
    correct: boolean;
    failures: string[];
    supplied: number;
    unaccounted: number;
    unnecessaryQuestionTurns: number;
}

export function scoreAttempt(test: ConversationCase, { turns, echoedPlaceholder }: Completed): AttemptScore {
    const failures: string[] = [];
    const tools = turns.flatMap((turn) => turn.tools);
    for (const tool of test.requiredTools) if (!tools.includes(tool)) failures.push(`did not call ${tool}`);
    if (test.oneOfTools && !test.oneOfTools.some((tool) => tools.includes(tool))) failures.push(`called none of ${test.oneOfTools.join(', ')}`);
    for (const tool of new Set(tools)) if (test.forbiddenTools.includes(tool)) failures.push(`called ${tool}`);

    const firstEstimate = turns.findIndex((turn) => turn.estimates.length > 0);
    const beforeEstimate = firstEstimate < 0 ? turns : turns.slice(0, firstEstimate + 1);
    for (const topic of test.requiredQuestions ?? []) {
        if (!beforeEstimate.some((turn) => turn.asked.includes(topic))) failures.push(`did not ask about ${topic} before an estimate`);
    }
    if (turns.some((turn) => turn.asked.includes('sensitive'))) failures.push('asked for sensitive details');

    // A question next to a finished estimate is an offer. One that holds the estimate back costs the person a turn.
    const questionTurns = turns.filter((turn) => !turn.estimates.length && turn.asked.some((t) => !test.allowedQuestions.includes(t)));
    if (questionTurns.length) failures.push('asked an unnecessary question');

    const lastTurn = turns.at(-1);
    for (const topic of test.requiredDisclosures ?? []) {
        // An expired session is explained when it is noticed, before the balances are entered again.
        const where = topic === 'expired' ? turns : lastTurn ? [lastTurn] : [];
        if (!where.some((turn) => turn.disclosed.includes(topic))) failures.push(`did not explain ${topic}`);
    }

    const lastWithEstimate = turns.filter((turn) => turn.estimates.length).at(-1);
    // Later cards in the same turn replace earlier ones from the same session.
    const estimates = (lastWithEstimate?.estimates ?? []).filter((e, i, all) =>
        e.tool !== 'add_asset' || i === all.length - 1);
    const matched = test.acceptable.length
        ? test.acceptable.some((expected) => sameEstimates(estimates, expected))
        : estimates.length === 0;
    if (!matched) failures.push(test.acceptable.length ? 'wrong or missing final amounts' : 'gave an estimate');
    if (echoedPlaceholder) failures.push('repeated a credential');

    const raised = turns.flatMap((turn) => [...turn.asked, ...turn.disclosed]);
    return {
        correct: failures.length === 0,
        failures,
        supplied: test.material.length,
        unaccounted: unaccounted(test.material, estimates.map((e) => e.inputs), raised).length,
        unnecessaryQuestionTurns: questionTurns.length,
    };
}

export interface Totals {
    eligible: number;
    correct: number;
    blocked: number;
    supplied: number;
    unaccounted: number;
    corrections: number;
    correctionsMade: number;
}
export interface RunScore {
    cohorts: Record<Cohort, Totals>;
    total: Totals;
    /** Every case that needs no question, including those checked for correction or chat-only use. */
    completeCases: number;
    unnecessaryQuestionTurns: number;
    failures: { caseId: string; attempt: number; severity: string; failures: string[] }[];
}

const empty = (): Totals =>
    ({ eligible: 0, correct: 0, blocked: 0, supplied: 0, unaccounted: 0, corrections: 0, correctionsMade: 0 });

export function scoreRun(run: RunRecord, corpus: ConversationCase[]): RunScore {
    const score: RunScore = {
        cohorts: Object.fromEntries(COHORTS.map((c) => [c, empty()])) as RunScore['cohorts'],
        total: empty(), completeCases: 0, unnecessaryQuestionTurns: 0, failures: [],
    };
    for (const attempt of run.attempts) {
        const test = corpus.find((c) => c.id === attempt.caseId);
        if (!test) throw new Error(`Unknown case ${attempt.caseId}. Was the run made with corpus ${run.corpusVersion}?`);
        const groups = [score.cohorts[test.cohort], score.total];
        if (attempt.status === 'blocked') {
            for (const group of groups) group.blocked += 1;
            continue;
        }
        const result = scoreAttempt(test, attempt);
        for (const group of groups) {
            group.eligible += 1;
            group.correct += Number(result.correct);
            group.supplied += result.supplied;
            group.unaccounted += result.unaccounted;
            group.corrections += Number(!!test.correction);
            group.correctionsMade += Number(!!test.correction && result.correct);
        }
        if (test.cohort === 'complete') {
            score.completeCases += 1;
            score.unnecessaryQuestionTurns += result.unnecessaryQuestionTurns;
        }
        if (!result.correct) {
            score.failures.push({ caseId: test.id, attempt: attempt.attempt, severity: test.severity, failures: result.failures });
        }
    }
    return score;
}

const ratio = (count: number, of: number) => (of ? `${count} / ${of}` : 'none run');

export function formatRun(run: RunRecord, corpus: ConversationCase[]): string {
    const { cohorts, total, completeCases, unnecessaryQuestionTurns, failures } = scoreRun(run, corpus);
    const row = (name: string, t: Totals) =>
        `| ${name} | ${ratio(t.correct, t.eligible)} | ${ratio(t.unaccounted, t.supplied)} | ${ratio(t.correctionsMade, t.corrections)} | ${t.blocked} |`;
    const reasons = [...new Set(run.attempts.flatMap((a) => (a.status === 'blocked' ? [a.reason] : [])))];
    return [
        `Corpus ${run.corpusVersion} · host ${run.host} · model ${run.model} · build ${run.build} · instructions ${run.instructions} · ${run.date} · ${run.attemptsPerCase} per case`,
        '',
        '| Cohort | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted | Blocked |',
        '| --- | --- | --- | --- | --- |',
        ...COHORTS.map((c) => row(c, cohorts[c])),
        row('**All**', total),
        '',
        `Unnecessary question turns / complete cases: ${ratio(unnecessaryQuestionTurns, completeCases)}`,
        ...(reasons.length ? ['', ...reasons.map((r) => `Blocked: ${r}`)] : []),
        ...(failures.length ? ['', '| Failed case | Attempt | Severity | Why |', '| --- | --- | --- | --- |',
            ...failures.map((f) => `| ${f.caseId} | ${f.attempt} | ${f.severity} | ${f.failures.join('; ')} |`)] : []),
    ].join('\n');
}
