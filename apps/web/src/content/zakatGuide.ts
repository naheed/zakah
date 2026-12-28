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

/**
 * Zakat Calculator Content Management
 * 
 * Content based on "The Jurisprudence of Wealth: A Comprehensive Treatise on 
 * Zakat Calculation for the Contemporary American Muslim" and Sheikh Joe Bradford's methodology.
 * 
 * This file centralizes all UI text content for consistency and easy updates.
 */

import { type Country, type CountryAccount, type ZakatMethodologyConfig, DEFAULT_COUNTRY, applyLaw, getAccounts } from '@zakatflow/core';
import { getMonthlyDebtTreatment } from './fiqhExplanations';
import { formatAge } from '@/lib/region';

/** The general guidance of a page, for someone who follows this method and has the accounts of this country */
export const getLearnMore = ({ learnMore }: StepContent, method: ZakatMethodologyConfig, country: Country = DEFAULT_COUNTRY) =>
  typeof learnMore?.content === 'function' ? learnMore.content(method, country) : learnMore?.content ?? '';

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

export interface StepContent {
  questionNumber: number;
  title: string;
  subtitle: string;
  learnMore?: {
    title: string;
    /** General guidance. What depends on the method is a function of it, so that people only read about their own. */
    content: string | ((method: ZakatMethodologyConfig, country: Country) => string);
  };
  /** Where to compare what the methods say about this page. The reasons for a method's rules are in its config. */
  deepLink?: string;
  /** Tips shown with the question. Use 'summary' for always-visible text, 'details' for expandable content */
  tips?: Array<{
    /** Short text always visible (required) */
    summary: string;
    /** Detailed explanation shown when expanded (optional) */
    details?: string;
    /** Fiqh source citation (optional) */
    source?: string;
    /** Visual variant: 'tip' (amber), 'info' (blue), 'warning' (orange) */
    variant?: 'tip' | 'info' | 'warning';
    /** @deprecated Use summary instead */
    title?: string;
    /** @deprecated Use summary/details instead */
    content?: string;
  }>;
  items?: Array<{
    id: string;
    label: string;
    description: string;
  }>;
}

// =============================================================================
// INTRO SECTION
// =============================================================================

/** Why someone would measure by gold or by silver */
export const nisabReasons = {
  silver: "Silver is the lower amount today, so it reaches more people who need Zakat (*anfaʿ li'l-fuqarāʾ*). For money, the [Fiqh Council of the Muslim World League](https://islamqa.info/en/answers/370380) uses the lower of the two.",
  gold: "Gold is the higher amount today, so people with modest savings don't owe Zakat.",
} as const;

/** What happens when wealth drops below the nisab for part of the year. Without a rule in the config, scholars' views are left open. */
export function getDipRule({ thresholds }: ZakatMethodologyConfig): string {
  if (thresholds.nisab.year_rule === 'start_and_end') {
    return "**If you drop below the niṣāb during the year:** only the start and the end of the year matter. [A dip in between is ignored](https://nzf.org.uk/knowledge/are-the-fluctuations-in-net-wealth-throughout-the-year-taken-into-consideration-for-zakat-payment/), unless you were left with nothing.";
  }
  if (!thresholds.nisab.year_rule) {
    return "**If you drop below the niṣāb during the year:** scholars differ on whether the year starts again. If this happened to you, ask a scholar.";
  }
  return "**If you drop below the niṣāb during the year:** the year ends. A new one starts when you reach the niṣāb again. The calculator can't see your balances, so check this yourself.";
}

/** {gold}, {silver}, {goldGrams} and {silverGrams} are filled in where it is shown, with today's prices. */
export const nisabContent: StepContent = {
  questionNumber: 1,
  title: "What is your Niṣāb standard?",
  subtitle: "This determines the minimum threshold for Zakat obligation.",
  deepLink: "/methodology#nisab",
  learnMore: {
    title: 'What the nisab is',
    content: `The niṣāb is the least wealth on which Zakat is due. Below it, you don't owe Zakat.

The Prophet Muhammad (ﷺ) set it at 20 mithqals of gold and 200 dirhams of silver. Your method counts these as {goldGrams} and {silverGrams} grams:
• **Gold:** {gold} today
• **Silver:** {silver} today

You can measure by either one.`,
  },
  // Tips removed: Redundant with Intro
  tips: [],
};

