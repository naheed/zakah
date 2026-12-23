import { describe, expect, it } from 'vitest';
import { defaultFormData } from '@zakatflow/core';
import { getActiveSteps, getResultsStepIndex } from '../wizardSteps';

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
