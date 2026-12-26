import { describe, expect, it } from 'vitest';
import {
    ASSET_SHARES, DEFAULT_NISAB, LIABILITY_MULTIPLIERS, MADHABS, RENTAL_RATE,
} from '../../../../../packages/core/src/__tests__/methodologyRulebook';
import {
    cryptoContent, illiquidAssetsContent, investmentsContent, liabilitiesContent, nisabContent, preciousMetalsContent, realEstateContent, type StepContent,
} from '../zakatGuide';

/** The intro a person sees at the top of a step, with the same fallback as QuestionIntroBar. */
const intro = (content: StepContent, madhab: string) => {
    const intros = content.introByMethodology as Record<string, { summary: string } | undefined>;
    return (intros[madhab] ?? intros.balanced)!.summary;
};

/** Without this, a methodology with no text of its own shows Bradford's, whatever the calculator does. */
describe.each(MADHABS)('step intros for %s match what the calculator does', (madhab) => {
    it('nisab', () => {
        expect(intro(nisabContent, madhab)).toMatch(DEFAULT_NISAB[madhab] === 'gold' ? /gold standard \(/ : /silver standard/);
    });

    it('long-term stocks', () => {
        const text = intro(investmentsContent, madhab);
        const share = ASSET_SHARES.passiveInvestmentsValue[0][madhab];
        expect(text.includes('30%')).toBe(share === 0.3);
        expect(text.includes('not Zakatable themselves')).toBe(share === 0);
    });

    it('jewelry', () => {
        expect(/exempt/i.test(intro(preciousMetalsContent, madhab))).toBe(ASSET_SHARES.goldJewelryValue[0][madhab] === 0);
    });

    it('rental income', () => {
        expect(intro(realEstateContent, madhab).includes('10%')).toBe(RENTAL_RATE[madhab] === 0.1);
    });

    it('land held for its price to rise', () => {
        const isExempt = ASSET_SHARES.landBankingValue[0][madhab] === 0;
        expect(/land held for investment is exempt/.test(intro(realEstateContent, madhab))).toBe(isExempt);
        expect(/land.* count at full market value/.test(intro(realEstateContent, madhab))).toBe(!isExempt);
    });

    it('liquidity pools', () => {
        const isExempt = ASSET_SHARES.liquidityPoolValue[0][madhab] === 0;
        expect(/liquidity pool principal is exempt/.test(intro(cryptoContent, madhab))).toBe(isExempt);
    });

    it('waiting for a sale', () => {
        for (const content of [investmentsContent, cryptoContent, realEstateContent, illiquidAssetsContent]) {
            // Only Sheikh Joe Bradford's method leaves something out until it is sold
            expect(/upon sale/i.test(intro(content, madhab)))
                .toBe(madhab === 'bradford' && (content === cryptoContent || content === realEstateContent));
        }
    });

    it('debts', () => {
        const text = intro(liabilitiesContent, madhab);
        const months = LIABILITY_MULTIPLIERS.monthlyMortgage[madhab];
        expect(text.includes('next 12 months')).toBe(months === 12);
        expect(text.includes('do NOT reduce')).toBe(months === 0);
        expect(/due now/.test(text)).toBe(months === 1);
        expect(text.includes('Bradford')).toBe(madhab === 'bradford');
    });
});