// [REPLACEMENT_2]
export const hawlContent: StepContent = {
  questionNumber: 2,
  title: "Which calendar do you use?",
  subtitle: "This determines your Zakat rate based on the year length.",
  learnMore: {
    title: "Understanding the Ḥawl (Zakat Year)",
    content: `Zakat is an **annual obligation**, not a transaction tax. The asset must be held for one full year (ḥawl). The ḥawl starts when your assets first reached the niṣāb, or when you last paid Zakat.

**Lunar Year (Islamic Calendar):**
• 354 days long
• Traditional 2.5% rate
• Many Muslims align this with Ramadan for extra blessings

**Solar Year (Gregorian Calendar):**
• 365 days long
• Adjusted rate of about 2.58%

**Why the Rate Difference?**
The solar year is 11 days longer. To prevent shortchanging Zakat recipients over a lifetime (33 solar years ≈ 34 lunar years), the rate is adjusted:

**2.5% × (365.25 ÷ 354.37) ≈ 2.58%**

Methods round it a little differently, from 2.575% to 2.578%.

This ensures your charity is precise regardless of which calendar you use.`,
  },
  tips: [
    {
      summary: "Pick a date that's easy to remember—Ramadan, January 1st, or when you first exceeded niṣāb.",
      details: "Consistency matters more than the specific date. Many Muslims align Zakat with Ramadan for extra blessings.",
    },
  ],
};

export const familyContent: StepContent = {
  questionNumber: 3,
  title: "Are you calculating for yourself or your household?",
  subtitle: "Zakat is an individual obligation, but you can calculate together with your spouse.",
  learnMore: {
    title: "Household & Zakat",
    content: `Zakat follows **ownership**. You and your spouse each have your own Zakat obligation on the wealth you own.

**Calculating With Your Spouse:**
If you choose **Me and my spouse**, enter the combined total for you and your spouse in the following questions.

**Children's Assets:**
Leave out wealth that belongs to your children, such as custodial accounts (UTMA/UGMA) and trusts in their names. Scholars differ on Zakat on a child's wealth. Children are encouraged to work out their own Zakat separately, so that they build the habit.`,
  },
};

export const liquidAssetsContent: StepContent = {
  questionNumber: 2,
  title: "What are your liquid assets?",
  subtitle: "Cash and money you can access immediately.",
  deepLink: "/methodology#liquid",
  learnMore: {
    title: "Liquid Assets & The Fiat Economy",
    content: `The consensus among contemporary scholars is that **fiat currency (USD) takes the ruling of gold and silver** as a store of value. Therefore, the entire closing balance of all liquid accounts on your Zakat date is liable.

**What Counts:**
• **Checking & Savings Accounts** — Full balance is Zakatable
• **Cash on Hand** — Physical currency in your wallet or home
• **Digital Wallets** — PayPal, Venmo, CashApp, Zelle balances
• **Foreign Currency** — Convert to USD at today's spot rate (not purchase price)

**Interest (Riba) Separation:**
According to Islamic law, interest is not considered owned wealth—it is "impure" money that does not belong to you. You **cannot pay Zakat on interest, nor with interest**. This amount must be purified (donated to charity without reward expectation) and is tracked separately.`,
  },
  // Tips removed: Redundant with Intro
  tips: [],
};

