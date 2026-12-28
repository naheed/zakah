/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { describe, expect, it } from 'vitest';
import { type Madhab, ZAKAT_PRESETS, defaultFormData, validateConfig } from '@zakatflow/core';
import { getMethodGuidance, getRuleText } from '../methodGuidance';
import { getPageRule } from '../pageRules';
import { ZMCS_DOCS } from '../zmcs-docs';

const PAGES = ['nisab', 'liquid-assets', 'investments', 'retirement', 'precious-metals', 'crypto', 'real-estate', 'business', 'debt-owed-to-you', 'trusts', 'liabilities'];

describe.each(Object.entries(ZAKAT_PRESETS))('the reasons in the %s config', (_id, config) => {
    it.each(PAGES)('%s', (page) => {
        const { guidance } = getRuleText(config, page);
        expect(guidance).toBeDefined();
        // A rate or an age belongs in the rule, or the two can disagree. "401(k)" is a name.
        expect(guidance!.why.replace(/401\(k\)/g, '')).not.toMatch(/\d/);
        // The website, the report and the chat apps can all show plain text
        expect(guidance!.why).not.toMatch(/https?:|[<>*[\]]/);
    });
});

it('a new method needs no reasons, and one that has them shows its own', () => {
    const { hanafi } = ZAKAT_PRESETS;
    const guidance = { why: 'A reason.', basis: 'our_reading' as const };
    ZAKAT_PRESETS.new_method = { ...hanafi, assets: { ...hanafi.assets, crypto: { ...hanafi.assets.crypto, guidance }, cash: { ...hanafi.assets.cash, guidance: undefined } } };
    try {
        const data = { ...defaultFormData, madhab: 'new_method' as Madhab };
        expect(validateConfig(ZAKAT_PRESETS.new_method).errors).toEqual([]);
        expect(getMethodGuidance('crypto', data)).toEqual(guidance);
        expect(getMethodGuidance('liquid-assets', data)).toBeUndefined();
        expect(getPageRule('liquid-assets', data)).not.toBe('');
    } finally {
        delete ZAKAT_PRESETS.new_method;
    }
});

it('the reason for US retirement accounts is not given for a UK pension', () => {
    expect(getMethodGuidance('retirement', { ...defaultFormData, madhab: 'hanafi', currency: 'GBP' })).toBeUndefined();
    expect(getMethodGuidance('retirement', { ...defaultFormData, madhab: 'uk_nzf', currency: 'GBP' })).toBeDefined();
});

it('the schema reference lists guidance exactly where the presets hold it', () => {
    const held = (node: object, path: string[] = []): string[] => Object.entries(node).flatMap(([key, value]) =>
        key === 'guidance' ? [[...path, key].join('.')] : value && typeof value === 'object' ? held(value, [...path, key]) : []);
    const documented = ZMCS_DOCS.flatMap(({ fields }) => fields.map(({ path }) => path)).filter(path => path.endsWith('.guidance'));
    expect(documented.sort()).toEqual(held(ZAKAT_PRESETS.bradford).sort());
});

/** A text that is chosen by the id of a method has to be written again for every new one. */
it('no content of the website is keyed by a method', () => {
    const files = import.meta.glob<string>('../*.ts', { query: '?raw', import: 'default', eager: true });
    const key = new RegExp(`^\\s*(id: )?['"]?(${Object.keys(ZAKAT_PRESETS).join('|')})['"]?\\s*[:,]`, 'm');
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(Object.keys(files).filter(file => key.test(files[file]))).toEqual([]);
});
