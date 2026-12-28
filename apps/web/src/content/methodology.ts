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
 * What is true for every method, and where an idea comes from.
 *
 * What a method does is never written here, because it would go out of date when its config changes.
 * methodComparison.ts reads it from the configs.
 */

interface Item { label: string; text: string }

export const header = {
    title: "Methodology and sources",
    intro: "Scholars agree that Zakat is due, and differ on what counts. This page shows what each method in ZakatFlow counts, why, and where the methods differ.",
    boundary: "ZakatFlow gives you calculations, not fatwas. Ask a qualified scholar about your own situation.",
};

export const methods = {
    id: "methods",
    title: "The methods",
    intro: "ZakatFlow doesn't rank the methods or recommend one. Use the scholar, organization or school that you follow. Select a method to see all of its rules.",
};

export const explorer = {
    id: "explorer",
    title: "The rules of one method",
    intro: "\"Why?\" opens the reason and the sources. Where no published source settles a rule, we had to decide. Those rules, or parts of them, are marked as our reading.",
};

export const principles = {
    id: "principles",
    title: "When Zakat is due on wealth",
    intro: "Zakat is due on wealth that meets five conditions.",
    conditions: [
        {
            title: "You fully own it (Milk Tām)",
            description: "You have the legal title (raqabah) and you can use it (yad). An employer match that hasn't vested is not yours yet.",
        },
        {
            title: "You can use it freely (Qudrah ʿalā al-Taṣarruf)",
            description: "No legal barrier or heavy penalty stands between you and the money. Scholars differ on how much a penalty matters, and this is why the methods treat retirement accounts differently.",
        },
        {
            title: "It can grow (Namāʾ)",
            description: "Cash, investments and goods for sale can grow. Things for personal use (qunya), such as clothes and furniture, don't count.",
        },
        {
            title: "It reaches the minimum (Nisab)",
            description: "Together, your Zakatable wealth is worth at least a set weight of gold or silver.",
        },
        {
            title: "A year has passed (Hawl)",
            description: "You have had it for one lunar year, or for one solar year at a slightly higher rate.",
        },
    ],
    malDimar: {
        title: "Wealth out of your reach (Māl Ḍimār)",
        description: "Wealth that you own but can't get, or may never see again, such as a loan that may not be repaid, a frozen account or money in a court case. It doesn't count until you have it back. Scholars differ on whether Zakat is then due for the years before.",
    },
};

export const nisab = {
    id: "nisab",
    title: "The minimum (Nisab)",
    intro: "Nisab is the least wealth on which Zakat is due. If you have less, you don't owe Zakat.",
    history: "The Prophet Muhammad (ﷺ) set it at 20 mithqals of gold and 200 dirhams of silver. Scholars convert these to grams a little differently.",
    choice: "In his time, the two were worth about the same. Today silver is worth much less, so the silver standard asks more people to give. Many scholars prefer it as better for the poor (anfaʿ li'l-fuqarāʾ). Others prefer gold, because it has kept its value.",
    settings: "ZakatFlow starts with the standard of your method. You can change it in Settings.",
};

export const hawl = {
    id: "hawl",
    title: "The Zakat year (Hawl)",
    intro: "Zakat is due once a year. The year starts on the day your wealth first reaches the nisab.",
    calendar: {
        title: "Lunar or solar year",
        text: "The rate is 2.5% for a lunar year of 354 days. A solar year is 11 days longer, so its rate is a little higher and the total over a lifetime stays the same.",
        formula: "2.5% × (365.25 ÷ 354.37) ≈ 2.577%",
    },
};

export const liquid = {
    id: "liquid",
    title: "Cash and bank accounts",
    intro: "Money today does what gold and silver coins did, so all of it counts. Use the balances on your Zakat date.",
    list: [
        { label: "Checking and savings", text: "The full balance." },
        { label: "Cash at home, PayPal and Venmo", text: "The full amount." },
        { label: "Foreign currency", text: "Its value in your own currency on your Zakat date." },
    ] as Item[],
    interest: {
        title: "Interest (riba)",
        text: "Interest isn't yours to keep, so leave it out. Give it to charity, separately from your Zakat.",
    },
};

export const metals = {
    id: "metals",
    title: "Gold and silver",
    intro: "Coins, bars and digital gold always count. Only the metal has a value for Zakat, at today's price for its weight. Stones and craftsmanship don't.",
    jewelry: "Jewelry kept as savings, or more than is customary where you live, counts with every method.",
};

export const stocks = {
    id: "stocks",
    title: "Shares and funds",
    intro: "What counts depends on why you have the shares.",
    trading: {
        title: "Shares you trade",
        text: "They are goods for sale (ʿurūḍ al-tijārah), so every method counts their full value.",
    },
    estimate: {
        title: "Where the estimates come from",
        paragraphs: [
            "Many scholars count only your part of what a company has that is Zakatable: its cash, its goods for sale and the money it is owed. AAOIFI Shariah Standard 35 allows an estimate when the figures aren't known. We found no source in which it sets a percentage.",
            "Sheikh Joe Bradford reports a market survey that puts this part at 25% to 30% of the price, and uses 30%. NZF studied large UK companies and uses 25%. Where another method uses one of these figures, it is an estimate too.",
        ],
    },
    funds: {
        title: "Bonds and gold funds",
        text: "The estimates are for shares only. A bond is money owed to you, so its principal counts in full. So does a fund that holds gold.",
    },
};

