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

import { ZAKAT_PRESETS, type Madhab, type ZakatMethodologyConfig } from '@zakatflow/core';

/** The general guidance of a page, for someone who follows this method */
export const getLearnMore = ({ learnMore }: StepContent, method: ZakatMethodologyConfig) =>
  typeof learnMore?.content === 'function' ? learnMore.content(method) : learnMore?.content ?? '';

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

export interface StepContent {
  questionNumber: number;
  title: string;
  subtitle: string;
  learnMore?: {
    title: string;
    /** General guidance. What depends on the method is a function of it, so that people only read about their own. */
    content: string | ((method: ZakatMethodologyConfig) => string);
  };
  /** Methodology-specific intro shown immediately below header */
  introByMethodology?: {
    /** For methods without a text of their own. Only what holds for all of them belongs here. */
    balanced?: {
      summary: string;
      deepLink?: string;
    };
    bradford?: {
      summary: string;
      deepLink?: string;
    };
    hanafi?: {
      summary: string;
      deepLink?: string;
    };
    shafii?: {
      summary: string;
      deepLink?: string;
    };
    maliki?: {
      summary: string;
      deepLink?: string;
    };
    hanbali?: {
      summary: string;
      deepLink?: string;
    };
    amja?: {
      summary: string;
      deepLink?: string;
    };
    qaradawi?: {
      summary: string;
      deepLink?: string;
    };
    tahir_anwar?: {
      summary: string;
      deepLink?: string;
    };
    uk_nzf?: {
      summary: string;
      deepLink?: string;
    };
  };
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
  introByMethodology: {
    balanced: {
      summary: "We recommend silver standard to ensure no eligible Zakat is missed. This follows the precautionary principle (aḥwaṭ) used by most relief organizations.",
      deepLink: "/methodology#nisab",
    },
    hanafi: {
      summary: "The Hanafi school uses silver standard (612.36g) for cash/mixed assets and gold standard for gold holdings only. This ensures Zakat benefits more recipients.",
      deepLink: "/methodology#nisab",
    },
    shafii: {
      summary: "The Shafi'i preset defaults to the gold standard (85g) for cash and mixed assets, though you can switch to silver in Settings.",
      deepLink: "/methodology#nisab",
    },
    maliki: {
      summary: "The Maliki preset defaults to the gold standard (85g) for cash and mixed assets, though you can switch to silver in Settings.",
      deepLink: "/methodology#nisab",
    },
    hanbali: {
      summary: "Hanbali view uses silver standard (595g). Ensures the obligation is met using the more conservative threshold.",
      deepLink: "/methodology#nisab",
    },
    qaradawi: {
      summary: "Dr. Al-Qaradawi's view uses the gold standard (85g of gold), so that people with modest savings don't owe Zakat.",
      deepLink: "/methodology#nisab",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: the silver standard is the default (612.36g). You can switch to gold (87.48g) in Settings.",
      deepLink: "/methodology#nisab",
    },
  },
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
• Adjusted rate of 2.577%

**Why the Rate Difference?**
The solar year is 11 days longer. To prevent shortchanging Zakat recipients over a lifetime (33 solar years ≈ 34 lunar years), the rate is adjusted:

**2.5% × (365.25 ÷ 354.37) ≈ 2.577%**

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
  introByMethodology: {
    balanced: {
      summary: "All cash and bank balances are fully Zakatable. Interest earned is 'impure' money—donate it separately without counting as Zakat.",
      deepLink: "/methodology#liquid",
    },
    hanafi: {
      summary: "Fiat currency takes the ruling of gold/silver. Your entire closing balance is Zakatable. Interest must be purified and donated separately.",
      deepLink: "/methodology#liquid",
    },
    shafii: {
      summary: "All liquid assets are fully Zakatable. Interest is impure and must be donated separately to charity.",
      deepLink: "/methodology#liquid",
    },
    maliki: {
      summary: "Cash and equivalents are fully Zakatable. Interest (Riba) must be purified through charitable donation.",
      deepLink: "/methodology#liquid",
    },
    hanbali: {
      summary: "All accessible cash is Zakatable. Interest earnings must be donated to charity (not as Zakat).",
      deepLink: "/methodology#liquid",
    },
  },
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
  introByMethodology: {
    bradford: {
      summary: "Long-term investments use the 30% rule (effective 0.75% rate). Only company's liquid assets are Zakatable, not full market cap. Active traders pay on full value.",
      deepLink: "/methodology#stocks",
    },
    qaradawi: {
      summary: "Long-term investments use the 30% rule (effective 0.75% rate). Only company's liquid assets are Zakatable, not full market cap. Active traders pay on full value.",
      deepLink: "/methodology#stocks",
    },
    hanafi: {
      summary: "All investments are valued at 100% market value. Unvested RSUs and options you haven't exercised are exempt, because you don't own the shares yet.",
      deepLink: "/methodology#stocks",
    },
    shafii: {
      summary: "Zakat on 100% of market value for all investments. The company's assets are valued through your share ownership.",
      deepLink: "/methodology#stocks",
    },
    maliki: {
      summary: "All shares are Zakatable every year at 100% of market value, whether held long term or traded. You don't wait for a sale.",
      deepLink: "/methodology#stocks",
    },
    hanbali: {
      summary: "Stocks are Zakatable at 100% market value. Intent (Niyyah) is key—trade stocks vs. investment stocks.",
      deepLink: "/methodology#stocks",
    },
    amja: {
      summary: "Long-term shares are not Zakatable themselves; pay Zakat on the dividends you keep. Active traders pay on full market value.",
      deepLink: "/methodology#stocks",
    },
    tahir_anwar: {
      summary: "All shares are Zakatable at 100% of market value, whether held long term or traded.",
      deepLink: "/methodology#stocks",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: long-term shares count at 25% of their market value, including those in a stocks and shares ISA. Shares you bought to resell count in full.",
      deepLink: "/methodology#stocks",
    },
  },
  learnMore: {
    title: 'Shares, funds and bonds',
    content: ({ assets: { investments: { passive_investments: { rate } } } }) => `Whether you trade shares or keep them says what they are to you.

**Shares you trade:**
They are goods for sale (ʿurūḍ al-tijārah), so Zakat is due on their full value.

**Shares you keep:**
${rate === 1 ? 'Your method also counts these at their full value.'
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
/** A method's own ruling on 529 plans. Without one, a method that counts what you could take out today follows AMJA's. */
function getEducationRule(own: ZakatMethodologyConfig['assets']['education_savings'], { zakatability }: ZakatMethodologyConfig['assets']['retirement']): string {
  const rule = own ?? (zakatability === 'net_accessible' ? ZAKAT_PRESETS.amja.assets.education_savings : undefined);
  if (!rule) return '';
  return `\n\n**529 college savings plan:**\n${rule.description} [Source](${rule.reference.url}).${rule.zakatability === 'net_accessible' ? ' Enter it with your cash.' : ''}`;
}

export const retirementContent: StepContent = {
  questionNumber: 8,
  title: "What retirement accounts do you have?",
  subtitle: "401(k), IRA, Roth, HSA, and other tax-advantaged accounts.",
  introByMethodology: {
    bradford: {
      summary: "Traditional 401(k)/IRA under 59½ are exempt—early withdrawal penalties make them inaccessible wealth (māl ḍimār). Roth contributions are accessible at any age, so 30% of what you put in is Zakatable.",
      deepLink: "/methodology#retirement",
    },
    hanafi: {
      summary: "The Hanafi school views retirement accounts as Zakatable on the net accessible amount. Zakat is due on what you could withdraw today (balance minus taxes and penalties).",
      deepLink: "/methodology#retirement",
    },
    shafii: {
      summary: "Zakat is due on the net accessible amount (balance minus taxes/penalties). Ownership exists despite restrictions.",
      deepLink: "/methodology#retirement",
    },
    maliki: {
      summary: "Retirement assets are Zakatable on the net accessible amount.",
      deepLink: "/methodology#retirement",
    },
    hanbali: {
      summary: "Wealth is owned once vested. Calculate Zakat on net accessible value (after tax/penalty deductions).",
      deepLink: "/methodology#retirement",
    },
    amja: {
      summary: "Zakat is due on what you could withdraw today (balance minus taxes and penalties). Roth contributions are fully Zakatable.",
      deepLink: "/methodology#retirement",
    },
    qaradawi: {
      summary: "Zakat is due on the net accessible amount (balance minus taxes and penalties). Roth contributions are fully Zakatable.",
      deepLink: "/methodology#retirement",
    },
    tahir_anwar: {
      summary: "Your full vested balance is Zakatable, including Roth contributions.",
      deepLink: "/methodology#retirement",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: pensions count at any age, on the share of the fund held in Zakatable assets. US accounts have no UK fund type, so they count at 27%, the share for an equity fund.",
      deepLink: "/methodology#retirement",
    },
  },
  learnMore: {
    title: 'Retirement accounts and complete ownership',
    content: ({ assets: { retirement, education_savings, investments: { passive_investments: { rate } } } }) => `Zakat is due on what you fully own and can use (milk tām). Tax and penalties on early withdrawals make that hard to judge for retirement accounts.

${retirement.zakatability === 'conditional_age' ? `**401(k) and traditional IRA before age 59½:**
The 10% penalty and the tax stand between you and the money. That resembles wealth out of reach (māl ḍimār), so it doesn't count yet.

**After age 59½:**
In the first year, Zakat is due once on the full balance after income tax. In later years, ${percent(retirement.post_threshold_rate ?? 1)} of the value counts.
${retirement.separation_age ? `
**If you left an employer at ${retirement.separation_age} or later:**
Its 401(k) or 403(b) has no penalty anymore, so it counts from then. An IRA still waits until 59½.
` : ''}
` : ''}**Roth IRA:**
• **What you put in** can be taken out at any time, without tax. ${percent(retirement.roth_contributions_rate ?? 1)} of it counts.
• **The growth** follows the rule for your other retirement accounts.

**HSA:**
You own it and can use it for medical costs, so cash in it counts in full.${rate < 1 ? ` Money in it that you invested long term counts at ${percent(rate)}.` : ' So does money in it that you invested.'} FSAs and HRAs belong to your employer and don't count.${getEducationRule(education_savings, retirement)}`,
  },
  tips: [
    {
      summary: "401(k) loan? That money is now cash in hand and Zakatable. The loan is NOT deductible—you owe it to yourself.",
      variant: "warning",
    },
  ],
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
  introByMethodology: {
    bradford: {
      summary: "Investment bullion is always Zakatable at melt value. Personal jewelry follows the precautionary (Ahwat) approach—enter it separately and we'll include it to be safe.",
      deepLink: "/methodology#metals",
    },
    hanafi: {
      summary: "All gold and silver is Zakatable at melt value—both investment bullion AND personal jewelry. Gold/silver are inherently 'growing wealth' (Nāmī) regardless of form.",
      deepLink: "/methodology#metals",
    },
    shafii: {
      summary: "Investment bullion is Zakatable. Personal jewelry for permissible adornment is EXEMPT—unless excessive (beyond local custom/'urf) or held for hoarding.",
      deepLink: "/methodology#metals",
    },
    maliki: {
      summary: "Investment bullion is Zakatable. Personal jewelry for adornment is EXEMPT. 'Excessive' jewelry (Isrāf) or investment jewelry is Zakatable.",
      deepLink: "/methodology#metals",
    },
    hanbali: {
      summary: "Investment bullion is Zakatable. Personal jewelry for permissible use is EXEMPT. Jewelry held for investment or hoarding (Kanz) is Zakatable.",
      deepLink: "/methodology#metals",
    },
    amja: {
      summary: "Investment bullion is Zakatable. Personal jewelry for permissible use is EXEMPT.",
      deepLink: "/methodology#metals",
    },
    qaradawi: {
      summary: "Investment bullion is Zakatable. Personal jewelry is EXEMPT, though paying on it is recommended; hoarded or excessive jewelry is Zakatable.",
      deepLink: "/methodology#metals",
    },
    tahir_anwar: {
      summary: "All gold and silver is Zakatable at melt value, both bullion and jewelry you wear.",
      deepLink: "/methodology#metals",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: all gold and silver is Zakatable, including jewelry you wear.",
      deepLink: "/methodology#metals",
    },
  },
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
  introByMethodology: {
    bradford: {
      summary: "Currency coins (BTC/ETH) and traded tokens are Zakatable at market value. Under Sheikh Joe Bradford, DeFi liquidity pool principal is exempt while held (Zakat is due on claimed yield or proceeds upon sale).",
      deepLink: "/methodology#crypto",
    },
    hanafi: {
      summary: "Any crypto asset with market value that can be exchanged is generally considered 'Māl' (wealth) and is Zakatable at market value.",
      deepLink: "/methodology#crypto",
    },
    shafii: {
      summary: "Crypto is analogous to currency (thaman) or trade goods. Market value on your Zakat date is fully Zakatable.",
      deepLink: "/methodology#crypto",
    },
    maliki: {
      summary: "Crypto is Zakatable every year at its full market value, whether you hold or trade it. You don't wait for a sale.",
      deepLink: "/methodology#crypto",
    },
    hanbali: {
      summary: "Crypto is treated as trade goods if held for profit. Full market value is Zakatable. Staking rewards are Zakatable when vested.",
      deepLink: "/methodology#crypto",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: crypto is Zakatable at its full market value on your Zakat date.",
      deepLink: "/methodology#crypto",
    },
    amja: {
      summary: "AMJA has not ruled on crypto itself, so this method follows the general view: crypto is Zakatable at its full market value on your Zakat date, including what you hold in a liquidity pool. Staking rewards count once you can access them.",
      deepLink: "/methodology#crypto",
    },
    qaradawi: {
      summary: "By this method, crypto is Zakatable at its full market value on your Zakat date, including what you hold in a liquidity pool. Staking rewards count once you can access them.",
      deepLink: "/methodology#crypto",
    },
    tahir_anwar: {
      summary: "By this method, crypto is Zakatable at its full market value on your Zakat date, including what you hold in a liquidity pool. Staking rewards count once you can access them.",
      deepLink: "/methodology#crypto",
    },
  },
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
  introByMethodology: {
    balanced: {
      summary: "Revocable trusts are fully Zakatable (you own the assets). Irrevocable trusts are only Zakatable if you have access to the principal.",
      deepLink: "/methodology#trusts",
    },
    hanafi: {
      summary: "Ownership (Milk) is the key. If you control the trust assets, Zakat is due. If ownership is transferred completely to beneficiaries, they pay Zakat.",
      deepLink: "/methodology#trusts",
    },
    shafii: {
      summary: "Zakat follows ownership. If the trust assets are technically yours to access/revoke, Zakat is mandatory on them.",
      deepLink: "/methodology#trusts",
    },
    maliki: {
      summary: "Ownership (Milk) determines Zakat. Grantor trusts where you retain control are Zakatable.",
      deepLink: "/methodology#trusts",
    },
    hanbali: {
      summary: "Emphasis on Niyyah (intent). If you can access/dispose of trust assets, they are Zakatable.",
      deepLink: "/methodology#trusts",
    },
  },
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
  introByMethodology: {
    bradford: {
      summary: "Rental properties: Pay Zakat on net rental income, not property value. Active flipping: 100% of market value. Inactive land held for investment is exempt annually and assessed once upon sale.",
      deepLink: "/methodology#realestate",
    },
    hanafi: {
      summary: "Rental property itself is exempt (productive asset). The accumulated rental income is Zakatable. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    shafii: {
      summary: "No Zakat on the value of rental property. Zakat is due on the rental income designated for savings. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    qaradawi: {
      summary: "Pay 10% of net rental income, by analogy with farmland, and nothing on the property's value. Property held for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: property and land bought to resell, or for its price to rise, count at full market value. For a rental property, only the rent you still hold counts.",
      deepLink: "/methodology#realestate",
    },
    maliki: {
      summary: "No Zakat on the value of a rental property. Zakat is due on the rental income you still hold. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    hanbali: {
      summary: "No Zakat on the value of a rental property. Zakat is due on the rental income you still hold. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    amja: {
      summary: "No Zakat on the value of a rental property. Zakat is due on the rental income you still hold. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
    tahir_anwar: {
      summary: "No Zakat on the value of a rental property. Zakat is due on the rental income you still hold. Property for sale, and land held for its price to rise, count at full market value.",
      deepLink: "/methodology#realestate",
    },
  },
  learnMore: {
    title: 'What the property is for',
    content: ({ assets: { real_estate: { land_banking, rental_property, undecided } } }) => `**A home you live in:**
It is for personal use (qunya) and doesn't count.

**A property you rent out:**
Its value doesn't count, because it earns income like business equipment does. ${rental_property.income_rate ? `You pay ${percent(rental_property.income_rate)} of the net rent, by analogy with farmland.` : 'The rent you still have counts like cash.'}

**A property you plan to sell:**
It is goods for sale (ʿurūḍ al-tijārah), so its full value counts every year.

**Land you keep for its price to rise:**
${land_banking.zakatable ? 'Your method counts its full value every year.' : 'Your method leaves it out while you keep it (Simple Zakat Guide, p. 64). Zakat is due once, on what you sell it for.'}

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
  introByMethodology: {
    balanced: {
      summary: "Zakat is due on current assets (Cash + Inventory + Receivables) minus short-term liabilities. Fixed assets (machines, furniture) are exempt.",
      deepLink: "/methodology#business",
    },
    hanafi: {
      summary: "Trade goods (Urud al-Tijarah) are Zakatable at current market value. Raw materials and finished goods are included; equipment is exempt.",
      deepLink: "/methodology#business",
    },
    shafii: {
      summary: "Business assets held for trade are Zakatable: cash, inventory, and money customers owe you. Debts are not taken off.",
      deepLink: "/methodology#business",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: business cash, stock, raw materials and unpaid invoices for goods count. Money owed for services does not count until it is paid, so leave it out. Fixed assets do not count.",
      deepLink: "/methodology#business",
    },
  },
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
  introByMethodology: {
    balanced: {
      summary: "Assets held for sale are trade goods—Zakatable at current market value. Items kept for personal enjoyment are exempt.",
      deepLink: "/methodology#business",
    },
    hanafi: {
      summary: "Trade goods (ʿurūḍ al-tijārah) are Zakatable at year-end market value. Personal collectibles are exempt.",
      deepLink: "/methodology#business",
    },
    shafii: {
      summary: "Trade goods are Zakatable annually at market value. Personal use items (qunya) are exempt.",
      deepLink: "/methodology#business",
    },
    maliki: {
      summary: "Items you hold to sell are Zakatable every year at market value. You don't wait for a sale. Items kept for personal use are exempt.",
      deepLink: "/methodology#business",
    },
    hanbali: {
      summary: "Trade goods are Zakatable at year-end market value. Intent to sell is key—changing intent to personal use breaks the cycle.",
      deepLink: "/methodology#business",
    },
  },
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
  introByMethodology: {
    balanced: {
      summary: "Good debt (collectible) is Zakatable annually. Bad debt (unlikely to be collected) is only Zakatable when actually recovered—for one year only.",
      deepLink: "/methodology#debts",
    },
    hanafi: {
      summary: "Good debt is Zakatable annually. Money you may never see is not Zakatable, and nothing is due for the past years. Once it is repaid, it counts with your other wealth.",
      deepLink: "/methodology#debts",
    },
    tahir_anwar: {
      summary: "Good debt is Zakatable annually. Money you may never see is not Zakatable, and nothing is due for the past years. Once it is repaid, it counts with your other wealth.",
      deepLink: "/methodology#debts",
    },
    shafii: {
      summary: "Good debt is Zakatable annually. For a bad debt that is repaid, the stronger view in the school is Zakat for every year it was owed. Each year counts what is left after the Zakat of the year before.",
      deepLink: "/methodology#debts",
    },
    maliki: {
      summary: "A personal loan is not Zakatable while it is owed to you. When it is repaid, Zakat is due once, for one year. Money that customers owe your trading business counts every year, so enter it under business.",
      deepLink: "/methodology#debts",
    },
    hanbali: {
      summary: "Good debt is Zakatable annually. For a bad debt that is repaid, two views are reported from Imam Ahmad: nothing for the past years, or Zakat for all of them. This calculator follows the second, which [Al-Insaf calls the correct view of the school](https://shamela.ws/book/808/213). Each year counts what is left after the Zakat of the year before.",
      deepLink: "/methodology#debts",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: loans you expect to get back count now. Unpaid wages, dowry and inheritance count once you receive them.",
      deepLink: "/methodology#debts",
    },
  },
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
  introByMethodology: {
    bradford: {
      summary: "Under Sheikh Joe Bradford, only currently due payments (this month's mortgage, living expenses, and student loan installment, plus credit cards and unpaid bills due now) are deductible. Future installments do not reduce your Zakatable wealth.",
      deepLink: "/methodology#debts",
    },
    hanafi: {
      summary: "Debts reduce your Zakatable wealth. Enter one month's mortgage and student loan payments, and we deduct the next 12 months of each. We deduct one month of living costs, plus cards and bills in full.",
      deepLink: "/methodology#debts",
    },
    shafii: {
      summary: "Debts do NOT reduce your Zakatable wealth. Zakat is attached to the asset itself, not your net worth.",
      deepLink: "/methodology#debts",
    },
    maliki: {
      summary: "Debts are deductible only if you own nothing else beyond your needs that could pay them. We deduct the next 12 months of mortgage and student loan payments, one month of living costs, and cards and bills in full.",
      deepLink: "/methodology#debts",
    },
    hanbali: {
      summary: "Debts reduce your Zakatable wealth. Enter one month's mortgage and student loan payments, and we deduct the next 12 months of each. We deduct one month of living costs, plus cards and bills in full.",
      deepLink: "/methodology#debts",
    },
    amja: {
      summary: "Only payments due now are deductible: this month's mortgage, living costs and student loan installment, plus cards and bills in full.",
      deepLink: "/methodology#debts",
    },
    tahir_anwar: {
      summary: "Deduct what is due now: this month's mortgage, living costs and student loan installment, plus cards and bills in full.",
      deepLink: "/methodology#debts",
    },
    qaradawi: {
      summary: "Debts due within the coming year are deductible. Enter one month's mortgage, student loan payment and living costs, and we deduct the next 12 months of each.",
      deepLink: "/methodology#debts",
    },
    uk_nzf: {
      summary: "UK, based on NZF's published guidance: enter one month's mortgage and student loan payments, without the interest, and we deduct the next 12 months of each. Leave out a debt you can comfortably repay after paying Zakat. Bills already due are deducted, but upcoming living costs are not.",
      deepLink: "/methodology#debts",
    },
  },
  learnMore: {
    title: 'What lowers your Zakat',
    content: ({ liabilities: { method, personal_debt: { types } } }) => method === 'no_deduction'
      ? "Zakat is a right that attaches to the wealth itself, not to your balance after debts. So debts don't lower it."
      : `**What counts as a debt here:**
• Credit card balances and unpaid bills
• ${types?.housing === 'current_due' ? "This month's mortgage payment. Later payments aren't due yet" : 'The next 12 months of mortgage and student loan payments. The rest of the loan isn\'t due yet'}

**What doesn't:**
• The full balance of a mortgage or student loan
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
