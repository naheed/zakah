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


import { z } from 'zod';
import type { FundAmounts, ZakatFormData } from '../zakatTypes';
import type { ZakatMethodologyConfig } from './types';
import { CHAT_APP_COUNTRIES, COUNTRY_FILES, DEFAULT_COUNTRY_FILE } from './countries.generated';

// =============================================================================
// Country files
// =============================================================================
//
// A country file holds what changes with a law or a financial product: the currency, the accounts,
// their legal ages and the local words. It holds no ruling. Methods and countries meet through the
// `kind` of an account: the country says what an account is, and the method rules on that kind.

const text = z.string().trim().min(1);
const rate = z.number().min(0).max(1);
const age = z.number().min(0).max(120);

/**
 * - 'locked': tax, and a penalty until an age. The method's `retirement.zakatability` applies.
 * - 'contributions': money already taxed that can be taken out at any time. `roth_contributions_rate`.
 * - 'growth': the growth on such contributions. The `roth_earnings_*` rules.
 * - 'open': savings that are the person's own and open to them. `hsa_rate`.
 * - 'fund_pension': a pension counted by the type of fund it holds. `fund_rates`. Other methods have no rule for it.
 */
export const ACCOUNT_KINDS = ['locked', 'contributions', 'growth', 'open', 'fund_pension'] as const;

const AccountSchema = z.strictObject({
    /** Unique in the country, and never changed, because saved reports use it */
    id: z.string().regex(/^[a-z0-9_]+$/),
    kind: z.enum(ACCOUNT_KINDS),
    /** An employer's plan. It can open earlier for someone who left that employer (law.separation_age). */
    employer_plan: z.boolean().optional(),
    /** Only for accounts that have their own field on the form. Leave it out in a new country. */
    field: z.enum(['fourOhOneKVestedBalance', 'traditionalIRABalance', 'rothIRAContributions', 'rothIRAEarnings', 'hsaBalance', 'pensionFunds']).optional(),
    /** Its name in results. Unique in all countries. */
    name: text,
    /** The title of its box */
    label: text,
    /** With an article, such as "a 401(k)" */
    in_a_sentence: text,
    help: text.optional(),
    /** For 'growth': when it is tax-free from law.tax_free_growth_age, such as "if your first Roth IRA is at least 5 years old" */
    tax_free_condition: text.optional(),
    /** For 'open': why it is the person's own money, in a sentence */
    why_open: text.optional(),
});

const LawSchema = z.strictObject({
    /** Age from which 'locked' accounts open without a penalty */
    penalty_free_age: age,
    /** Share lost when money is taken out before then. 1 if it can't be taken out at all. */
    penalty_rate: rate,
    /** Someone who left an employer at this age or later can open that employer's plan at once. Left out: no such rule. */
    separation_age: age.optional(),
    /** Age from which no income tax is due on 'growth' */
    tax_free_growth_age: age,
    /** Used until the person gives their own */
    default_tax_rate: rate,
});

/** A savings plan for education. The method's `education_savings` rule applies, and this law on what a withdrawal costs. */
const EducationSavingsSchema = z.strictObject({
    /** Its name in results. Unique in all countries. */
    name: text,
    /** The title of its box */
    label: text,
    /** With an article, such as "a 529 plan" */
    in_a_sentence: text,
    help: text.optional(),
    /** The box for the part of the balance that is growth */
    growth: z.strictObject({ label: text, help: text }),
    law: z.strictObject({
        /** Share of the growth lost, on top of income tax, when money is taken out for something else. What was put in comes back untaxed. */
        growth_penalty_rate: rate,
    }),
});

const topic = z.strictObject({ label: text, examples: text });

