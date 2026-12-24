// AGPL-3.0-or-later
// Compares the tools a released server offers with the tools in this checkout.
// Assistants keep using the tool details they last read or approved, so a new
// server has to keep accepting calls written for the old one.

export type JsonSchema = Record<string, unknown>;

export interface ToolContract {
    name: string;
    resourceUri?: string;
    annotations?: Record<string, unknown>;
    inputSchema: JsonSchema;
    outputSchema?: JsonSchema;
}

export interface Contract {
    version: string;
    resources: string[];
    tools: ToolContract[];
}

type Direction = 'input' | 'output';

const LOWER_BOUNDS = ['minimum', 'exclusiveMinimum', 'minLength', 'minItems'];
const UPPER_BOUNDS = ['maximum', 'exclusiveMaximum', 'maxLength', 'maxItems'];

const record = (value: unknown) => (value ?? {}) as Record<string, JsonSchema>;
const list = (value: unknown) => (value === undefined ? [] : Array.isArray(value) ? value : [value]) as unknown[];
const isSchema = (value: unknown): value is JsonSchema =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function types(schema: JsonSchema): string[] {
    const found = list(schema.type) as string[];
    // Every integer is a number.
    return found.includes('number') ? [...found, 'integer'] : found;
}

function allowedValues(schema: JsonSchema): unknown[] | undefined {
    if ('const' in schema) return [schema.const];
    return schema.enum as unknown[] | undefined;
}

/** Incompatible differences between two schemas, for the parts of JSON Schema that the tools use. */
function compareSchemas(before: JsonSchema, after: JsonSchema, direction: Direction, path: string): string[] {
    const options = (schema: JsonSchema) => (schema.anyOf ?? schema.oneOf) as JsonSchema[] | undefined;
    if (options(before) || options(after)) {
        const [from, to] = direction === 'input' ? [before, after] : [after, before];
        const targets = options(to) ?? [to];
        return (options(from) ?? [from]).flatMap((option, index) => {
            const fits = targets.some((target) => (direction === 'input'
                ? compareSchemas(option, target, direction, path)
                : compareSchemas(target, option, direction, path)).length === 0);
            return fits ? [] : [`${path}: alternative ${index + 1} is no longer compatible`];
        });
    }

    const problems: string[] = [];

    // Inputs may only accept more. Outputs may only promise the same types as before.
    const [narrow, wide] = direction === 'input' ? [before, after] : [after, before];
    if (types(wide).length > 0) {
        const extra = types(narrow).filter((type) => !types(wide).includes(type));
        if (extra.length > 0 || types(narrow).length === 0) {
            problems.push(`${path}: type changed from ${JSON.stringify(before.type)} to ${JSON.stringify(after.type)}`);
        }
    }

    if (direction === 'input') {
        const now = allowedValues(after);
        if (now) {
            const then = allowedValues(before);
            const lost = then?.filter((value) => !now.includes(value));
            if (!then) problems.push(`${path}: now accepts only a fixed list of values`);
            else if (lost!.length > 0) problems.push(`${path}: no longer accepts ${lost!.join(', ')}`);
        }
        for (const key of LOWER_BOUNDS) {
            if (after[key] !== undefined && !(Number(before[key]) >= Number(after[key]))) {
                problems.push(`${path}: ${key} is stricter`);
            }
        }
        for (const key of UPPER_BOUNDS) {
            if (after[key] !== undefined && !(Number(before[key]) <= Number(after[key]))) {
                problems.push(`${path}: ${key} is stricter`);
            }
        }
        for (const key of ['pattern', 'format', 'multipleOf']) {
            if (after[key] !== undefined && after[key] !== before[key]) problems.push(`${path}: ${key} changed`);
        }
    }

    const oldFields = record(before.properties);
    const newFields = record(after.properties);
    for (const [name, field] of Object.entries(oldFields)) {
        const next = newFields[name];
        if (!next) problems.push(`${path}.${name}: removed`);
        else problems.push(...compareSchemas(field, next, direction, `${path}.${name}`));
    }

    const oldRequired = list(before.required) as string[];
    const newRequired = list(after.required) as string[];
    if (direction === 'input') {
        for (const name of newRequired.filter((field) => !oldRequired.includes(field))) {
            problems.push(`${path}.${name}: now required`);
        }
        if (after.additionalProperties === false && before.type === 'object' && before.additionalProperties !== false) {
            problems.push(`${path}: no longer accepts other fields`);
        }
    } else {
        for (const name of oldRequired.filter((field) => field in newFields && !newRequired.includes(field))) {
            problems.push(`${path}.${name}: no longer always returned`);
        }
    }

    for (const key of ['items', 'additionalProperties']) {
        const [from, to] = [before[key], after[key]];
        if (isSchema(from) && isSchema(to)) problems.push(...compareSchemas(from, to, direction, `${path}[]`));
        else if (isSchema(to) && direction === 'input' && from !== false && (key === 'items' ? before.type === 'array' : before.type === 'object')) {
            problems.push(`${path}[]: now restricts its values`);
        }
    }
    return problems;
}

function parseVersion(version: string): number[] {
    const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
    if (!match) throw new Error(`"${version}" is not a version like 1.2.3`);
    return match.slice(1).map(Number);
}

/**
 * Every way in which a client that knows only `released` would break against `next`.
 * A higher major version announces the break, so nothing is reported.
 */
export function findBreakingChanges(released: Contract, next: Contract): string[] {
    if (parseVersion(next.version)[0] > parseVersion(released.version)[0]) return [];

    const problems = released.resources
        .filter((uri) => !next.resources.includes(uri))
        .map((uri) => `${uri}: no longer served`);

    for (const before of released.tools) {
        const after = next.tools.find((tool) => tool.name === before.name);
        if (!after) {
            problems.push(`${before.name}: tool removed`);
            continue;
        }
        problems.push(...compareSchemas(before.inputSchema, after.inputSchema, 'input', `${before.name} input`));
        if (before.outputSchema && !after.outputSchema) problems.push(`${before.name} output: schema removed`);
        if (before.outputSchema && after.outputSchema) {
            problems.push(...compareSchemas(before.outputSchema, after.outputSchema, 'output', `${before.name} output`));
        }
    }
    return problems;
}

/** What stops `next` from being released over `released`. */
export function findReleaseProblems(released: Contract, next: Contract): string[] {
    const [before, after] = [parseVersion(released.version), parseVersion(next.version)];
    const firstChange = after.findIndex((part, index) => part !== before[index]);
    const problems: string[] = [];
    if (firstChange === -1 || after[firstChange] < before[firstChange]) {
        problems.push(`Raise the version in apps/mcp-server/package.json above ${released.version} (it is ${next.version}).`);
    }
    return [...problems, ...findBreakingChanges(released, next)];
}
