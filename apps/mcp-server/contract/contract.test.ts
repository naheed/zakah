import { describe, expect, it } from 'vitest';
import { findBreakingChanges, findReleaseProblems, type Contract, type JsonSchema } from './compat.js';
import { currentContract, readContract } from './read.js';

const contract = (inputSchema: JsonSchema, outputSchema?: JsonSchema, version = '1.0.0'): Contract => ({
    version,
    resources: ['ui://card'],
    tools: [{ name: 'calculate', inputSchema, outputSchema }],
});
const object = (properties: Record<string, JsonSchema>, required: string[] = []): JsonSchema =>
    ({ type: 'object', properties, required, additionalProperties: false });

const input = object({
    cash: { type: 'number', minimum: 0 },
    method: { type: 'string', enum: ['hanafi', 'maliki'] },
    loans: { type: 'array', items: { type: 'number' } },
}, ['cash']);
const output = object({ due: { type: 'number' }, note: { type: 'string' } }, ['due']);
const released = contract(input, output);

const withInput = (field: string, schema: JsonSchema) =>
    contract({ ...input, properties: { ...(input.properties as object), [field]: schema } }, output);

describe('released tools', () => {
    it('still work with this version of the server', async () => {
        expect(
            findBreakingChanges(readContract(), await currentContract()),
            'Assistants still use the released tools. See docs/architecture/MCP_RELEASES.md.'
        ).toEqual([]);
    });
});

describe('compatibility rules', () => {
    it.each([
        ['nothing', released],
        ['an optional input', withInput('gold', { type: 'number' })],
        ['another accepted value', withInput('method', { type: 'string', enum: ['hanafi', 'maliki', 'shafii'] })],
        ['a looser limit', withInput('cash', { type: 'number' })],
        ['a second accepted type', withInput('cash', { anyOf: [{ type: 'number' }, { type: 'string' }] })],
        ['another output', contract(input, object({ due: { type: 'number' }, note: { type: 'string' }, nisab: { type: 'number' } }, ['due', 'nisab']))],
        ['another tool', { ...released, tools: [...released.tools, { name: 'new', inputSchema: object({}) }] }],
    ])('allow adding %s', (_change, next) => {
        expect(findBreakingChanges(released, next)).toEqual([]);
    });

    it.each([
        ['tool removed', { ...released, tools: [] }],
        ['no longer served', { ...released, resources: [] }],
        ['cash: removed', contract(object({ method: {}, loans: {} }), output)],
        ['method: now required', contract({ ...input, required: ['cash', 'method'] }, output)],
        ['no longer accepts maliki', withInput('method', { type: 'string', enum: ['hanafi'] })],
        ['cash: type changed', withInput('cash', { type: 'string' })],
        ['cash: type changed', withInput('cash', { type: 'integer' })],
        ['minimum is stricter', withInput('cash', { type: 'number', minimum: 1 })],
        ['maximum is stricter', withInput('cash', { type: 'number', minimum: 0, maximum: 10 })],
        ['loans[]: type changed', withInput('loans', { type: 'array', items: { type: 'string' } })],
        ['due: no longer always returned', contract(input, { ...output, required: [] })],
        ['due: type changed', contract(input, object({ due: { type: 'string' }, note: { type: 'string' } }, ['due']))],
        ['alternative 2 is no longer compatible', contract(input, object({ due: { anyOf: [{ type: 'number' }, { type: 'null' }] }, note: { type: 'string' } }, ['due']))],
        ['schema removed', contract(input)],
    ])('report "%s"', (problem, next) => {
        const problems = findBreakingChanges(released, next);
        expect(problems.join('\n')).toContain(problem);
    });

    it('needs a higher version for a release', () => {
        const at = (version: string) => findReleaseProblems(contract(input, output, '1.9.0'), contract(input, output, version));
        expect(at('1.9.0')).toHaveLength(1);
        expect(at('1.8.5')).toHaveLength(1);
        expect(at('1.10.0')).toEqual([]);
        expect(() => at('1.10')).toThrow('not a version');
    });

    it('allows a break only in a major version', () => {
        const broken = (version: string) => findReleaseProblems(released, { ...contract(input, output, version), tools: [] });
        expect(broken('1.1.0')).toEqual(['calculate: tool removed']);
        expect(broken('2.0.0')).toEqual([]);
    });
});
