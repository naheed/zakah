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

import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Labelled, Part, Section } from "@/components/layout/ArticleParts";

interface Release {
    version: string;
    date: string;
    title?: string;
    /** Amounts that were wrong and are now right, so that people can check theirs again */
    corrected?: { check: string; byMethod: string[]; anyMethod: string[] };
    added?: string[];
    changed?: string[];
    fixed?: string[];
}

const RELEASES: Release[] = [
    {
        version: "0.35.0",
        date: "2026-12-28",
        title: "Method rules checked against more sources, and 529 plans",
        corrected: {
            check: "We checked the rules of every method against more sources, and changed some of them. If you use one of these methods, please check your calculation again. A saved report tells you when its total would now be different, and does not change the saved amount.",
            byMethod: [
                "Hanafi: Shares and funds that you keep long term count at 25%, not in full. For REITs, only the dividends count. Living costs that aren't due yet are no longer taken off",
                "Hanafi and UK: If gold is all you have, the gold nisab of 87.48 g applies. With any cash or other wealth, the silver nisab applies, as before",
                "Maliki: Shares, funds, REITs and land that you keep for their price to rise count once, when you sell them, not every year. Living costs that aren't due yet are no longer taken off",
                "Hanbali: Shares and funds that you keep long term count at 30%, not in full. For REITs, only the dividends count. Living costs that aren't due yet are no longer taken off",
                "Al-Qaradawi: Living costs that aren't due yet are no longer taken off",
                "AMJA: The nisab is 85 g of gold, not 595 g of silver, so it is higher. For a solar year, the rate is 2.575%",
                "UK: REITs and property funds count at 15%, not 25%",
                "Sheikh Joe Bradford: For a solar year, the rate is 2.578%, the figure he publishes"
            ],
            anyMethod: [
                "Quick estimate: Gold and silver have separate boxes. They shared one, and silver was counted as gold",
                "529 plans: The balance of a 529 plan was counted as ordinary investments when it came from a statement or a linked bank. Upload the statement or link the account again to correct it",
                "Statements: A 401(k) that isn't fully vested was read at its full balance. Only the vested balance is now filled in"
            ]
        },
        added: [
            "529 plans: The retirement page has a box for the plans that you own",
            "Our reading: \"Why?\" and the Methodology page say which part of a rule is our own reading, and not a published ruling",
            "Share a report: Send a saved report to your spouse. It opens only with the link and their Google email address",
            "In ChatGPT and Claude: You can use the UK method and calculate in pounds. Report links are encrypted, stop opening after 90 days, and can be turned off",
            "UK pension statements: The calculator can read the statement of a workplace pension, a personal pension or a SIPP"
        ],
        changed: [
            "Lists of methods: They are in three groups: scholars, organizations and classical schools",
            "Methodology page: Choose your method and read only its rules, with the reason and sources of each. One section shows where the methods differ most",
            "Reports from ChatGPT and Claude: A report from a link uses the prices of the chat, and is saved only if you choose \"Save report\"",
            "Google Analytics: It no longer gets your method, your nisab or a range for your Zakat"
        ],
        fixed: [
            "Saved reports: They opened only in the browser that saved them. If you have an account, they now open on every device where you sign in. We keep their key for you, unless you use a recovery phrase",
            "Donations and accounts: They keep the currency they were saved in. Dollars and pounds are never added together"
        ]
    },
    {
        version: "0.34.0",
        date: "2026-12-26",
        title: "Corrected amounts, a simpler website and a UK method",
        corrected: {
            check: "We found amounts that ZakatFlow worked out incorrectly, and corrected them. If something below applies to you, please check your calculation again. A saved report tells you when its total would now be different, and does not change the saved amount. For bonds, funds that hold gold and repaid debts, first enter them again in their own boxes. The examples assume that your other wealth is above the nisab, and use a 25% tax rate.",
            byMethod: [
                "Hanafi: One month of living costs is taken off, not 12. The nisab uses 87.48 g of gold or 612.36 g of silver, not 85 g or 595 g. A 401(k) or IRA counts in full at any age, without taking off tax or the early withdrawal penalty. Under 59½, the Zakat on a $100,000 401(k) is $2,500, not $1,625",
                "Shafi'i: An old debt that is finally repaid to you counts for every year it was owed, not for one. If you get back $10,000 after 5 years, the Zakat on it is $1,189, not $250. A 401(k) or IRA counts in full at any age, as in the Hanafi example",
                "Maliki: A personal loan that you are owed counts once, when it is repaid, not every year. For a student loan, the next 12 monthly payments are taken off, not one",
                "Hanbali: One month of living costs is taken off, not 12. An old debt that is finally repaid to you counts for every year it was owed, as in the Shafi'i example",
                "Sheikh Joe Bradford: Bonds and funds that hold gold count in full, not at 30%. The Zakat on a $10,000 bond is $250, not $75",
                "AMJA: Bonds and funds that hold gold count in full. They did not count before. The Zakat on a $10,000 bond is $250, not $0",
                "Imam Tahir Anwar: The nisab uses the same weights as the Hanafi method, 87.48 g of gold or 612.36 g of silver",
                "Al-Qaradawi: Bonds and funds that hold gold count in full, not at 30%. One month of living costs is taken off, not 12. For a student loan, the next 12 monthly payments are taken off, not one",
                "Roth IRA earnings after 59½: The Maliki, Hanbali, AMJA and Al-Qaradawi methods count them in full. Income tax was taken off before, but these withdrawals are tax-free if your first Roth IRA is at least 5 years old",
                "Leaving an employer at 55 or later: The website now asks about this, because that employer's 401(k) or 403(b) no longer has a 10% penalty. The four methods above stop taking the penalty off. Sheikh Joe Bradford's method counts the plan from then"
            ],
            anyMethod: [
                "Uploaded statements: If you uploaded the same statement twice, its amounts counted twice. If you removed a statement, its amounts stayed in the total. A statement now counts once, and removing it takes its amounts off",
                "Linked bank accounts: Some credit cards and loans counted as cash. Cards are now debts, and the website asks for the monthly payment of a loan. Some brokerage and crypto accounts also counted as cash. Link those again to correct them",
                "Accounts you added by hand: Brokerage and crypto accounts were left out, and the value of real estate counted as rent. Both are corrected, and you now enter real estate yourself. Items marked exempt counted as cash, and are now left out",
                "Accounts with more than 50 holdings: Only the first 50 were counted",
                "Gold and silver prices: When the day's prices did not load, the website used prices that were too high. It could show $0 when Zakat was due. A weight typed before the prices loaded also kept an approximate value",
                "Saved reports: Opening a report could replace its total with one at that day's prices. Reports now keep their prices and total. We cannot restore a total that was already replaced",
                "Amounts below zero: A minus sign typed by mistake lowered the total. Such an amount now counts as 0",
                "Counting with your spouse: The questions told you to include your children's assets. They now cover you and your spouse only. If you entered amounts that belong to your children, take them out"
            ]
        },
        added: [
            "A method for the UK: It follows the published guidance of the National Zakat Foundation (NZF), which has not reviewed or endorsed it. You can calculate in pounds, and enter ISAs and pensions by type of fund. It is on the website only",
            "Compare methods on your result: One tap shows what each method gives for the same amounts",
            "Reasons and sources: \"Why?\" in the calculator explains the rule of your method and links to its source. If we have no published source, it says so",
            "Conditions on debts: The result says what must be true for the debts that your method takes off",
            "Statement dates: We ask for the date if we can't find it, and warn you if a statement is more than 3 months old",
            "Donations: You can change or delete a donation",
            "In ChatGPT and Claude: You can give the purity of gold, such as 22 karat, and enter bonds separately"
        ],
        changed: [
            "Calculator: The first page asks what you have, and only those pages follow",
            "Result and PDF: The Zakat amount comes first. One list shows what counts and what is taken off",
            "Menu: It is the same on every page. Saved Calculations is now Reports, and My Assets is now Accounts",
            "Encryption: Saved accounts, bank data and donations are encrypted before they leave your browser. We keep the key for you, unless you choose to hold it yourself",
            "Without an account: What you save on your device opens right away. You no longer need to write down 12 words first"
        ],
        fixed: [
            "On this device only: If you chose this and were signed in, donations and uploaded statements were still sent to your account. They now stay on your device",
            "Deleting your account: Donations could be left behind. Everything linked to you is now deleted",
            "Clear this device (was Clear Local Data): It also deleted the data in your account. It now clears only this browser",
            "Dates: In the US, donation and Zakat dates could show a day early. A Zakat year in the Hijri calendar now ends after a Hijri year",
            "Back button: It returns to the previous page of the calculator, and reloading no longer loses your place",
            "New accounts: You can start a calculation from the home page"
        ]
    },
    {
        version: "0.33.0",
        date: "2026-12-24",
        title: "ZMCS v1.1.0 & Scholarly Methodology Alignment",
        added: [
            "ZMCS v1.1.0 Specification: Optional backward-compatible fields for first-access retirement assessment (first_access_method) and DeFi liquidity pool principal rate (liquidity_pool_rate), with zero breaking impact on 1.0.x configs",
            "Live MCP Server (mcp.zakatflow.org): Streamable HTTP connector for Claude and ChatGPT, plus OpenAI Portable Agent Plugin support",
            "In Claude's Directory: Connect ZakatFlow from its page in Claude's directory, with no address to copy",
            "Gemini Helium Document Extraction: Upgraded statement and receipt extraction pipeline",
            "Review Inputs: The estimate card in Claude and ChatGPT shows each amount you entered and how much of it counted",
            "Clearer Corrections in Claude and ChatGPT: A corrected estimate shows the total it replaces, the difference and what changed",
            "Questions About the Methods: Ask Claude or ChatGPT how the methodologies differ, without sharing any balances",
            "Shorter Step-by-Step Sessions: Only cash is needed, everything else is one optional question, and every asset type is accepted"
        ],
        changed: [
            "Sheikh Joe Bradford Audit (Simple Zakat Guide, 3rd Ed.): Aligned debt deduction to currently due payments, exempted inactive land banking annually (paid once upon sale), exempted DeFi LP principal while held, added one-time net-of-tax first-access retirement assessment, and updated AAOIFI Standard No. 35 citations and HSA guidance",
            "Documentation Sync: Updated Methodology, ZMCS Reference, Contributor Guide, Jurisprudence, Wizard tooltips, and GitHub docs"
        ],
        fixed: [
            "Nisab & Report Parity: Daily metal price refresh, methodology-aware Nisab defaults, recovered bad-debt inclusion, engine-backed Ahmed Family case study, and full report deep-links",
            "Quick Estimate: Gold, long-term stocks, crypto, retirement, and jewelry each follow the rule of your methodology",
            "Retirement: The over 59½ switch now changes the total, and the breakdown shows Roth contributions at the rate the total uses",
            "Uploads & Exports: Uploaded statements no longer drop stocks, credit cards, metals, or property tax. PDF and CSV reports include trusts and illiquid assets",
            "Saved Reports: Reports save automatically when you are signed in"
        ]
    },
    {
        version: "0.32.0",
        date: "2026-02-17",
        title: "Open Source Community Launch",
        added: [
            "Documentation Overhaul: Comprehensive contributor guide with three contribution tracks",
            "Style Guide: Code, content, and documentation standards for human and AI contributors",
            "ZMCS Contributor Call: Actively seeking scholars to audit and verify methodology presets"
        ],
        changed: [
            "README: Expanded as the primary Getting Started guide with contribution tracks",
            "CONTRIBUTING.md: Complete rewrite with style guides and contribution workflows",
            "Technical Documentation: Audit and update of all docs across web and MCP packages"
        ]
    },
    {
        version: "0.31.0",
        date: "2026-02-16",
        title: "Open Source Limitless Intelligence",
        added: [
            "Model Context Protocol (MCP): Connect ZakatFlow to ChatGPT/Claude for context-aware answers",
            "Open Source: Repository is now public under AGPL-3.0",
            "Deep Link Reports: Generate base64-encoded report links via MCP tools"
        ],
        changed: [
            "Waitlist Removed: Application is now fully open for public use"
        ]
    },
    {
        version: "0.30.0",
        date: "2026-02-16",
        title: "Real-Time Methodology Engine",
        added: [
            "Interactive Comparison Tool: Switch between 'Theory' rules and 'Practice' case study",
            "Real-Time Logic: Runs the actual Zakat engine in the browser for 100% accuracy",
            "Ahmed Family Case Study: Standardized profile to demonstrate rule differences (e.g. Jewelry exemptions)"
        ],
        changed: [
            "Methodology Explorer: Enhanced UI with dynamic calculation visualization"
        ]
    },
    {
        version: "0.29.0",
        date: "2026-02-15",
        title: "Visual & UX Polish",
        added: [
            "Financial Statement Hero: Realistic report card design",
            "Phosphor Icons: Complete migration for unified visual language",
            "Scroll UX: Consistent navigation cues across all devices"
        ],
        changed: [
            "Footer: Simplified scholarly methodology citation",
            "Privacy Badges: clearer 'Session Encrypted' status"
        ]
    },
    {
        version: "0.28.0",
        date: "2026-02-15",
        title: "Security & Classification Overhaul",
        added: [
            "AGPL-3.0 License: Codebase is now fully open source",
            "Two-Tier Encryption: Choice between Managed (Ease) and Sovereign (Max Privacy) keys",
            "Plaid Encryption: Bank tokens now encrypted with user-derived keys"
        ],
        fixed: [
            "Upload Classification: Improved AI mapping for uploaded statements",
            "Bank Sync: Better category detection for Plaid accounts"
        ]
    },
    {
        version: "0.27.0",
        date: "2026-02-14",
        title: "Methodology Engine (ZMCS)",
        added: [
            "ZMCS v1.0: Schema-driven calculation engine for 8 methodologies",
            "New Scholars: AMJA, Imam Tahir Anwar, and Al-Qaradawi support",
            "Dynamic Nisab: Real-time gold/silver price fetching"
        ]
    },
    {
        version: "0.25.0",
        date: "2026-02-07",
        title: "Asset Class Expansion",
        added: [
            "Service Business Toggle: Consultants/freelancers support",
            "Land Banking: Input for undeveloped land investments",
            "REITs: Equity REITs input with Shariah warning",
            "New Zakat range logic for Ahmed example ($5,125 - $12,915)"
        ],
        changed: [
            "Updated ZakatFormData interface with new asset fields",
            "Refined document extraction mappings"
        ]
    },
    {
        version: "0.19.0",
        date: "2026-02-07",
        title: "Compliance & Clarity",
        added: [
            "Jewelry Governance: Explicit handling of 'Excessive vs Personal'",
            "Precious Metals Split: Investment Gold vs Jewelry inputs",
            "Content Strategy: 3-Tier model with deep links to jurisprudence"
        ],
        fixed: [
            "Critical Bug: Metals calculation using gross value instead of zakatable portion"
        ]
    },
    {
        version: "0.18.0",
        date: "2026-01-20",
        title: "Product Reality",
        added: [
            "Interactive Demo: Live Sankey chart animation on landing page",
            "Sample Data Downloads: PDF/CSV preview without sign-up"
        ],
        changed: [
            "Design System Audit: Removed redundant badges, improved copy"
        ]
    },
    {
        version: "0.14.0",
        date: "2026-01-11",
        title: "Jurisprudence Overhaul",
        added: [
            "5 Distinct Madhab Calculation Modes (Hanafi, Shafi'i, Maliki, Hanbali, Balanced)",
            "Accurate Debt Deduction Rules per school",
            "Asset-Level Schema for Mudir/Muhtakir distinction"
        ]
    },
    {
        version: "0.13.0",
        date: "2026-01-11",
        title: "Plaid Bank Sync",
        added: [
            "Connect Bank Flow via Plaid Link",
            "Automated Asset Sync & Smart Mapping",
            "AES-256-GCM Encryption for Access Tokens"
        ]
    },
    {
        version: "0.11.0",
        date: "2026-01-06",
        title: "Donation Tracking",
        added: [
            "Receipt Scanning via Gemini AI",
            "Year-to-Date Donation Tracking",
            "Recurring Donation Support"
        ]
    }
];

const DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: "UTC" });

function Changes({ title, items }: { title: string; items?: string[] }) {
    if (!items) return null;
    return <Part title={title}><Bullets items={items.map((item) => <Labelled key={item} text={item} />)} /></Part>;
}

export default function Changelog() {
    return (
        <ArticleLayout
            title="What's new"
            description="What was added, changed and fixed in each version of ZakatFlow."
            urlPath="/changelog"
            summary={<p>What was added, changed and fixed in each version of ZakatFlow.</p>}
        >
            {RELEASES.map(({ version, date, title, corrected, added, changed, fixed }) => (
                <Section
                    key={version}
                    id={`v${version}`}
                    title={title ?? `Version ${version}`}
                    intro={<>Version {version}, <time dateTime={date}>{DATE.format(new Date(date))}</time></>}
                >
                    {corrected && (
                        <>
                            <p>{corrected.check}</p>
                            <Changes title="Corrected amounts, by method" items={corrected.byMethod} />
                            <Changes title="Corrected amounts, with any method" items={corrected.anyMethod} />
                        </>
                    )}
                    <Changes title="Added" items={added} />
                    <Changes title="Changed" items={changed} />
                    <Changes title="Fixed" items={fixed} />
                </Section>
            ))}
        </ArticleLayout>
    );
}
