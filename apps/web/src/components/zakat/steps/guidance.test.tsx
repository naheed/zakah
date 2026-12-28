/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import type { ComponentType } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZAKAT_PRESETS, defaultFormData, type Madhab, type ZakatFormData } from '@zakatflow/core';
import type { AssetStepProps } from '@/hooks/useDocumentExtraction';
import * as guide from '@/content/zakatGuide';
import { getRuleText } from '@/content/methodGuidance';
import { getFiqhExplanations, type FiqhExplanations } from '@/content/fiqhExplanations';
import { getMethodName } from '../MethodPicker';
import { ALL_CATEGORIES_ON } from '../../../../../../packages/core/src/__tests__/methodologyRulebook';
import { BusinessStep } from './BusinessStep';
import { CryptoStep } from './CryptoStep';
import { DebtOwedToYouStep } from './DebtOwedToYouStep';
import { IlliquidAssetsStep } from './IlliquidAssetsStep';
import { InvestmentsStep } from './InvestmentsStep';
import { LiabilitiesStep } from './LiabilitiesStep';
import { LiquidAssetsStep } from './LiquidAssetsStep';
import { PreciousMetalsStep } from './PreciousMetalsStep';
import { RealEstateStep } from './RealEstateStep';
import { RetirementStep } from './RetirementStep';
import { SetupStep } from './SetupStep';
import { TaxStep } from './TaxStep';
import { TrustsStep } from './TrustsStep';

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/hooks/useAssetPersistence', () => {
    const accounts = { persistExtraction: vi.fn(), fetchAccountsWithItems: vi.fn() };
    return { useAssetPersistence: () => accounts, inferAccountTypeFromStep: vi.fn() };
});
vi.mock('@/hooks/useNisab', () => ({ useNisab: () => ({ data: { date: '2026-12-26', gold_price: 3000, silver_price: 30 }, isLoading: false }) }));
vi.mock('@/components/ui/slider', () => ({ Slider: () => null }));

type Keys = (keyof FiqhExplanations)[];
/** Each page, its guidance, and the rulings that belong to its boxes */
const PAGES: [string, ComponentType<AssetStepProps>, guide.StepContent, Keys][] = [
    ['cash', LiquidAssetsStep, guide.liquidAssetsContent, ['checkingAccounts', 'interestEarned']],
    ['investments', InvestmentsStep, guide.investmentsContent, ['activeInvestments']],
    ['retirement', RetirementStep, guide.retirementContent, ['rothIRA', 'rothEarnings', 'openAccount']],
    ['metals', PreciousMetalsStep, guide.preciousMetalsContent, ['goldSilver', 'jewelryExemption']],
    ['crypto', CryptoStep, guide.cryptoContent, ['cryptoCurrency', 'cryptoTrading', 'stakedAssets', 'defiLiquidity']],
    ['property', RealEstateStep, guide.realEstateContent, []],
    ['business', BusinessStep, guide.businessContent, []],
    ['money owed', DebtOwedToYouStep, guide.debtOwedContent, []],
    ['trusts', TrustsStep, guide.trustsContent, ['revocableTrust', 'irrevocableTrust', 'clatTrust']],
    ['things to sell', IlliquidAssetsStep, guide.illiquidAssetsContent, []],
    ['taxes', TaxStep, guide.taxContent, []],
    ['debts', LiabilitiesStep, guide.liabilitiesContent, ['monthlyLiving', 'mortgageDeduction', 'studentLoans']],
];
/** Where the config explains the page, by the ids of the wizard */
const METHOD_PAGES: Record<string, string> = {
    cash: 'liquid-assets', investments: 'investments', retirement: 'retirement', metals: 'precious-metals', crypto: 'crypto', property: 'real-estate',
    business: 'business', 'money owed': 'debt-owed-to-you', trusts: 'trusts', debts: 'liabilities',
};
const METHODS = Object.keys(ZAKAT_PRESETS) as Madhab[];

/** The lines of an explanation as they read on the page */
const linesOf = (content: string) =>
    content.split('\n').map(line => line.trim().replace(/^[•-] /, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/\[(.+?)\]\(https:[^)]+\)/g, '$1')).filter(Boolean);

/** Opens everything on the page that can be opened, and returns all of its text. */
function readAll(container: HTMLElement) {
    for (const name of ['Show more', 'Change', 'Enter anyway', 'Why?']) {
        for (const button of screen.queryAllByText(name, { selector: 'button' })) fireEvent.click(button);
    }
    return container.textContent!;
}

const page = (Step: ComponentType<AssetStepProps>, data: Partial<ZakatFormData>) => render(
    <MemoryRouter>
        <Step
            data={{ ...defaultFormData, ...ALL_CATEGORIES_ON, ...data }}
            updateData={vi.fn()} uploadedDocuments={[]} onStatementsAdded={vi.fn()} onRemoveDocument={vi.fn()}
        />
    </MemoryRouter>,
);

afterEach(cleanup);

/** Words that only belong to one method, if they are not its name */
const NAMES: Partial<Record<Madhab, RegExp>> = {
    bradford: /Bradford/, hanafi: /Hanafi/, shafii: /Shafi'i/, maliki: /Maliki/, hanbali: /Hanbali|Imam Ahmad/,
    amja: /AMJA/, qaradawi: /Qaradawi/, tahir_anwar: /Tahir Anwar/, uk_nzf: /NZF(?! Australia)/, nzf_australia: /NZF Australia/,
};

