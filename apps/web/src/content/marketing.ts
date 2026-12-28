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

export const landing = {
    headline: 'Calculate your Zakat',
    subhead: 'Enter what you own and owe. Get your Zakat by the method you follow, with a report that shows how it was worked out.',
    sampleReport: 'See a sample report (PDF)',
    reassurance: 'Free. No account needed.',
    example: {
        heading: 'See where your Zakat comes from',
        intro: (assets: string, zakat: string) => `A family with ${assets} in assets owes ${zakat} by Sheikh Joe Bradford's method.`,
        link: 'See the same family by every method',
    },
    waysToStart: {
        heading: 'Three ways to add your amounts',
        items: [
            { title: 'Type them in', description: 'Answer one page of questions at a time, or enter a few totals for a quick estimate.' },
            { title: 'Upload a statement', description: 'AI reads the amounts from a bank or investment statement. We don\'t keep the file.' },
            { title: 'Link a bank', description: 'Sign in, then link your account through Plaid to bring in the balance.' },
        ],
    },
    methods: {
        heading: 'Choose the method you follow',
        link: 'Compare the methods',
    },
    assets: {
        heading: 'What you can include',
        names: [
            'Cash', 'Investments', 'Retirement accounts', 'Crypto', 'Gold and silver', 'Business assets',
            'Real estate', 'Trusts', 'Money owed to you', 'Other assets',
        ],
    },
    privacy: {
        heading: 'Where your amounts are kept',
        items: [
            { title: 'Without an account', description: 'Encrypted in this browser. They can be lost when you close it or clear its data.' },
            { title: 'With an account', description: 'Encrypted before they are saved. Your accounts and donations open on any device. A Zakat report opens only in the browser that saved it, so download a copy.' },
            { title: 'With a recovery phrase', description: "Only you can open your accounts and donations. If you lose the 12 words, we can't recover them." },
        ],
        link: 'Read the privacy policy',
        sourceLink: 'See the source code',
    },
} as const;
