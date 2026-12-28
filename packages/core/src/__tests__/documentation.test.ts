/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS } from '../config/index.js';
import releases from '../config/releases.json';
import { ZakatMethodologySchema } from '../config/schema.js';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const read = (path: string) => readFileSync(resolve(root, path), 'utf8');

/** Texts that explain a config, which the example in the specification leaves out */
const TEXTS = new Set(['description', 'scholarly_basis', 'tooltip', 'guidance', 'notes', 'reference', 'ui_label', 'ui_summary', 'scholar_url']);
const rulesOnly = (value: unknown): unknown => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).filter(([key]) => !TEXTS.has(key)).map(([key, child]) => [key, rulesOnly(child)]))
    : value;

describe('the documentation matches the code', () => {
    it('the example in the ZMCS specification is valid, and has the rules of the Hanafi preset', () => {
        const spec = read('apps/web/docs/ZMCS_SPECIFICATION.md');
        const example = JSON.parse(spec.split('## Example: The Rules of the Hanafi Preset')[1].match(/```json\n([\s\S]*?)```/)![1]);
        expect(ZakatMethodologySchema.safeParse(example).error).toBeUndefined();
        expect(rulesOnly(example)).toEqual(rulesOnly(ZAKAT_PRESETS.hanafi));
    });

    it.each(['apps/web/docs/ZMCS_SPECIFICATION.md', 'apps/web/docs/CONTRIBUTING_METHODOLOGY.md'])('%s lists every released method', (path) => {
        const text = read(path);
        for (const id of releases.website) expect(text, id).toMatch(new RegExp(`^\\| \\[?\`${id}\``, 'm'));
    });

    it('every link to a file in this repository works', () => {
        const files = execFileSync('git', ['ls-files', '*.md'], { cwd: root, encoding: 'utf8' }).trim().split('\n');
        const broken = files.filter((file) => existsSync(resolve(root, file))).flatMap((file) => {
            const text = read(file).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`(?!\])/g, '');
            return [...text.matchAll(/\]\(([^)\s]+)\)/g)]
                .map(([, link]) => link.split('#')[0])
                .filter((link) => link && !/^[a-z]+:/i.test(link) && !link.startsWith('/'))
                .filter((link) => !existsSync(resolve(root, dirname(file), decodeURIComponent(link))))
                .map((link) => `${file}: ${link}`);
        });
        expect(broken).toEqual([]);
    });
});
