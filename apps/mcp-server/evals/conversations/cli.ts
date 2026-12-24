// AGPL-3.0-or-later
// See README.md in this folder for how to use it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { openAiModel, runConversation } from './agent.js';
import { CORPUS, CORPUS_VERSION } from './corpus.js';
import { parserCases, parserGaps } from './parser.js';
import { formatRun } from './score.js';
import { connectServer } from './server.js';
import type { Attempt, RunRecord } from './types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '../../../openai-plugin/package/skills/zakat-calculator/SKILL.md');
const PARALLEL = 4;

const { positionals: [command, file], values } = parseArgs({
    allowPositionals: true,
    options: {
        model: { type: 'string' }, instructions: { type: 'string', default: 'packaged' },
        attempts: { type: 'string', default: '3' }, case: { type: 'string', multiple: true },
    },
});

async function parserReport() {
    const server = await connectServer();
    let supplied = 0;
    let missed = 0;
    const lines: string[] = [];
    for (const test of parserCases(CORPUS)) {
        const gaps = parserGaps(test, await server.call('parse_blob_input', { blob: test.opening }));
        supplied += test.material.length;
        missed += gaps.length;
        if (gaps.length) lines.push(`| ${test.id} | ${gaps.length} / ${test.material.length} | ${gaps.map((v) => v.toLocaleString('en-US')).join(', ')} |`);
    }
    await server.close();
    console.log([
        `Unaccounted / supplied amounts: ${missed} / ${supplied} in ${parserCases(CORPUS).length} messages`, '',
        '| Case | Unaccounted / supplied | Amounts |', '| --- | --- | --- |', ...lines,
    ].join('\n'));
}

async function run() {
    const { model } = values;
    const instructions = values.instructions === 'server_only' ? 'server_only' : 'packaged';
    const attemptsPerCase = Number(values.attempts);
    if (!model) throw new Error('Name the model with --model.');
    if (!Number.isInteger(attemptsPerCase) || attemptsPerCase < 1) throw new Error('--attempts must be a whole number above 0.');
    const cases = values.case ? CORPUS.filter((c) => values.case!.includes(c.id)) : CORPUS;
    if (!cases.length) throw new Error('No case matches --case.');

    const server = await connectServer();
    const guidance = instructions === 'packaged'
        ? `${server.instructions}\n\n${fs.readFileSync(SKILL, 'utf8').replace(/^---[\s\S]*?---\s*/, '')}` : server.instructions;
    await server.close();

    const key = process.env.OPENAI_API_KEY;
    const ask = key ? openAiModel(model, key, process.env.OPENAI_BASE_URL) : null;
    const queue = cases.flatMap((test) => Array.from({ length: attemptsPerCase }, (_, i) => ({ test, attempt: i + 1 })));
    const attempts: Attempt[] = [];
    // Expiring a session clears every session in this process, so those cases run alone at the end.
    const expires = ({ test }: (typeof queue)[number]) => !!test.sessionSteps || test.cohort === 'expired';
    const work = async (jobs: typeof queue) => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
            const { test, attempt } = job;
            try {
                attempts.push(ask ? await runConversation(test, attempt, guidance, ask)
                    : { caseId: test.id, attempt, status: 'blocked', reason: 'OPENAI_API_KEY is not set' });
            } catch (error) {
                attempts.push({ caseId: test.id, attempt, status: 'blocked', reason: (error as Error).message });
            }
        }
    };
    const together = queue.filter((job) => !expires(job));
    await Promise.all(Array.from({ length: PARALLEL }, () => work(together)));
    await work(queue.filter(expires));

    const git = (...args: string[]) => execFileSync('git', args, { cwd: HERE, encoding: 'utf8' }).trim();
    const record: RunRecord = {
        corpusVersion: CORPUS_VERSION, host: 'api', model, instructions,
        build: git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') ? '+changes' : ''),
        date: new Date().toISOString().slice(0, 10), attemptsPerCase,
        attempts: attempts.sort((a, b) => a.caseId.localeCompare(b.caseId) || a.attempt - b.attempt),
    };
    fs.mkdirSync(path.join(HERE, 'runs'), { recursive: true });
    const out = path.join(HERE, 'runs', `${record.date}-${model.replace(/[^\w.-]/g, '_')}-${instructions}.json`);
    fs.writeFileSync(out, `${JSON.stringify(record, null, 1)}\n`);
    console.log(`${formatRun(record, CORPUS)}\n\nSaved ${path.relative(process.cwd(), out)}`);
    if (attempts.every((a) => a.status === 'blocked')) process.exitCode = 1;
}

if (command === 'parser') await parserReport();
else if (command === 'run') await run();
else if (command === 'score' && file) console.log(formatRun(JSON.parse(fs.readFileSync(file, 'utf8')), CORPUS));
else {
    console.error('Usage: npm run eval:conversations -- <parser | run --model NAME | score FILE>');
    process.exitCode = 1;
}