// [REPLACEMENT_4] - Investments: Mudir/Muhtakir & 30% Rule
export const investmentsContent: StepContent = {
  questionNumber: 7,
  title: "What investments do you have?",
  subtitle: "Stocks, funds, and brokerage accounts.",
  deepLink: "/methodology#stocks",
  learnMore: {
    title: 'Shares, funds and bonds',
    content: ({ assets: { investments: { passive_investments: { rate, treatment } } } }) => `Whether you trade shares or keep them says what they are to you.

**Shares you trade:**
They are goods for sale (ʿurūḍ al-tijārah), so Zakat is due on their full value.

**Shares you keep:**
${treatment === 'upon_sale' ? 'Your method counts them once, when you sell them. Count what you received with your cash. Dividends you still have count too.'
      : rate === 1 ? 'Your method also counts these at their full value.'
      : rate === 0 ? 'Your method treats them like a building you rent out. Zakat is due on the income, which is the dividends, and not on the value.'
        : `Zakat falls on what the companies hold that counts, such as cash and goods for sale. Working that out for each company is not practical, and AAOIFI Shariah Standard 35 [allows an estimate](https://nzf.org.uk/knowledge/zakat-on-share-investments-determining-a-proxy-for-calculation/). Your method uses ${percent(rate)} of the value.`}

**Shares you don't own yet:**
RSUs don't count until they vest, and options don't count until you exercise them. Until then you have a promise or a right to buy, not the shares.

**Bonds and gold funds:**
A bond is money owed to you, so its principal counts in full, and the interest is given away. A fund that holds physical gold counts in full, like gold. A fund of mining companies holds ordinary shares.

**Dividends that aren't halal:**
If a company earns a small part of its income from interest, alcohol or gambling, give that part of the dividends to charity, separately from your Zakat.`,
  },
  // Tips removed: Redundant with Intro
  tips: [],
};

// [RESTORED_MIDDLE_ASSETS]
/** Why this method counts each kind of account in a country as it does. Empty for a country with only pensions counted by fund type. */
function getRetirementGuide(method: ZakatMethodologyConfig, country: Country): string {
  const { retirement, education_savings, investments: { passive_investments: { rate } } } = applyLaw(method, country).assets;
  const [locked, contributions, growth, open] = (['locked', 'contributions', 'growth', 'open'] as const).map(kind => getAccounts(country, kind));
  const labels = (accounts: CountryAccount[]) => accounts.map(({ label }) => label).join(' and ');
  const section = (accounts: CountryAccount[], title: string, text: string) => accounts.length ? [`**${title}**\n${text}`] : [];
  const waits = retirement.zakatability === 'conditional_age' ? locked : [];
  const age = formatAge(retirement.exemption_age ?? 0);
  const plans = waits.filter(account => account.employer_plan);
  const others = waits.filter(account => !account.employer_plan);

  const sections = [
    ...section(waits, `${labels(waits)} before age ${age}:`, `${retirement.penalty_rate === 1
      ? "You can't take the money out yet."
      : `The ${percent(retirement.penalty_rate ?? 0)} penalty and the tax stand between you and the money.`} That resembles wealth out of reach (māl ḍimār), so it doesn't count yet.`),
    ...section(waits, `After age ${age}:`, `${retirement.first_access_method ? 'In the first year, Zakat is due once on the full balance after income tax. In later years, ' : ''}${percent(retirement.post_threshold_rate ?? 1)} of the value counts.`),
    ...section(retirement.separation_age ? plans : [], `If you left an employer at ${retirement.separation_age} or later:`, `The plan of that employer (${labels(plans)}) is open to you without a penalty, so it counts from then.${others.length ? ` This doesn't apply to ${others.map(account => account.in_a_sentence).join(' or ')}.` : ''}`),
    ...section(contributions, `${labels(contributions)}:`, `You can take it out at any time, without tax. ${percent(retirement.roth_contributions_rate ?? 1)} of it counts.`),
    ...section(growth, `${labels(growth)}:`, retirement.roth_earnings_follow_traditional === false ? `${percent(retirement.roth_earnings_rate ?? 1)} of it counts.` : 'It follows the rule for your other retirement accounts.'),
    ...open.map(account => `**${account.label}:**\n${[
      account.why_open,
      'Cash in it counts in full.',
      rate < 1 ? `Money in it that you invested long term counts at ${percent(rate)}.` : 'So does money in it that you invested.',
    ].filter(Boolean).join(' ')}`),
    ...(country.education_savings && education_savings
      ? [`**${country.education_savings.label}:**\n${[
        education_savings.description,
        `[Source](${education_savings.reference.url}).`,
        education_savings.guidance?.basis === 'our_reading' ? `This is ZakatFlow's reading. ${education_savings.guidance.why}` : education_savings.guidance?.our_reading,
      ].filter(Boolean).join(' ')}`]
      : []),
  ];
  if (!sections.length) return '';
  return ['Zakat is due on what you fully own and can use (milk tām). Tax and penalties on early withdrawals make that hard to judge for retirement accounts.', ...sections].join('\n\n');
}

export const retirementContent: StepContent = {
  questionNumber: 8,
  title: "What retirement accounts do you have?",
  subtitle: "Accounts and pensions for later in life.",
  deepLink: "/methodology#retirement",
  learnMore: {
    title: 'Retirement accounts and complete ownership',
    content: getRetirementGuide,
  },
};

/** For methods that leave out jewelry people wear */
export const excessiveJewelry = {
  title: "Which jewelry counts",
  explanation: "Only customary jewelry that you wear is left out. Jewelry bought as an investment, or more than is customary where you live, counts. Source: SeekersGuidance, Must Women Pay Zakat on their Gold Jewelry?",
} as const;

export const preciousMetalsContent: StepContent = {
  questionNumber: 9,
  title: "What precious metals do you own?",
  subtitle: "Gold, silver, and other precious metals.",
  deepLink: "/methodology#metals",
  learnMore: {
    title: 'What counts, and at what value',
    content: ({ assets: { precious_metals: { jewelry } } }) => `Gold and silver are money by nature, so coins and bars always count.

**Jewelry:**
${jewelry.zakatable ? 'Your method counts all of it, also what you wear, because gold and silver stay money in any form.'
      : "Your method leaves out jewelry that you wear, if the amount is customary. Jewelry you bought as an investment, or have more of than is customary, counts. Enter it with the coins and bars."}

**Value:**
Only the metal counts, at today's price for its weight. Stones and craftsmanship don't.`,
  },

};

export const cryptoContent: StepContent = {
  questionNumber: 10,
  title: "What cryptocurrency do you own?",
  subtitle: "Bitcoin, Ethereum, staking, DeFi, and digital assets.",
  deepLink: "/methodology#crypto",
  learnMore: {
    title: 'What counts as crypto wealth',
    content: ({ assets: { crypto } }) => `**Coins used as money:**
Bitcoin, Ethereum and other major coins take the ruling of currency. Their full value counts.

**Tokens and NFTs you trade:**
They are goods for sale. Their full value counts. NFTs you keep as art are personal belongings and don't.

**Tokens you only use:**
A token you bought to use a service, and not to sell again, [doesn't count](https://www.islamicfinanceguru.com/articles/calculate-zakat-on-crypto-bitcoin-cryptocurrency).

**Staking:**
The coins you staked are still yours, so they count in full. Rewards count once you can take them out.

**Liquidity pools:**
${(crypto.liquidity_pool_rate ?? crypto.trading_rate) === 0
      ? 'What you put in is a stake in a project. It doesn\'t count while you hold it. Zakat is due on what you receive from it, and on what you sell it for.'
      : 'Count what you could take out today. That can be less than you put in.'}`,
  },
};

export const trustsContent: StepContent = {
  questionNumber: 11,
  title: "Do you have any trusts?",
  subtitle: "Revocable trusts, irrevocable trusts, and CLATs.",
  deepLink: "/methodology#trusts",
  learnMore: {
    title: "Trusts & The Question of Ownership",
    content: `Trusts require analyzing who holds **Milk** (ownership)—specifically **Raqabah** (legal title) and **Yad** (ability to access).

**Revocable Living Trusts:**
The Grantor retains full control and can revoke at any time. The trust is merely a legal shell.
→ **Fully Zakatable** — treat assets as personal property.

**Irrevocable Trusts:**
The Grantor theoretically gives up ownership to a Trustee.
• If the Grantor CANNOT access principal → **NOT Zakatable** (lacks Milk Tam)
• If the Grantor CAN access principal → **Zakatable**

**Note:** Being a "Grantor Trust" for tax purposes doesn't mean you owe Zakat. Zakat is based on access and ownership, not tax liability.

**CLATs (Charitable Lead Annuity Trusts):**
A "Split-Interest" trust where charity receives annuity for a set term, then remaining assets go to heirs.
• **During the term:** No Zakat—charity owns the usufruct, heirs lack possession
• **After the term:** Heirs begin paying Zakat when assets transfer`,
  },
};

export const realEstateContent: StepContent = {
  questionNumber: 12,
  title: "Do you have investment real estate?",
  subtitle: "Property for sale or generating rental income.",
  deepLink: "/methodology#realestate",
  learnMore: {
    title: 'What the property is for',
    content: ({ assets: { real_estate: { land_banking, rental_property, undecided } } }) => `**A home you live in:**
It is for personal use (qunya) and doesn't count.

**A property you rent out:**
Its value doesn't count, because it earns income like business equipment does. ${rental_property.income_rate ? `You pay ${percent(rental_property.income_rate)} of the net rent, by analogy with farmland.` : 'The rent you still have counts like cash.'}

**A property you plan to sell:**
It is goods for sale (ʿurūḍ al-tijārah), so its full value counts every year.

**Land you keep for its price to rise:**
${land_banking.zakatable ? 'Your method counts its full value every year.' : land_banking.description || 'Your method leaves it out while you keep it. Zakat is due once, on what you sell it for.'}

**Property you haven't decided about:**
${undecided?.zakatable ? `It counts every year, unless you bought it to live in ([${undecided.reference.authority}](${undecided.reference.url})).` : "Zakat may not be due until you firmly intend to sell. This is the view of [Shaykh Ibn 'Uthaymin](https://islamqa.info/en/answers/117711)."}

**Cars:**
Your own car doesn't count, also if you drive it for Uber or Lyft. What you earned with it is cash.`,
  },
};
export const businessContent: StepContent = {
  questionNumber: 13,
  title: "Do you own a business?",
  subtitle: "Business cash, inventory, and receivables.",
  deepLink: "/methodology#business",
  learnMore: {
    title: "Business Zakat",
    content: ({ liabilities: { method } }) => `**What's Zakatable:**
• Cash and bank balances
• Accounts receivable (money owed to you)
• Inventory (goods for sale at current selling price)
• Raw materials intended for sale

**What's NOT Zakatable:**
• Fixed assets (equipment, furniture, vehicles used in business)
• Real estate used for business operations
• Goodwill and intangible assets

${method === 'no_deduction' ? '' : `**What the business owes:**
Bills and loan payments that are due now lower your Zakat. Enter them under "What you owe".

`}**Inventory Valuation:**
Value at **current selling price**, not cost. This follows the treatment of trade goods in classical fiqh.`,
  },
};

export const illiquidAssetsContent: StepContent = {
  questionNumber: 14,
  title: "Do you have illiquid assets for sale?",
  subtitle: "Art, collectibles, or livestock held for sale.",
  deepLink: "/methodology#business",
  learnMore: {
    title: "Illiquid Assets & The Trade Goods Principle",
    content: `If you hold an asset **with the intention to sell for profit**, it's treated as trade goods and is Zakatable at market value.

**Examples of Zakatable Illiquid Assets:**
• Art or antiques held for investment/sale
• Collectibles (coins, stamps, memorabilia) for sale
• Livestock raised for sale

**Personal Use Exception:**
Items kept for personal enjoyment are NOT Zakatable:
• Art on your walls
• Your personal car
• Collectibles you're keeping

**The Nama' Requirement:**
Assets must have potential for growth to be Zakatable. Personal items lack Nama' and are exempt.`,
  },
};

export const debtOwedContent: StepContent = {
  questionNumber: 15,
  title: "Do others owe you money?",
  subtitle: "Personal loans you gave to others that you expect to collect.",
  deepLink: "/methodology#debts",
  learnMore: {
    title: 'Loans you gave',
    content: `**Good debt:**
The borrower is willing and able to pay you back.

**Bad debt:**
The borrower can't pay or denies the debt. Nothing is due until you have the money back.

**A loan you forgave:**
It is no longer yours, so it doesn't count.`,
  },
};

// [REPLACEMENT_6] - Liabilities (Deductible logic)
export const liabilitiesContent: StepContent = {
  questionNumber: 16,
  title: "What are your immediate expenses?",
  subtitle: "Debts and expenses that reduce your Zakatable amount.",
  deepLink: "/methodology#debts",
  learnMore: {
    title: 'What lowers your Zakat',
    content: ({ liabilities }) => liabilities.method === 'no_deduction'
      ? "Zakat is a right that attaches to the wealth itself, not to your balance after debts. So debts don't lower it."
      : `**What counts as a debt here:**
• Credit card balances and unpaid bills${{
        none: '',
        current: "\n• This month's mortgage payment. Later payments aren't due yet",
        annual: "\n• The next 12 months of mortgage and student loan payments. The rest of the loan isn't due yet",
      }[getMonthlyDebtTreatment({ liabilities }, liabilities.personal_debt.types?.housing)]}

**What doesn't:**
• ${getMonthlyDebtTreatment({ liabilities }, liabilities.personal_debt.types?.housing) === 'none' ? 'A mortgage, neither its payments nor its balance' : 'The full balance of a mortgage or student loan'}
• A 401(k) loan. You owe it to yourself

Without this limit, a long loan could cancel Zakat for someone who has plenty.`,
  },
  // Tips removed: Redundant with Intro
  tips: [],
};

// [REPLACEMENT_7] - Tax Content
export const taxContent: StepContent = {
  questionNumber: 17,
  title: "Do you have outstanding taxes?",
  subtitle: "Property taxes, late payments, or fines due.",
  learnMore: {
    title: "Tax Deductions",
    content: ({ liabilities: { method } }) => method === 'no_deduction'
      ? "Zakat is a right that attaches to the wealth itself, not to your balance after debts. So taxes don't lower it."
      : `**Deductible Taxes:**
• Property taxes due this year
• Late tax payments owed
• Tax fines or penalties due

These reduce your Zakatable wealth because they are immediate obligations.

**NOT Deductible:**
Estimated future tax liability is not deductible—only amounts actually due today.`,
  },
};

// =============================================================================
// RESULTS SECTION
// =============================================================================

export const resultsContent: StepContent = {
  questionNumber: 18,
  title: "Your Zakat Obligation",
  subtitle: "Based on your financial information.",
};
