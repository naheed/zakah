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
    intro: "Choose the method you follow to see what it counts, why, and its sources.",
    boundary: "ZakatFlow gives you calculations, not fatwas. Ask a qualified scholar about your own situation.",
};

export const explorer = {
    id: "explorer",
    title: "The rules of your method",
    note: "Where no published source settles a rule, we had to decide. Those rules are marked as our reading.",
};

export const differences = {
    id: "differences",
    title: "Where methods differ",
    intro: "These four questions usually change the result most. To see any other rule of a method, choose it above.",
};

export const shared = {
    id: "shared",
    title: "What every method agrees on",
    list: [
        { label: "When Zakat is due", text: "You fully own the wealth and can use it, it can grow, it reaches the minimum (nisab), and a year (hawl) has passed." },
        { label: "The rate", text: "2.5% for a lunar year. A solar year is 11 days longer, so its rate is about 2.58%." },
        { label: "What always counts", text: "Cash, gold and silver kept as savings, shares you trade, and goods or property you plan to sell." },
        { label: "What never counts", text: "Your home, your car, clothes, furniture and the equipment of a business." },
        { label: "Interest (riba)", text: "It isn't yours to keep. Leave it out, and give it to charity separately from your Zakat." },
        { label: "Your debts", text: "The full balance of a mortgage or student loan is never taken off. Methods differ only on the payments that are due." },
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
