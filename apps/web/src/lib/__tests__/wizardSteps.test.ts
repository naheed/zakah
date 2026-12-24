import { describe, expect, it } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { getActiveSteps, getResultsStepIndex, getStepLink } from '../wizardSteps';

describe('getResultsStepIndex', () => {
    it.each([
        ['no optional steps', {}],
        ['precious metals', { hasPreciousMetals: true }],
        ['several optional steps', { hasPreciousMetals: true, hasCrypto: true, hasTaxPayments: true }],
        ['simple mode', { isSimpleMode: true }],
    ])('points at the results step with %s', (_, overrides) => {
        const data = { ...defaultFormData, ...overrides };
        expect(getActiveSteps(data)[getResultsStepIndex(data)].id).toBe('results');
    });
});

describe('getStepLink', () => {
    const ids = getActiveSteps({
        ...defaultFormData, entryMethod: 'upload', hasPreciousMetals: true, hasCrypto: true, hasTrusts: true, hasRealEstate: true,
        hasBusiness: true, hasIlliquidAssets: true, hasDebtOwedToYou: true, hasTaxPayments: true,
    }).map(step => step.id);

    it.each([...ids, 'simple-mode'])('opens %s from an empty form, a full one and Quick Estimate', (id) => {
        for (const start of [{}, { hasCrypto: true, hasTrusts: true, entryMethod: 'upload' as const }, { isSimpleMode: true }]) {
            const data = { ...defaultFormData, ...start };
            const link = getStepLink(id, data)!;
            expect(getActiveSteps({ ...data, ...link.updates })[link.index].id).toBe(id);
        }
    });

    it('ignores a step that does not exist', () => {
        expect(getStepLink('gold-silver', defaultFormData)).toBeNull();
    });
});
