// AGPL-3.0-or-later
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MODELS } from '../../../web/supabase/functions/_shared/models.js';
import { retirementProblem } from './retirement.js';

const TODAY = new Date('2026-12-24');
const ANTHROPIC = `| API model name | Current state | Deprecated | Tentative retirement date |
| :---- | :---- | :---- | :---- |
| claude-haiku-5-5 | Active | N/A | Not sooner than October 7, 2027 |
| claude-haiku-4-5-20251001 | Active | N/A | Not sooner than October 15, 2026 |
| claude-mythos-preview | Deprecated | June 9, 2026 | To be announced |

| Retirement date | Deprecated model | Recommended replacement |
| ----- | ----- | ----- |
| November 30, 2026 | \`claude-sonnet-4-5-20250929\` | \`claude-sonnet-5-6\` |`;
const GOOGLE = `| Model | Release date | Shutdown date | Recommended replacement |
| --- | --- | --- | --- |
| \`gemini-3.8-flash\` | September 1, 2026 | No shutdown date announced | |
| \`gemini-3.1-flash-lite\` | May 7, 2026 | May 7, 2027 | \`gemini-3.8-flash\` |`;
const GOOGLE_HTML = `## Gemini 4 models
<table>
  <thead><tr><th>Model</th><th>Release date</th><th>Shutdown date</th><th>Recommended replacement</th></tr></thead>
  <tbody>
    <tr><td><code>gemini-helium</code></td><td>December 18, 2026</td><td>No shutdown date announced</td><td></td></tr>
    <tr>
      <td><code>gemini-old</code></td>
      <td>May 7, 2026</td><td>January 7, 2027</td><td><code>gemini-helium</code></td>
    </tr>
  </tbody>
</table>`;
const OPENAI = `| Shutdown date | Model / system | Status | Recommended replacement | Notice date |
| --- | --- | --- | --- | --- |
| 2027-01-14 | \`gpt-4o\`, \`gpt-4o-2024-08-06\` | Deprecated | \`gpt-6-luna\` | 2026-10-14 |`;

describe('model retirement check', () => {
    it.each([
        [ANTHROPIC, 'claude-haiku-5-5', true], [GOOGLE, 'gemini-3.8-flash', true], [GOOGLE_HTML, 'gemini-helium', true],
        // Recommended as a replacement, which is not a retirement.
        [OPENAI, 'gpt-6-luna', false],
        // More than 90 days away.
        [GOOGLE, 'gemini-3.1-flash-lite', true],
        // A name that is part of a longer one.
        [OPENAI, 'gpt-4', false],
    ])('accepts a current model', (page, model, listsActive) => {
        expect(retirementProblem(page, model, listsActive, TODAY)).toBeNull();
    });

    it.each([
        ['deprecated', OPENAI, 'gpt-4o', false, 'retirement date: 2027-01-14'],
        ['about to shut down', GOOGLE_HTML, 'gemini-old', true, 'January 7, 2027'],
        ['deprecated without a date', ANTHROPIC, 'claude-mythos-preview', true, 'To be announced'],
        ['already retired', ANTHROPIC, 'claude-sonnet-4-5-20250929', true, 'November 30, 2026'],
        ['past its earliest date', ANTHROPIC, 'claude-haiku-4-5-20251001', true, 'October 15, 2026'],
        ['missing from a complete list', GOOGLE, 'gemini-1', true, 'does not list'],
        ['on a page that changed', '<html>', 'gpt-6-luna', false, 'no table'],
    ])('reports a model that is %s', (_, page, model, listsActive, problem) => {
        expect(retirementProblem(page, model, listsActive, TODAY)).toContain(problem);
    });

    it('warns 90 days ahead', () => {
        expect(retirementProblem(GOOGLE, 'gemini-3.1-flash-lite', true, new Date('2027-02-10'))).toContain('May 7, 2027');
    });
});

describe('model names', () => {
    // These files cannot import the list, so check that they agree with it.
    it.each([
        ['AGENTS.md', Object.values(MODELS)],
        ['.github/workflows/conversation-evals.yml', [MODELS.anthropic, MODELS.openai]],
        ['apps/mcp-server/promptfooconfig.yaml', [MODELS.openai]],
        ['apps/mcp-server/evals/conversations/README.md', [MODELS.anthropic, MODELS.openai]],
    ])('%s uses the shared list', (file, expected) => {
        const text = fs.readFileSync(new URL(`../../../../${file}`, import.meta.url), 'utf8');
        const found = text.match(/\b(?:gpt-\d[\w.-]*\w|claude-(?:haiku|sonnet|opus|fable)-[\w-]*\w|gemini-\w[\w.-]*\w)/g);
        expect([...new Set(found)].sort()).toEqual([...expected].sort());
    });
});
