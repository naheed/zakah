import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- a plain script without types
import { OUTPUT, generate } from '../../scripts/register-methods.mjs';
import { DEFAULT_CONFIG, DEFAULT_METHOD, RELEASES, ZAKAT_PRESETS, findUnknownFields, validateConfig } from '../index';

const FOLDER = new URL('../config/methods/', import.meta.url);
const FILES = readdirSync(FOLDER);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, FOLDER), 'utf8'));

/** Every file is checked, also a method that no product offers yet. */
describe.each(FILES)('%s', (file) => {
    it('is a method file that fits the schema, with no field the schema does not know', () => {
        expect(file).toMatch(/^[a-z][a-z0-9_]*\.json$/);
        expect(validateConfig(read(file)).errors).toEqual([]);
        expect(findUnknownFields(read(file))).toEqual([]);
    });

    it('is written like the others, so that a change shows as only that change', () => {
        expect(readFileSync(new URL(file, FOLDER), 'utf8')).toBe(`${JSON.stringify(read(file), null, 2)}\n`);
    });
});

it.each(Object.entries(ZAKAT_PRESETS))('%s says whose rulings it follows, so that people find it in the right list', (_id, { meta }) => {
    expect(meta.follows).toBeDefined();
});

it('no two methods have the same id or name', () => {
    for (const field of ['id', 'name'] as const) expect(new Set(FILES.map(file => read(file).meta[field])).size).toBe(FILES.length);
});

describe('the release list', () => {
    it('is in the generated code. If this fails, run `npm run build -w packages/core` and commit the result', () => {
        expect(readFileSync(OUTPUT, 'utf8')).toBe(generate());
    });

    it('offers what the files say', () => {
        for (const id of new Set(Object.values(RELEASES).flat())) expect(ZAKAT_PRESETS[id]).toEqual(read(`${id}.json`));
        expect(Object.keys(ZAKAT_PRESETS).sort()).toEqual([...new Set(Object.values(RELEASES).flat())].sort());
        expect(DEFAULT_CONFIG).toBe(ZAKAT_PRESETS[DEFAULT_METHOD]);
    });

    it('takes a new method from its file and its entry alone, and leaves out one that is not listed', () => {
        const code = generate(['one', 'two', 'draft'], { default: 'one', website: ['two', 'one'], chat_apps: ['one'] });
        expect(code).toContain("import two from './methods/two.json';");
        expect(code).toContain("website: ['two', 'one'],");
        expect(code).not.toContain('draft');
    });

    it.each([
        ['a method without a file', ['one'], { default: 'one', website: ['one', 'two'] }, /no methods\/two\.json/],
        ['a default that a product does not offer', ['one', 'two'], { default: 'one', website: ['two'] }, /does not offer it on website/],
        ['a method listed twice', ['one'], { default: 'one', website: ['one', 'one'] }, /twice/],
        ['an id that is not a name', ['one', 'a-b'], { default: 'one', website: ['one', 'a-b'] }, /can't be a method's id/],
    ])('refuses %s', (_case, files, releases, error) => {
        expect(() => generate(files, releases)).toThrow(error);
    });
});

it('a misspelled field is found', () => {
    const config = structuredClone(ZAKAT_PRESETS.hanafi) as { assets: { retirement: object } };
    Object.assign(config.assets.retirement, { penalty_free_ages: 55 });
    expect(validateConfig(config).isValid).toBe(true);
    expect(findUnknownFields(config)).toEqual(['assets.retirement.penalty_free_ages']);
});
