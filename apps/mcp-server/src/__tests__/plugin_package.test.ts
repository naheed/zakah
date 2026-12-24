import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const BUILD_ZIP_SCRIPT = path.join(REPO_ROOT, 'apps/openai-plugin/scripts/build-zip.mjs');
const REVIEW_MATERIALS_PATH = path.join(REPO_ROOT, 'apps/openai-plugin/REVIEW_MATERIALS.md');

describe('OpenAI plugin submission package', () => {
    it('passes all OpenAI manifest, asset, MCP, and skill validation rules', () => {
        const output = execFileSync('node', [BUILD_ZIP_SCRIPT, '--validate-only'], {
            cwd: REPO_ROOT,
            encoding: 'utf-8',
        });
        expect(output).toContain('PASSED');
    });

    it('uses the same review prompts in plugin.json and REVIEW_MATERIALS.md', () => {
        const manifest = JSON.parse(
            fs.readFileSync(path.join(REPO_ROOT, 'apps/openai-plugin/package/plugin.json'), 'utf-8')
        );
        const { positive, negative } = manifest.extensions['com.openai'].review.test_cases;
        const documented = [...fs.readFileSync(REVIEW_MATERIALS_PATH, 'utf-8').matchAll(/^- \*\*Prompt:\*\* `(.+)`$/gm)]
            .map((match) => match[1]);
        expect([...positive, ...negative].map((testCase: { prompt: string }) => testCase.prompt)).toEqual(documented);
    });

    it('documents annotation justifications for every exposed MCP tool', async () => {
        const server = createApp().listen(0);
        await new Promise((resolve) => server.once('listening', resolve));
        const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        const client = new Client({ name: 'plugin-audit-test', version: '1.0.0' });

        try {
            await client.connect(new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`)));
            const { tools } = await client.listTools();
            const reviewMd = fs.readFileSync(REVIEW_MATERIALS_PATH, 'utf-8');

            for (const tool of tools) {
                expect(
                    reviewMd,
                    `REVIEW_MATERIALS.md should document tool '${tool.name}'`
                ).toContain(`| \`${tool.name}\` |`);
            }
        } finally {
            await client.close();
            server.close();
        }
    });
});
