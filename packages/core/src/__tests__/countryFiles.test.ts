import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error -- a plain script without types
import { COUNTRIES_OUTPUT, CURRENCIES_OUTPUTS, IDS_OUTPUTS, generateCountries, generateCurrencies, generateIds } from '../../scripts/register-methods.mjs';
import {
    COUNTRIES, type Country, CountrySchema, DEFAULT_COUNTRY, RELEASES, ZAKAT_PRESETS, answerAge, applyLaw, calculateZakat, defaultFormData,
    findAccountByName, getAccountKey, getCountry, getRetirementAge,
} from '../index';
import { BORDURIA } from './madeUpCountry';

const FOLDER = new URL('../config/countries/', import.meta.url);
const FILES = readdirSync(FOLDER);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, FOLDER), 'utf8')) as Country;
const parse = (country: unknown) => CountrySchema.safeParse(country).error?.issues.map(({ path, message }) => `${path.join('.')}: ${message}`) ?? [];

/** Every file is checked, also a country that is not offered yet. */
describe.each(FILES)('%s', (file) => {
    const country = read(file);

    it('fits the schema, which refuses unknown fields', () => {
        expect(parse(country)).toEqual([]);
        expect(file).toBe(`${country.meta.code.toLowerCase()}.json`);
    });

    it('is written like the others, so that a change shows as only that change', () => {
        expect(readFileSync(new URL(file, FOLDER), 'utf8')).toBe(`${JSON.stringify(country, null, 2)}\n`);
    });

    it('suggests a method that the website offers', () => {
        if (country.suggested_method) expect(RELEASES.website).toContain(country.suggested_method.id);
    });
});

it('no two accounts share a name, a place on the form or an id', () => {
    const accounts = FILES.map(read).flatMap(country => country.retirement.accounts.map(account => ({ ...account, key: getAccountKey(country, account) })));
    const areUnique = (values: unknown[]) => expect(new Set(values).size).toBe(values.length);
    areUnique(accounts.map(({ name }) => name));
    areUnique(accounts.map(({ key }) => key));
    areUnique(accounts.filter(({ field }) => field && field !== 'pensionFunds').map(({ field }) => field));
});

describe('the release list', () => {
    it('is in the generated files. If this fails, run `npm run build -w packages/core` and commit the result', () => {
        expect(readFileSync(COUNTRIES_OUTPUT, 'utf8')).toBe(generateCountries());
        for (const output of CURRENCIES_OUTPUTS.filter(existsSync)) expect(readFileSync(output, 'utf8')).toBe(generateCurrencies());
        for (const output of IDS_OUTPUTS.filter(existsSync)) expect(readFileSync(output, 'utf8')).toBe(generateIds());
    });

    it('offers what the files say, with a default that has a law', () => {
        for (const country of COUNTRIES) expect(country).toEqual(read(`${country.meta.code.toLowerCase()}.json`));
        expect(COUNTRIES).toContain(DEFAULT_COUNTRY);
        expect(DEFAULT_COUNTRY.retirement.law).toBeDefined();
    });

    it('asks for prices once for each currency', () => {
        const currencies = ['USD', 'EUR', 'EUR', 'GBP'].map(code => ({ currency: { code } }));
        expect(generateCurrencies(currencies)).toContain('["EUR","GBP"]');
    });

    it.each([
        ['a country without a file', ['us'], { default: 'us', website: ['us', 'gb'] }, /no countries\/gb\.json/],
        ['a default that is not offered', ['us', 'gb'], { default: 'us', website: ['gb'] }, /does not offer it/],
        ['a country that only the chat apps offer', ['us', 'gb'], { default: 'us', website: ['us'], chat_apps: ['us', 'gb'] }, /not on the website/],
        ['a country listed twice', ['us'], { default: 'us', website: ['us', 'us'] }, /twice/],
        ['an id that is not a code', ['usa'], { default: 'usa', website: ['usa'] }, /can't be a country's id/],
    ])('refuses %s', (_case, files, countries, error) => {
        expect(() => generateCountries(files, { countries })).toThrow(error);
    });
});

describe('the schema', () => {
    const us = () => structuredClone(DEFAULT_COUNTRY);

    it('needs the law of accounts that open at an age, with a source', () => {
        const noLaw = us();
        delete noLaw.retirement.law;
        expect(parse(noLaw)).toEqual([expect.stringMatching(/^retirement\.law: "401k" needs the law/)]);
        const noSource = us();
        delete noSource.meta.sources;
        expect(parse(noSource)).toEqual([expect.stringMatching(/^meta\.sources/)]);
    });

    it('finds a misspelled field', () => {
        expect(parse({ ...us(), curency: {} })).toEqual([expect.stringMatching(/curency/)]);
    });
});

