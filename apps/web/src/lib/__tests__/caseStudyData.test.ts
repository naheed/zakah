import { describe, expect, it } from 'vitest';
import { ZAKAT_PRESETS } from '@zakatflow/core';
import {
    AHMED_ASSETS,
    AHMED_LIABILITIES,
    calculateAhmed,
    getAhmedResults,
    getAhmedSummary,
} from '@/lib/caseStudyData';

// Worked out by hand from each methodology's published rules, so that a change to
// a rule or to the profile has to be reviewed here before the page shows it.
const EXPECTED = {
    // 45,000 cash + 12,000 rent (75,000 land exempt until sale) + 8,000 jewelry + 30% of (180,000 + 60,000) - 8,000 (one mortgage payment + card)
    bradford: 3225,
    // 45,000 + 87,000 + 268,000 net retirement - 8,000 (one mortgage payment + card)
    amja: 9800,
    // (45,000 + 87,000 + 54,000 + 268,000 - 41,000) at 2.5%, with rent at 10%
    qaradawi: 11225,
    // 45,000 + 12,000 rent + 268,000 - 41,000 (75,000 land and 180,000 long-term shares exempt until sale)
    maliki: 7100,
    // 45,000 + 87,000 + 30% of 150,000 ETFs (30,000 rental REITs exempt on principal) + 268,000 net retirement - 41,000
    hanbali: 10100,
    // 45,000 + 87,000 + 25% of 150,000 ETFs (30,000 rental REITs exempt on principal) + 380,000 full retirement + 8,000 jewelry - 41,000
    hanafi: 12912.5,
    // 45,000 + 12,000 rent + 75,000 land + 8,000 jewelry + 25% of 150,000 ETFs + 15% of 30,000 rental REITs + 27% of 380,000 retirement - 41,000 (12 mortgage payments + card)
    uk_nzf: 6090,
    // 45,000 + 87,000 + 8,000 jewelry + 60,000 Roth contributions - 8,000 (one mortgage payment + card)
    nzf_australia: 4800,
    // 700,000 - 8,000 jewelry, no debts deducted
    shafii: 17300,
    // 700,000 - 8,000 debts
    tahir_anwar: 17300,
};

describe('Ahmed case study', () => {
    it('covers every official methodology', () => {
        const official = Object.entries(ZAKAT_PRESETS).filter(([, c]) => c.meta.tier === 'official').map(([k]) => k);
        expect(Object.keys(EXPECTED).sort()).toEqual(official.sort());
    });

    it.each(Object.entries(EXPECTED))('%s owes $%d', (key, due) => {
        expect(calculateAhmed(ZAKAT_PRESETS[key]).zakatDue).toBeCloseTo(due, 2);
    });

    it.each(Object.keys(EXPECTED))('%s sees every asset in the table', key => {
        const { liabilities: _liabilities, exempt: _exempt, ...assets } = calculateAhmed(ZAKAT_PRESETS[key]).enhancedBreakdown;
        const counted = Object.values(assets).reduce((sum, category) => sum + category.total, 0);
        expect(counted).toBe(700000);
        expect(AHMED_ASSETS[AHMED_ASSETS.length - 1].amount).toBe(700000);
    });

    it('totals the liabilities table', () => {
        expect(AHMED_LIABILITIES[AHMED_LIABILITIES.length - 1].amount).toBe(241000);
    });

    it('quotes the lowest and highest results in the summary', () => {
        const results = getAhmedResults();
        expect(results.map(r => r.zakatDue)).toEqual([...results.map(r => r.zakatDue)].sort((a, b) => a - b));
        expect(getAhmedSummary()).toContain('from $3,225 (Sheikh Joe Bradford) to $17,300 (Imam Tahir Anwar and Shafi\'i)');
    });
});
