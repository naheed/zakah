/**
 * Writes src/config/methods.generated.ts and countries.generated.ts from the method files, the country
 * files and the release list, so that adding one is adding a file. The function that loads the day's gold
 * and silver prices also gets its list of currencies here. `npm run build` runs it. Tests check that the
 * results are committed. The functions that count usage get the ids here, so that they never store other text.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

const config = new URL('../src/config/', import.meta.url);
export const OUTPUT = new URL('methods.generated.ts', config);
export const COUNTRIES_OUTPUT = new URL('countries.generated.ts', config);
/** Edge functions have two copies, and can't import from this package. */
const inFunctions = file => ['supabase', 'apps/web/supabase'].map(folder => new URL(`../../../${folder}/functions/${file}`, import.meta.url));
export const CURRENCIES_OUTPUTS = inFunctions('fetch-daily-nisab/currencies.generated.ts');
export const IDS_OUTPUTS = inFunctions('_shared/releases.generated.ts');

const NOTE = "Don't edit it: run `npm run build` in packages/core.";
const list = ids => `[${ids.map(id => `'${id}'`).join(', ')}]`;
const listFiles = folder => readdirSync(new URL(folder, config)).filter(file => file.endsWith('.json')).map(file => file.slice(0, -'.json'.length));
const readJson = file => JSON.parse(readFileSync(new URL(file, config), 'utf8'));

export function generate(files = listFiles('methods/'), releases = readJson('releases.json')) {
    const { default: defaultMethod, countries: _countries, ...products } = releases;
    const released = [...new Set(Object.values(products).flat())];
    for (const [product, methods] of Object.entries(products)) {
        if (new Set(methods).size !== methods.length) throw new Error(`releases.json lists a method twice for ${product}`);
        if (!methods.includes(defaultMethod)) throw new Error(`releases.json has the default method "${defaultMethod}", but does not offer it on ${product}`);
    }
    for (const id of released) {
        if (!/^[a-z][a-z0-9_]*$/.test(id)) throw new Error(`"${id}" can't be a method's id. Use lowercase letters, digits and _`);
        if (!files.includes(id)) throw new Error(`releases.json lists "${id}", but there is no methods/${id}.json`);
    }
    return `// Written by scripts/register-methods.mjs from methods/*.json and releases.json. ${NOTE}
${released.map(id => `import ${id} from './methods/${id}.json';`).join('\n')}

/** The methods that at least one product offers. A method file that is not on a release list is left out. */
export const METHOD_IDS = ${list(released)} as const;

export const METHOD_FILES: Record<(typeof METHOD_IDS)[number], unknown> = { ${released.join(', ')} };

/** The method for people who have not chosen one */
export const DEFAULT_METHOD = '${defaultMethod}';

/** The methods that each product offers, in the order they are listed */
export const RELEASES = {
${Object.entries(products).map(([product, methods]) => `    ${product}: ${list(methods)},`).join('\n')}
} as const;
`;
}

export function generateCountries(files = listFiles('countries/'), { countries } = readJson('releases.json')) {
    const { default: defaultCountry, website, chat_apps: chatApps = [] } = countries;
    if (new Set(website).size !== website.length) throw new Error('releases.json lists a country twice');
    if (!website.includes(defaultCountry)) throw new Error(`releases.json has the default country "${defaultCountry}", but does not offer it`);
    for (const id of website) {
        if (!/^[a-z]{2}$/.test(id)) throw new Error(`"${id}" can't be a country's id. Use its two-letter ISO 3166 code in lowercase`);
        if (!files.includes(id)) throw new Error(`releases.json lists "${id}", but there is no countries/${id}.json`);
    }
    // The engine only knows the website's countries, and a report from a chat app opens there
    for (const id of chatApps) if (!website.includes(id)) throw new Error(`releases.json offers "${id}" in the chat apps, but not on the website`);
    // Some codes, such as "in" and "do", are reserved words
    return `// Written by scripts/register-methods.mjs from countries/*.json and releases.json. ${NOTE}
${website.map(id => `import country_${id} from './countries/${id}.json';`).join('\n')}

/** The countries that the website offers, in the order they are listed */
export const COUNTRY_FILES: unknown[] = [${website.map(id => `country_${id}`).join(', ')}];

/** The country for people who have not chosen one */
export const DEFAULT_COUNTRY_FILE: unknown = country_${defaultCountry};

/** The countries whose currency and accounts the chat apps take, by ISO 3166 code */
export const CHAT_APP_COUNTRIES: string[] = ${list(chatApps.map(id => id.toUpperCase()))};
`;
}

export function generateCurrencies(countries = readJson('releases.json').countries.website.map(id => readJson(`countries/${id}.json`))) {
    const currencies = [...new Set(countries.map(({ currency }) => currency.code))].filter(code => code !== 'USD');
    return `// Written by packages/core/scripts/register-methods.mjs from the country files. ${NOTE}
/** The currencies that need their own gold and silver prices, beside dollars */
export const OTHER_CURRENCIES: string[] = ${JSON.stringify(currencies)};
`;
}

export function generateIds(releases = readJson('releases.json')) {
    const { default: _default, countries, ...products } = releases;
    return `// Written by packages/core/scripts/register-methods.mjs from releases.json. ${NOTE}
/** The methods and countries that may be counted. Anything else is counted as "other". */
export const METHOD_IDS: string[] = ${JSON.stringify([...new Set(Object.values(products).flat())])};
export const COUNTRY_IDS: string[] = ${JSON.stringify(countries.website)};
`;
}

if (argv[1] === fileURLToPath(import.meta.url)) {
    writeFileSync(OUTPUT, generate());
    writeFileSync(COUNTRIES_OUTPUT, generateCountries());
    // The Docker build has no edge functions
    const write = (outputs, text) => outputs.filter(output => existsSync(new URL('.', output))).forEach(output => writeFileSync(output, text));
    write(CURRENCIES_OUTPUTS, generateCurrencies());
    write(IDS_OUTPUTS, generateIds());
}