export const retirement = {
    id: "retirement",
    title: "Retirement accounts",
    intro: "You own a 401(k) or an IRA, but taking the money out early costs you tax and a penalty. Classical books don't mention such accounts, so scholars differ on what this means for Zakat.",
    vested: "Only the vested balance is yours. An employer match counts once it vests.",
    custodial: "A plan or account that legally belongs to your child, such as an UTMA or UGMA account, isn't part of your Zakat. Leave it out.",
};

export const crypto = {
    id: "crypto",
    title: "Crypto",
    intro: "Use the price on your Zakat date, not the price you paid.",
    list: [
        { label: "Coins used as money, such as Bitcoin, Ethereum and stablecoins", text: "Every method counts them like money, at their full value." },
        { label: "Tokens and NFTs you trade", text: "They are goods for sale, so their full value counts." },
        { label: "Tokens and NFTs you only use or keep", text: "They are personal belongings and don't count." },
        { label: "Staking", text: "The coins you staked are still yours, so they count. Rewards count once you can take them out." },
    ] as Item[],
};

export const realEstate = {
    id: "realestate",
    title: "Property",
    intro: "What counts depends on what the property is for.",
    types: [
        { title: "Your home", text: "It is for personal use (qunya), so it doesn't count. Scholars agree on this. A holiday home for your own use doesn't count either." },
        { title: "Property you plan to sell", text: "It is goods for sale, so its full value counts every year." },
    ],
};

export const business = {
    id: "business",
    title: "Business",
    intro: "Zakat is due on what the business trades with, not on what it works with.",
    zakatable: {
        title: "What counts",
        list: ["Cash and bank balances", "Goods for sale, at today's selling price", "Raw materials and unfinished goods", "Unpaid invoices for goods, if you expect to be paid"],
    },
    notZakatable: {
        title: "What doesn't",
        list: ["Equipment, furniture and vehicles", "Buildings that the business uses", "Patents, trademarks and goodwill, unless you are selling them"],
    },
};

export const debts = {
    id: "debts",
    title: "Money owed to you, and what you owe",
    neverDeducted: {
        title: "What no method takes off",
        list: ["The full balance of a mortgage or student loan", "A loan from your own 401(k), because you owe it to yourself"],
    },
};

export const trusts = {
    id: "trusts",
    title: "Trusts",
    intro: "Money in a trust counts for the person who can take it out.",
    list: [
        { label: "Revocable trust", text: "The person who set it up can take the money back, so it counts for them." },
        { label: "Irrevocable trust", text: "The person who set it up has given the money away. It counts for a beneficiary who can take it out, and not for one who can't yet." },
        { label: "Trustees", text: "They manage the money and don't own it, so they owe no Zakat on it." },
        { label: "Charitable endowment (waqf)", text: "Nobody owns it, so no Zakat is due." },
    ] as Item[],
};

export const references = {
    id: "references",
    title: "Books and standards",
    intro: "The sources of each rule are under \"Why?\" in the rules of each method. Many of them draw on these works.",
    list: [
        { name: "Al-Hidayah and Radd al-Muhtar", text: "Al-Marghinani and Ibn Abidin, on the Hanafi school." },
        { name: "Al-Muwatta and Al-Mudawwana", text: "Imam Malik, on the Maliki school." },
        { name: "Al-Majmu and Tuhfat al-Muhtaj", text: "Al-Nawawi and Ibn Hajar al-Haytami, on the Shafi'i school." },
        { name: "Al-Mughni and Al-Insaf", text: "Ibn Qudamah and Al-Mardawi, on the Hanbali school." },
        { name: "Fiqh al-Zakah", text: "Dr. Yusuf Al-Qaradawi's comparative study.", link: { url: "https://monzer.kahf.com/books/english/fiqhalzakah_vol1.pdf", display: "English translation, volume 1 (PDF)" } },
        { name: "Simple Zakat Guide", text: "Sheikh Joe Bradford, 3rd edition, 2022.", link: { url: "https://simplezakatguide.com/", display: "simplezakatguide.com" } },
        { name: "Recommendations of AMJA's 16th Imams' Conference", text: "On retirement accounts, shares, bonds and the solar year. AMJA says that they are not its final resolutions.", link: { url: "https://www.amjaonline.org/declaration-articles/recommendations-of-the-16-th-annual-imams-conference-on-contemporary-financial-issues-real-estate-and-retirement-accounts", display: "Items 34 to 38, 2019" } },
        { name: "Fatwas of the Assembly of Muslim Jurists of America (AMJA)", text: "Answers of its scholars, which differ on some points.", link: { url: "https://www.amjaonline.org", display: "amjaonline.org" } },
        { name: "Guidance of the National Zakat Foundation (NZF)", text: "For Zakat in the UK. NZF has not reviewed or endorsed ZakatFlow.", link: { url: "https://nzf.org.uk", display: "nzf.org.uk" } },
        { name: "Resolutions of the International Islamic Fiqh Academy", text: "On shares, rented property and retirement funds.", link: { url: "https://iifa-aifi.org/en/32294.html", display: "Resolution 28, on shares" } },
        { name: "AAOIFI Shariah Standard 35", text: "The standard on Zakat for Islamic financial institutions." },
    ],
};
