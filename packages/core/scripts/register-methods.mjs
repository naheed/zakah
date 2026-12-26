/**
 * Writes src/config/methods.generated.ts from the method files and the release list, so that
 * adding a method is adding a file. `npm run build` runs it. A test checks that its result is committed.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { fileURLToPath } from 'node:url';

const config = new URL('../src/config/', import.meta.url);
export const OUTPUT = new URL('methods.generated.ts', config);

export function generate(
    files = readdirSync(new URL('methods/', config)).filter(file => file.endsWith('.json')).map(file => file.slice(0, -'.json'.length)),
    releases = JSON.parse(readFileSync(new URL('releases.json', config), 'utf8')),
) {
    const { default: defaultMethod, ...products } = releases;
    const released = [...new Set(Object.values(products).flat())];
    for (const [product, methods] of Object.entries(products)) {
        if (new Set(methods).size !== methods.length) throw new Error(`releases.json lists a method twice for ${product}`);
        if (!methods.includes(defaultMethod)) throw new Error(`releases.json has the default method "${defaultMethod}", but does not offer it on ${product}`);
    }
    for (const id of released) {
        if (!/^[a-z][a-z0-9_]*$/.test(id)) throw new Error(`"${id}" can't be a method's id. Use lowercase letters, digits and _`);
        if (!files.includes(id)) throw new Error(`releases.json lists "${id}", but there is no methods/${id}.json`);
    }
    const list = ids => `[${ids.map(id => `'${id}'`).join(', ')}]`;
    return `// Written by scripts/register-methods.mjs from methods/*.json and releases.json. Don't edit it: run \`npm run build\` in packages/core.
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

if (argv[1] === fileURLToPath(import.meta.url)) writeFileSync(OUTPUT, generate());
