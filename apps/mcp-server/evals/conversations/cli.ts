// AGPL-3.0-or-later
// See README.md in this folder for how to use it.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { runConversation } from './agent.js';
import { claudeCli } from './claude-cli.js';
import { CORPUS, CORPUS_VERSION } from './corpus.js';
import { claude, openAi, type Chat, type StartChat } from './models.js';
import { parserCases, parserGaps } from './parser.js';
import { formatRun } from './score.js';
import { connectServer } from './server.js';
import type { Attempt, RunRecord } from './types.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '../../../openai-plugin/package/skills/zakat-calculator/SKILL.md');
const DEFAULT_PARALLEL = 4;
/** The cheapest models, which most users are likely to have. Every case, once in each instruction mode, costs about 5 cents. */
const DEFAULT_MODEL = 'gpt-6-luna';
const DEFAULT_CLAUDE_MODEL = 'claude-haiku-5-5';

const { positionals: [command, file], values } = parseArgs({
    allowPositionals: true,
    options: {
        model: { type: 'string' }, instructions: { type: 'string', default: 'packaged' },
        attempts: { type: 'string', default: '3' }, case: { type: 'string', multiple: true },
        parallel: { type: 'string', default: String(DEFAULT_PARALLEL) }, resume: { type: 'string' },
        'claude-cli': { type: 'boolean', default: false },
        'show-text': { type: 'boolean', default: false },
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
    const model = values.model ?? (values['claude-cli'] ? DEFAULT_CLAUDE_MODEL : DEFAULT_MODEL);
    const instructions = values.instructions === 'server_only' ? 'server_only' : 'packaged';
    const attemptsPerCase = Number(values.attempts);
    if (!Number.isInteger(attemptsPerCase) || attemptsPerCase < 1) throw new Error('--attempts must be a whole number above 0.');
    const cases = values.case ? CORPUS.filter((c) => values.case!.includes(c.id)) : CORPUS;
    if (!cases.length) throw new Error('No case matches --case.');

    const git = (...args: string[]) => execFileSync('git', args, { cwd: HERE, encoding: 'utf8' }).trim();
    const build = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain', '--untracked-files=no') ? '+changes' : '');

    const server = await connectServer();
    const guidance = instructions === 'packaged'
        ? `${server.instructions}\n\n${fs.readFileSync(SKILL, 'utf8').replace(/^---[\s\S]*?---\s*/, '')}` : server.instructions;
    await server.close();

    const used = { input: 0, cached: 0, output: 0 };
    const provider = model.startsWith('claude-')
        ? { key: 'ANTHROPIC_API_KEY', start: () => claude(model) }
        : { key: 'OPENAI_API_KEY', start: () => openAi(model, process.env.OPENAI_API_KEY!, process.env.OPENAI_BASE_URL) };
    const start = values['claude-cli'] ? claudeCli(model) : process.env[provider.key] ? provider.start() : null;
    const counted: StartChat | null = start && ((setup) => {
        const chat = start(setup);
        const count = async (reply: ReturnType<Chat['say']>) => {
            const { tokens } = await reply;
            if (tokens) for (const kind of ['input', 'cached', 'output'] as const) used[kind] += tokens[kind];
            return reply;
        };
        return {
            say: (text) => count(chat.say(text)), giveResults: (results) => count(chat.giveResults(results)),
            close: async () => chat.close?.(),
        };
    });
    // Resuming keeps what already ran and tries the blocked attempts again.
    const kept = values.resume
        ? (JSON.parse(fs.readFileSync(values.resume, 'utf8')) as RunRecord).attempts.filter((a) => a.status === 'completed') : [];
    const queue = cases.flatMap((test) => Array.from({ length: attemptsPerCase }, (_, i) => ({ test, attempt: i + 1 })))
        .filter(({ test, attempt }) => !kept.some((a) => a.caseId === test.id && a.attempt === attempt));
    const attempts: Attempt[] = [...kept];
    // Expiring a session clears every session in this process, so those cases run alone at the end.
    const expires = ({ test }: (typeof queue)[number]) => !!test.followUps?.some((step) => typeof step !== 'string');
    const work = async (jobs: typeof queue) => {
        for (let job = jobs.shift(); job; job = jobs.shift()) {
            const { test, attempt } = job;
            try {
                attempts.push(counted ? await runConversation(test, attempt, guidance, counted, values['show-text']
                    ? (user, reply, { tools, asked, disclosed }) => console.error(`\n[${test.id} #${attempt}] USER: ${user}\nTOOLS: ${tools}\nASKED: ${asked} | EXPLAINED: ${disclosed}\nASSISTANT: ${reply}`)
                    : undefined)
                    : { caseId: test.id, attempt, status: 'blocked', reason: `${provider.key} is not set` });
            } catch (error) {
                attempts.push({ caseId: test.id, attempt, status: 'blocked', reason: (error as Error).message });
            }
        }
    };
    const together = queue.filter((job) => !expires(job));
    await Promise.all(Array.from({ length: Number(values.parallel) }, () => work(together)));
    await work(queue.filter(expires));

    const host = values['claude-cli'] ? 'claude_cli' : 'api';
    const record: RunRecord = {
        corpusVersion: CORPUS_VERSION, host, model, instructions,
        build,
        date: new Date().toISOString().slice(0, 10), attemptsPerCase,
        attempts: attempts.sort((a, b) => a.caseId.localeCompare(b.caseId) || a.attempt - b.attempt),
    };
    fs.mkdirSync(path.join(HERE, 'runs'), { recursive: true });
    const out = path.join(HERE, 'runs', `${record.date}-${model.replace(/[^\w.-]/g, '_')}-${host === 'api' ? '' : `${host}-`}${instructions}.json`);
    fs.writeFileSync(out, `${JSON.stringify(record, null, 1)}\n`);
    console.log(`${formatRun(record, CORPUS)}\n\nTokens: ${used.input} in (${used.cached} cached), ${used.output} out\nSaved ${path.relative(process.cwd(), out)}`);
    if (attempts.every((a) => a.status === 'blocked')) process.exitCode = 1;
}

if (command === 'parser') await parserReport();
else if (command === 'run') await run();
else if (command === 'score' && file) console.log(formatRun(JSON.parse(fs.readFileSync(file, 'utf8')), CORPUS));
else {
    console.error('Usage: npm run eval:conversations -- <parser | run | score FILE>');
    process.exitCode = 1;
}