export const CountrySchema = z.strictObject({
    meta: z.strictObject({
        /** ISO 3166-1 alpha-2 */
        code: z.string().regex(/^[A-Z]{2}$/),
        name: text,
        /** For the laws and account rules below */
        sources: z.array(z.strictObject({ title: text, url: z.string().regex(/^https:\/\//).optional() })).min(1).optional(),
        /** For the people who maintain this file. No product shows them. */
        notes: z.array(text).optional(),
    }),
    currency: z.strictObject({
        /** ISO 4217 */
        code: z.string().regex(/^[A-Z]{3}$/),
        symbol: text,
        /** In a sentence, such as "pounds" */
        name: text,
        /** Gold and silver per troy ounce, only for when the day's prices can't be loaded */
        backup_prices: z.strictObject({ gold: z.number().positive(), silver: z.number().positive(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
    }),
    /** A method made for this country's accounts. The calculator offers it, and never chooses it. */
    suggested_method: z.strictObject({ id: text, name: text, why: text }).optional(),
    retirement: z.strictObject({
        /** What the accounts are called together, such as "UK pensions" */
        name: text,
        household_reminder: text,
        /** Shown above the boxes */
        note: text.optional(),
        /** The one box in the quick estimate */
        quick_estimate: z.strictObject({ label: text, help: text }),
        law: LawSchema.optional(),
        /** Under the question about the income tax rate */
        tax_help: text.optional(),
        accounts: z.array(AccountSchema).min(1),
    }).superRefine(({ accounts, law }, context) => {
        const needsLaw = accounts.find(({ kind }) => kind === 'locked' || kind === 'growth');
        if (needsLaw && !law) context.addIssue({ code: 'custom', path: ['law'], message: `"${needsLaw.id}" needs the law on when it opens` });
    }),
    /** Left out: the country has no such plan, and the calculator doesn't ask for one */
    education_savings: EducationSavingsSchema.optional(),
    wording: z.strictObject({
        /** The boxes to tick, and the titles of their pages */
        topics: z.strictObject({ 'liquid-assets': topic, investments: topic, retirement: topic }),
        fields: z.strictObject({
            checkingAccounts: z.strictObject({ label: text }),
            savingsAccounts: z.strictObject({ help: text }),
            digitalWallets: z.strictObject({ help: text }),
            passiveInvestmentsValue: z.strictObject({ help: text }),
            activeInvestments: z.strictObject({ label: text }),
            dividends: z.strictObject({ help: text }),
            studentLoansDue: z.strictObject({ help: text }).optional(),
        }),
    }),
}).superRefine(({ meta, retirement, education_savings }, context) => {
    if ((retirement.law || education_savings) && !meta.sources) context.addIssue({ code: 'custom', path: ['meta', 'sources'], message: 'A law needs at least one source' });
});

export type Country = z.infer<typeof CountrySchema>;
export type CountryAccount = Country['retirement']['accounts'][number];
export type AccountKind = CountryAccount['kind'];
export type RetirementLaw = z.infer<typeof LawSchema>;

/** The countries that the website offers. countryFiles.test.ts checks every file against the schema. */
export const COUNTRIES = COUNTRY_FILES as Country[];
export const DEFAULT_COUNTRY = DEFAULT_COUNTRY_FILE as Country;
/** The countries whose currency and accounts the chat apps take. */
export const CHAT_COUNTRIES = COUNTRIES.filter(({ meta }) => CHAT_APP_COUNTRIES.includes(meta.code));

/** The country a person chose. Older reports only have its currency. */
export function getCountry({ country, currency }: Pick<ZakatFormData, 'country' | 'currency'>): Country {
    const sameCurrency = COUNTRIES.filter(each => each.currency.code === currency);
    return sameCurrency.find(({ meta }) => meta.code === country) ?? sameCurrency[0] ?? DEFAULT_COUNTRY;
}

/** Where the form keeps the amount of an account: its own field, or its place in `countryAccounts`. */
export const getAccountKey = ({ meta }: Country, { id }: CountryAccount) => `${meta.code.toLowerCase()}_${id}`;

/** The amount in an account. For a 'fund_pension' it is the total of its funds. */
export function getAccountAmount(data: ZakatFormData, country: Country, account: CountryAccount): number {
    const value = account.field ? data[account.field] : data.countryAccounts?.[getAccountKey(country, account)];
    if (typeof value === 'object') return Object.values(value as FundAmounts).reduce((sum, amount) => sum + (amount ?? 0), 0);
    return value ?? 0;
}

export const getAccounts = ({ retirement }: Country, ...kinds: AccountKind[]) =>
    kinds.flatMap(kind => retirement.accounts.filter(account => account.kind === kind));

/** The account behind a name in a result */
export function findAccountByName(name: string): { country: Country; account: CountryAccount } | undefined {
    for (const country of COUNTRIES) {
        const account = country.retirement.accounts.find(each => each.name === name);
        if (account) return { country, account };
    }
}

/** The country whose education savings plan the form holds: the person's own if it has one. An amount still counts after they moved. */
export function getEducationCountry(data: Pick<ZakatFormData, 'country' | 'currency'>): Country | undefined {
    return [getCountry(data), ...COUNTRIES].find(country => country.education_savings);
}

/** The education savings plan behind a name in a result */
export const findEducationPlanByName = (name: string) => COUNTRIES.find(country => country.education_savings?.name === name)?.education_savings;

/**
 * A methodology with the legal ages and rates of a country filled in where its rule needs them and it has
 * none of its own. A methodology that counts the full balance, for example, needs none.
 * Rules on an account always need the law of the country that the account is in, wherever the person lives now.
 */
export function applyLaw(config: ZakatMethodologyConfig, { retirement: { law } }: Country = DEFAULT_COUNTRY): ZakatMethodologyConfig {
    const { zakatability } = config.assets.retirement;
    if (!law || (zakatability !== 'conditional_age' && zakatability !== 'net_accessible')) return config;
    const retirement = {
        penalty_rate: law.penalty_rate,
        penalty_free_age: law.penalty_free_age,
        ...(law.separation_age !== undefined && { separation_age: law.separation_age }),
        roth_earnings_tax_free_age: law.tax_free_growth_age,
        ...(zakatability === 'conditional_age' && { exemption_age: law.penalty_free_age }),
        ...config.assets.retirement,
    };
    return { ...config, assets: { ...config.assets, retirement } };
}