describe('getCountry', () => {
    it('goes by the country, and by the currency for an older report', () => {
        expect(getCountry({ currency: 'GBP' }).meta.code).toBe('GB');
        expect(getCountry({ currency: 'GBP', country: 'GB' }).meta.code).toBe('GB');
        expect(getCountry({ currency: 'GBP', country: 'US' }).meta.code).toBe('GB');
        expect(getCountry({ currency: 'XXX' })).toBe(DEFAULT_COUNTRY);
    });
});

describe('applyLaw', () => {
    it('fills in only what a rule needs, and a methodology with its own number keeps it', () => {
        expect(applyLaw(ZAKAT_PRESETS.bradford).assets.retirement).toMatchObject({ exemption_age: 59.5, separation_age: 55, penalty_rate: 0.1 });
        expect(applyLaw(ZAKAT_PRESETS.amja).assets.retirement).not.toHaveProperty('exemption_age');
        expect(applyLaw(ZAKAT_PRESETS.hanafi)).toBe(ZAKAT_PRESETS.hanafi);
        const own = structuredClone(ZAKAT_PRESETS.bradford);
        own.assets.retirement.exemption_age = 65;
        expect(applyLaw(own).assets.retirement.exemption_age).toBe(65);
    });
});

describe('a country that is only a file', () => {
    afterEach(() => { if (COUNTRIES.includes(BORDURIA)) COUNTRIES.splice(COUNTRIES.indexOf(BORDURIA), 1); });
    const total = (madhab: keyof typeof ZAKAT_PRESETS, updates: object = {}) => {
        if (!COUNTRIES.includes(BORDURIA)) COUNTRIES.push(BORDURIA);
        const countryAccounts = { bo_state_fund: 10_000, bo_savers_plan: 1_000 };
        return calculateZakat({ ...defaultFormData, country: 'BO', currency: 'BOB', madhab: madhab as 'bradford', countryAccounts, estimatedTaxRate: 0.2, ...updates });
    };

    it('fits the schema', () => expect(parse(BORDURIA)).toEqual([]));

    it('is counted by each method under its own law', () => {
        // Locked until 62, with nothing to take out before then
        expect(total('bradford').totalAssets).toBe(1_000);
        expect(total('bradford', { isOver59Half: true }).totalAssets).toBe(1_000);
        expect(total('bradford', { age: 62 }).totalAssets).toBeCloseTo(4_000);
        expect(total('amja').totalAssets).toBe(1_000);
        expect(total('amja', { age: 62 }).totalAssets).toBeCloseTo(9_000);
        expect(total('hanafi').totalAssets).toBe(11_000);
    });

    it('does not change the law of accounts elsewhere', () => {
        expect(total('bradford', { isOver59Half: true, traditionalIRABalance: 1_000 }).totalAssets).toBeCloseTo(1_300);
        expect(findAccountByName('State fund')?.country).toBe(BORDURIA);
    });
});

describe('answerAge', () => {
    const answer = (data: object, age: number, isOver: boolean) => {
        const form = { ...defaultFormData, ...data };
        return getRetirementAge({ ...form, ...answerAge(form, age, isOver) });
    };

    it.each([55, 59.5, 62])('says which side of %d the person is on, and can be taken back', (age) => {
        expect(answer({}, age, true)).toBeGreaterThanOrEqual(age);
        expect(answer({ age: 70, isOver59Half: age <= 59.5 }, age, false)).toBeLessThan(age);
    });

    it('keeps an answer about a lower age', () => {
        expect(answer({ isOver59Half: true, age: 62 }, 62, false)).toBe(59.5);
    });
});

it('the code names no country', () => {
    const files = ['apps/web/src', 'packages/core/src', 'apps/mcp-server/src'].flatMap(folder => {
        const root = new URL(`../../../../${folder}/`, import.meta.url);
        return (readdirSync(root, { recursive: true }) as string[])
            .filter(file => /\.tsx?$/.test(file) && !/test|evals|\.generated\.|e2e/.test(file))
            .map(file => [`${folder}/${file}`, readFileSync(new URL(file, root), 'utf8')]);
    });
    expect(files.length).toBeGreaterThan(200);
    const codes = COUNTRIES.flatMap(({ meta, currency }) => currency.code === 'USD' ? [meta.code] : [meta.code, currency.code]);
    // The reader of typed text knows many currencies, also ones of countries that have no file
    const named = files.filter(([file, code]) => !file.endsWith('tools/extract_amounts.ts') && new RegExp(`['"\`](${codes.join('|')})['"\`]`).test(code));
    expect(named.map(([file]) => file)).toEqual([]);
});
