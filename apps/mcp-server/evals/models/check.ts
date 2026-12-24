// AGPL-3.0-or-later
// Fails when a model that ZakatFlow uses is retired or about to be. Run: npm run check:models -w apps/mcp-server
import { MODELS } from '../../../web/supabase/functions/_shared/models.js';
import { PAGES, retirementProblem, type Provider } from './retirement.js';

let failed = false;
for (const provider of Object.keys(MODELS) as Provider[]) {
    const { url, listsActive } = PAGES[provider];
    let problem: string | null;
    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
        problem = response.ok ? retirementProblem(await response.text(), MODELS[provider], listsActive)
            : `the page answered HTTP ${response.status}`;
    } catch (error) {
        problem = `the page could not be read (${(error as Error).message})`;
    }
    failed ||= !!problem;
    console.log(`${problem ? '❌' : '✅'} ${MODELS[provider]}: ${problem ?? 'no retirement within 90 days'} (${url})`);
}
if (failed) {
    console.log('\nChoose a replacement with the rubric in AGENTS.md, then change it in apps/web/supabase/functions/_shared/models.ts.');
    process.exitCode = 1;
}
