import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS } from '@zakatflow/core';
import { retirementContent } from '../zakatGuide';
import { getFiqhExplanations } from '../fiqhExplanations';

describe('retirement text matches the config', () => {
    it.each(Object.keys(ZAKAT_PRESETS))('%s', (madhab) => {
        const config = ZAKAT_PRESETS[madhab];
        const percent = config.assets.retirement.roth_contributions_rate * 100;
        const intros = retirementContent.introByMethodology as Record<string, { summary: string }>;
        // Only Bradford may fall back to the default ("balanced") intro
        const intro = intros[madhab] ?? (madhab === 'bradford' ? intros.balanced : undefined);
        expect(intro).toBeDefined();
        const tooltip = getFiqhExplanations(config).rothContributions.explanation;
        if (percent === 100) {
            expect(intro!.summary).not.toContain('%');
            expect(tooltip).toContain('fully zakatable');
        } else {
            expect(intro!.summary).toContain(`${percent}%`);
            expect(tooltip).toContain(`${percent}%`);
        }
    });
});