describe.each(METHODS)('every ruling of the %s method can be read in the calculator, and no other method is named', (madhab) => {
    it.each(PAGES)('%s', (name, Step, content, keys) => {
        const text = readAll(page(Step, { madhab }).container);
        const guidance = METHOD_PAGES[name] && getRuleText(ZAKAT_PRESETS[madhab], METHOD_PAGES[name]).guidance;
        if (guidance) {
            for (const part of [guidance.why, ...(guidance.sources ?? []).map(({ title }) => title)]) expect(text).toContain(part);
            expect(text.includes('This reason is our reading')).toBe(guidance.basis === 'our_reading');
            expect(text.includes('Our reading: ')).toBe(!!guidance.our_reading);
            expect(text).toContain(guidance.our_reading ?? '');
        }
        for (const line of linesOf(guide.getLearnMore(content, ZAKAT_PRESETS[madhab]))) expect(text).toContain(line);
        for (const tip of content.tips ?? []) for (const part of [tip.summary, tip.details, tip.source]) expect(text).toContain(part ?? '');
        const rulings = getFiqhExplanations(ZAKAT_PRESETS[madhab]);
        for (const key of keys) expect(text).toContain(rulings[key].explanation);
        const others = text.split(getMethodName(madhab)!).join('');
        for (const other of METHODS) if (other !== madhab) expect(others).not.toMatch(NAMES[other] ?? getMethodName(other)!);
    });
});

describe('guidance that must not be missed is there without opening anything', () => {
    it.each([
        [LiquidAssetsStep, { madhab: 'bradford' }, [/Leave out interest you earned/, /Give it to charity, separately from your Zakat/]],
        [InvestmentsStep, { madhab: 'bradford' }, [/Leave out what hasn't vested/, /mortgage REITs.*should be avoided/, /company earned from interest, alcohol or gambling/]],
        [RetirementStep, { madhab: 'bradford' }, [/401\(k\) loan.*cash now.*doesn't lower your Zakat/, /Until you are 59½/, /Leave out FSAs and HRAs/]],
        [RetirementStep, { madhab: 'maliki' }, [/after tax and penalties/, /employer money that hasn't vested/]],
        [PreciousMetalsStep, { madhab: 'shafii' }, [/jewelry you wear doesn't/, /more of than is customary/, /not stones or craftsmanship/]],
        [LiabilitiesStep, { madhab: 'hanafi', monthlyMortgage: 250_000 }, [/Enter one month\. We take off 12/, /looks like the full balance/]],
        [LiabilitiesStep, { madhab: 'bradford', studentLoansDue: 40_000 }, [/Later ones aren't due yet/, /Enter only this month's payment/]],
        [LiabilitiesStep, { madhab: 'maliki' }, [/beyond your needs.*Set their value against your debts first/]],
        [LiabilitiesStep, { madhab: 'shafii' }, [/Debts don't lower your Zakat with this method/, /Your method doesn't count: Credit cards/]],
        [RealEstateStep, { madhab: 'bradford' }, [/Leave out the home you live in/, /Your method doesn't count: Land/]],
    ] as [ComponentType<AssetStepProps>, Partial<ZakatFormData>, RegExp[]][])('%o', (Step, data, texts) => {
        const { container } = page(Step, data);
        for (const text of texts) expect(container.textContent).toMatch(text);
    });
});

describe('the first page', () => {
    const start = (data: Partial<ZakatFormData> = {}) =>
        render(<MemoryRouter><SetupStep uploadedDocuments={[]} onStatementsAdded={() => 0} onRemoveDocument={() => undefined} data={{ ...defaultFormData, ...data }} updateData={vi.fn()} /></MemoryRouter>).container;

    it("explains the nisab at today's prices, the Zakat year and the choice of method", () => {
        const container = start();
        expect(container.textContent).toContain('$574 today, for a year');
        const text = readAll(container);
        expect(text).toContain('Gold: $8,198 today');
        expect(text).toContain('Silver: $574 today');
        expect(text).toContain(guide.nisabReasons.silver.split(' (*')[0]);
        expect(text).not.toContain(guide.nisabReasons.gold);
        expect(text).not.toMatch(/[{}]/);
        for (const content of [guide.hawlContent, guide.familyContent]) {
            for (const line of linesOf(guide.getLearnMore(content, ZAKAT_PRESETS.bradford))) expect(text).toContain(line);
        }
        for (const summary of Object.values(ZAKAT_PRESETS).map(({ meta }) => meta.ui_summary)) expect(text).toContain(summary);
    });

    it.each([
        ['hanafi', /A dip in between is ignored/], ['shafii', /the year ends/], ['maliki', /the year ends/], ['hanbali', /the year ends/],
        ['amja', /the year ends/], ['qaradawi', /the year ends/], ['tahir_anwar', /A dip in between is ignored/], ['bradford', /the year ends/],
    ] as [Madhab, RegExp][])('says what a dip below the nisab means with the %s method, and nothing else', (madhab, rule) => {
        const text = readAll(start({ madhab }));
        const rules = [/A dip in between is ignored/, /the year ends/, /ask a scholar/];
        expect(rules.filter(each => each.test(text)).map(String)).toEqual([String(rule)]);
    });

    it('gives the nisab guidance of the chosen method', () => {
        expect(readAll(start({ madhab: 'qaradawi', nisabStandard: 'gold' }))).toContain(ZAKAT_PRESETS.qaradawi.thresholds.nisab.guidance!.why);
    });
});
