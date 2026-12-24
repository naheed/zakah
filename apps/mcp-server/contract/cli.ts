// AGPL-3.0-or-later
// npm run contract -- write                Record this checkout's tools as the released ones.
// npm run contract -- release <file>       Check a release against the released.json it replaces.
// npm run contract -- live [endpoint]      Show what a running server has, compared with this checkout.
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { findReleaseProblems } from './compat.js';
import { currentContract, readContract, RELEASED_PATH } from './read.js';

const [command, argument] = process.argv.slice(2);

function report(problems: string[], success: string) {
    if (problems.length === 0) return console.log(success);
    console.error(problems.map((problem) => `- ${problem}`).join('\n'));
    process.exitCode = 1;
}

if (command === 'write') {
    const contract = await currentContract();
    fs.writeFileSync(RELEASED_PATH, `${JSON.stringify(contract, null, 1)}\n`);
    console.log(`Recorded ${contract.tools.length} tools as version ${contract.version}.`);
} else if (command === 'release' && argument) {
    const next = await currentContract();
    const problems = findReleaseProblems(readContract(argument), next);
    if (!isDeepStrictEqual(readContract(), next)) {
        problems.push('contract/released.json is out of date. Run: npm run contract -- write');
    }
    report(problems, `Version ${next.version} can be released.`);
} else if (command === 'live') {
    const endpoint = argument ?? 'https://mcp.zakatflow.org/mcp';
    const [live, local] = [await currentContract(endpoint), await currentContract()];
    console.log(`${endpoint} reports version ${live.version}. This checkout is ${local.version}.`);
    const problems = live.version === local.version ? [] : ['The versions differ.'];
    if (!isDeepStrictEqual({ ...live, version: '' }, { ...local, version: '' })) problems.push('The tools differ.');
    report(problems, 'The tools match.');
} else {
    console.error('Usage: npm run contract -- write | release <file> | live [endpoint]');
    process.exitCode = 1;
}
