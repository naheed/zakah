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

export interface SectionContent {
    id: string;
    title: string;
    content?: string;
    subsections?: {
        title?: string;
        content?: string;
        listItems?: string[];
        note?: string;
    }[];
    listItems?: string[];
    warning?: string;
    note?: string;
}


export const privacyHighlights: string[] = [
    "What you enter is encrypted in your browser, with a key that stays there",
    "What you save to your account is encrypted before it leaves your browser. We keep the key for you, so that your data opens on every device, unless you choose to hold it yourself",
    "Without an account, closing your browser clears the key, so an unfinished calculation can no longer be read",
    "Google's AI reads the documents you upload. We don't keep the file. Google keeps it for 55 days, to detect misuse",
    "When you use ChatGPT, Claude or another AI assistant, we save an anonymized usage record with rounded totals. We don't save the exact amounts from the chat",
    "If you open a report link from an assistant, the report stays in your browser. It is added to your Reports, encrypted, only if you press Save report",
    "Report links from assistants are encrypted and stop opening after 90 days",
];

export const privacySections: SectionContent[] = [
    {
        id: "introduction",
        title: "Introduction",
        content: `This Privacy Policy describes how ZakatFlow ("we," "our," or "the Service"), provided by vora.dev, collects, uses, and protects your information when you use our website and services. We are committed to protecting your privacy and ensuring the security of your financial data.`
    },
    {
        id: "collection",
        title: "Information We Collect",
        subsections: [
            {
                title: "2.1 Account Information (Personal Information)",
                content: "When you sign in with Google OAuth, we collect:",
                listItems: [
                    "Your email address",
                    "Your display name",
                    "Your profile picture URL"
                ]
            },
            {
                title: "2.2 Financial Data You Enter",
                content: "When you use the calculator, you provide financial information including asset values, liabilities, and other data needed to calculate Zakat. This data is encrypted in your browser. Section 6 says who holds the key."
            },
            {
                title: "2.3 Uploaded Documents (AI Parsing)",
                content: "When you upload financial documents (bank statements, brokerage statements, etc.) for automatic data extraction:",
                listItems: [
                    "Data Extracted: We parse these documents to extract numeric values (like account balances) needed for your calculation.",
                    "The File: We send it to Google to be read, and don't keep it ourselves. Google keeps it for 55 days. See Section 4 (AI Document Processing).",
                    "Details: The file name and the bank's name are cleared when you reload or close the page. To recognize the same account again, your browser keeps a short code that many accounts share. If you are signed in, we also save the bank, account name, last four digits, date and amounts to your account, encrypted. See Section 6.2.",
                    "Anonymized Logs: To keep document reading reliable, our logs record the document type, the account type, the number of amounts found and their total rounded to the nearest $1,000. They do not record exact amounts, names, account details or the document's text.",
                    "Limits: To prevent misuse, we count how many documents come from the same internet connection in an hour. We save a one-way code that changes every hour, and not your IP address. We delete the codes of a day when the first document is read on a later day."
                ]
            },
            {
                title: "2.4 Third-Party Integrations (Where Available)",
                content: "If you choose to use optional third-party integrations (such as Plaid for bank connectivity) where available in your region:",
                listItems: [
                    "We use Plaid Inc. (\"Plaid\") to gather data from your financial institutions",
                    "By connecting your account, you grant Plaid the right, power, and authority to act on your behalf to access and transmit your personal and financial information",
                    "You agree to your personal and financial information being transferred, stored, and processed by Plaid in accordance with the Plaid Privacy Policy",
                    "We store Plaid account and holding data (account names, balances, security details) encrypted in your browser before we store it. By default we also keep the key for you, so that you can open your data on every device. If you choose to hold the key yourself, we cannot read this data. See Section 6.2."
                ]
            },
            {
                title: "2.5 Usage Data",
                content: "We measure how the website is used, to improve it: the pages you visit, the calculator steps you reach, and some of the buttons you press, such as downloading a report, how you filled in amounts and where you keep your data. Google Analytics measures this for us, with cookies. Google also sees your IP address, browser and device, as every website does, and works out your approximate location. Our website host, Lovable, measures visits too, along with loading times and errors. If you came from a link, it also records where the link was, such as ChatGPT or Claude. We don't send the amounts you enter, your Zakat, your school of thought or method, or the names of your accounts to either of them."
            },
            {
                content: "While you use the calculator, your current session data (form values and extracted document values) is stored in your browser's localStorage. This data is:",
                listItems: [
                    "Local Storage: Data stays on your device during your session.",
                    "Encrypted: The key stays in your browser, so we cannot read your session data.",
                    "Temporary: See Section 6.1 (Session Data Encryption) for details on how keys are cleared to ensure privacy."
                ],
                note: "Note: On shared or public computers, closing the browser ensures your session data cannot be recovered. For maximum privacy, you can also clear your browser data manually."
            }
        ]
    },
    {
        id: "usage",
        title: "How We Use Your Information",
        listItems: [
            "Calculate your Zakat obligation based on the data you provide",
            "Enable you to save and retrieve your encrypted calculations",
            "Let you share a saved report with a person you choose, such as your spouse (see 7.1)",
            "Extract financial values from uploaded documents",
            "Collect anonymous aggregate statistics for social proof (see 3.1)",
            "Improve and maintain the Service"
        ],
        subsections: [
            {
                title: "3.1 Anonymous Usage Metrics",
                content: `We collect anonymous, aggregate statistics to display social proof on our landing page (e.g., "1,234 calculations completed"). This data:`,
                listItems: [
                    "Holds no name, email or account ID — we use a one-way code made from a random session ID",
                    "Is anonymized immediately — we strictly retain only rounded totals (assets rounded to nearest $1,000, Zakat to nearest $100)",
                    "Is not linked to your account, even if you are signed in or make an invite link",
                    "Records only the date and time and where the calculation was made (our website or an AI assistant) — no IP address or browser information",
                    "Is deduplicated per session per day — recalculating doesn't inflate numbers. A report opened from an AI assistant is normally not counted again, but it can be if you sign in after opening it"
                ],
                note: "This data shows new visitors how much the tool is used."
            },
            {
                title: "3.2 Referral Tracking",
                content: "When you share your personal invite link, we track anonymous referral statistics:",
                listItems: [
                    "Referral counts — we track how many people used your invite link to calculate their Zakat. Each person counts once, and people they invite are not counted",
                    "Privacy threshold — aggregate financial metrics (total Zakat calculated) are only shown to you after a minimum of 5 referrals, and grow by 5 people at a time, to prevent individual identification",
                    "Same privacy protections — referral data uses one-way codes and rounded values, just like general usage metrics, but the codes are different, so the two can't be matched",
                    "No personal data shared — referrers never see individual calculations, only aggregate totals",
                    "In your browser — if you open someone's invite link, your browser's localStorage keeps its code for up to 30 days, or until your calculation is counted. A random code stays there so that opening the link again doesn't count you twice. If you make an invite link, your browser keeps it, with a random key that shows it is yours, until you sign out or clear your browser data"
                ],
                note: "This threshold ensures that no individual's financial calculation can be identified or attributed, even by the person who shared the link with them."
            },
            {
                title: "3.3 Usage Counts",
                content: "We also count how often parts of ZakatFlow are used, to find what fails and decide what to improve. These counts are only totals for a day or a month. They hold no name, account, session code, IP address, amount or time of day:",
                listItems: [
                    "Method, country and nisab — when a calculation is counted (see 3.1 and 5.2), we add one to the month's total for its method, its country, and whether it reached the nisab. A method can reveal religious belief, so we count it apart from everything else and never save it in the usage record with your rounded totals. Our reports show these totals only in steps of 5",
                    "Documents — the type of account, whether the document could be read, how long it took and a range for its size. Nothing that is written in it",
                    "Report links from AI assistants — how many were opened, turned off or had expired, and not which ones",
                    "Bank connections — how many were made, ended or failed, and not which bank",
                    "AI assistants — how often each tool is used from each assistant, how long it takes and whether it worked, and events such as a corrected estimate. Nothing from the conversation",
                    "Accounts — how many accounts use each storage choice, save reports, share them, log donations or set a Zakat date, and how many save a report again the next year. Our reports show these only in steps of 5, and leave out fewer than 5"
                ]
            }
        ]
    },
    {
        id: "ai-processing",
        title: "AI Document Processing",
        subsections: [
            {
                content: "Google Gemini reads your documents for us:",
                listItems: [
                    "What we send: The whole file, including any name, address, account number and transactions on it.",
                    "What we keep: Not the file, only the amounts and details that you confirm. See Section 2.3.",
                    "What Google keeps: The file and what was read, for 55 days, only to detect misuse and where the law requires it. Its staff can review requests that are flagged.",
                    "AI training: We use Google's paid service, so Google does not use your documents to improve its products. We don't use them to train AI either."
                ]
            }
        ]
    },
    {
        id: "chatgpt",
        title: "AI Assistants & MCP Server (ChatGPT and Claude)",
        content: `When you use ZakatFlow through ChatGPT, Claude or another AI assistant, your financial data is processed by our Model Context Protocol (MCP) server. This section describes how your data is handled in this context, including what we call the "privacy gap" — the distinction between data handled by your AI assistant's provider (such as OpenAI or Anthropic) and data handled by ZakatFlow.`,
        subsections: [
            {
                title: "5.1 Data Flow",
                content: "When your AI assistant calls ZakatFlow to calculate your Zakat, the following data flow occurs:",
                listItems: [
                    "Your financial inputs (asset values, liabilities) are sent from the assistant to our MCP server",
                    "Our server computes your Zakat obligation in memory using our calculation engine",
                    "The calculation result is returned to the assistant for display",
                    "Single calculations: Your financial inputs are discarded as soon as the response is sent",
                    "Step-by-step calculations: The amounts you enter are held temporarily in server memory so that you can add to them or correct them. See Section 5.2 for when they are removed",
                    "In both cases, our MCP server never writes your raw financial inputs to a database. We do save an anonymized record with rounded totals for our usage statistics (see Section 5.2)",
                    "If you open the report link on our website, the report is handled there, and you can save it to your account (see Section 5.7)"
                ],
                note: "Important: When your assistant sends data to ZakatFlow, it leaves that provider's infrastructure. Our privacy protections (described below) apply to the data we receive, and the provider's own privacy policy applies to your conversation with the assistant. This is the 'privacy gap' you should be aware of."
            },
            {
                title: "5.2 What We Store",
                content: "We do store analytics from AI assistants. This is everything we keep from the chat itself. For what we keep to open report links, see Section 5.6:",
                listItems: [
                    "Anonymized Usage Records: For each estimate or comparison, we save a record in our database with the date and time, which assistant it came from, your total assets rounded to the nearest $1,000 and your Zakat due rounded to the nearest $100. For a comparison, these are the totals for the first method compared. We add these to the usage totals shown on our website. A one-way code stops the same conversation from being counted twice in a day. It is made from the anonymized conversation ID if your assistant sends one, or otherwise from the amounts and a random key that we never store. Without a conversation ID, an estimate with different amounts can be counted again on the same day. The record holds no name, email or account ID. A step-by-step calculation is counted when you open its report on our website, as described in Section 3.1.",
                    "Usage Counts: Apart from that record, we keep totals: how often each tool is used from each assistant, and how many estimates used each method or reached the nisab. They hold nothing from your conversation. See Section 3.3.",
                    "Operational Logs: Our hosting provider (Google Cloud) keeps standard request logs, such as time, path and the connecting IP address. These logs do not contain your financial inputs.",
                    "Step-by-Step Sessions: If you build a calculation step by step, the amounts are held in server memory only and are not written to a database. A session expires 30 minutes after its last change and can no longer be opened. The expired amounts are cleared from memory the next time the server handles a step-by-step session, or when it restarts."
                ]
            },
            {
                title: "5.3 What We Do NOT Store or Do",
                listItems: [
                    "We do NOT save the exact amounts you give in the chat (cash, investments, debts, etc.) to a database or write them to our logs",
                    "We do NOT use your data to train any AI models",
                    "We do NOT sell, share, or rent your data to third parties",
                    "We do NOT use IP addresses, browser, or device information to identify or profile you",
                    "We do NOT ask your assistant for your name, email or ZakatFlow account, and we don't connect the usage records from chats to an account. A report that you open on our website is different: you can save it to your account there (see Section 5.7)"
                ]
            },
            {
                title: "5.4 Session Data Deletion",
                content: "Our MCP server keeps no user record or saved calculations, so there is nothing to delete there after a session expires. If you opened a report on our website and saved it, delete it from Reports or in Settings, like any other saved report. To delete the conversation itself, use your assistant's own settings. For any other request, contact privacy@vora.dev. We can't delete the anonymized usage records for one person, because they don't say whose they are."
            },
            {
                title: "5.5 Source Tracking",
                content: "We tag analytics events with a 'source' field (e.g., 'web', 'chatgpt' or 'claude') to understand how our calculator is used across platforms. This helps us improve the service but does not identify individual users."
            },
            {
                title: "5.6 Report Links",
                content: "Each estimate from an AI assistant can include a link to the full report on zakatflow.org. The report, with the amounts you entered, is in the link and not on our servers:",
                listItems: [
                    "Encryption: The amounts are encrypted, in a part of the link that browsers do not send to us. To open one, your browser asks our server for the key to that link. We never receive the encrypted report, so we can't read it",
                    "Expiry: A link opens for 90 days. After that we delete what is needed to work out its key, and it can't be opened again, by us or anyone else",
                    "Turning off a link: Open it and choose \"Turn off the link\". Anyone who has the link can do this. It stops the link, but not reports that someone already opened, saved or downloaded",
                    "What we store: One pair of keys for each day, used for every link made that day, and a list of links that were turned off. The list holds a random code for each link, not your name or amounts. We delete both 90 days after the links were made. We also count how many links are opened or turned off in a day, and not which ones (see Section 3.3)",
                    "Who can see it: Anyone who has a link that still opens can see your amounts, so share it only with people you want to see your finances. The page removes the report from the address bar before anything else on it runs, and we leave it out of our analytics",
                    "Your conversation: The link stays in your conversation with the assistant until you delete it. So do the amounts you typed there, which the link's expiry doesn't change"
                ]
            },
            {
                title: "5.7 Opening a Report and Signing In",
                content: "When you open a report link, the calculation moves from the chat to our website, and the rest of this policy applies to it:",
                listItems: [
                    "Opening it: The report, with its amounts, stays open in your browser, encrypted, until you open another report or start over (see Section 6.1). We don't add it to your Reports or your account, also when you are signed in",
                    "Saving it: If you press Save report while signed in, the report is saved to your ZakatFlow account, encrypted (see Section 6.2). If you are not signed in, or chose to keep your data on this device only, it is saved in your browser instead",
                    "After you save it: It is handled like a report you made on our website. Later changes to it are saved too, and if you saved it before signing in, it is saved to your account when you see it again after signing in",
                    "Someone else's link: A report from another person's link is added to your Reports only if you save it. You can delete it there",
                    "What we don't connect: Your account doesn't say that a report came from an assistant, and we don't add the usage record from the chat to it"
                ]
            }
        ]
    },
    {
        id: "encryption",
        title: "Encryption & Data Protection",
        content: "We use multiple layers of encryption to protect your financial data:",
        subsections: [
            {
                title: "6.1 Session Data Encryption",
                content: "While you use the calculator (before signing in or saving):",
                listItems: [
                    "Encryption Standard: AES-256-GCM symmetric encryption",
                    "Key Storage: Encryption key stored in browser sessionStorage",
                    "Automatic Clearing: Key is deleted when browser closes, making data unreadable",
                    "Session-Specific: Each browser session gets a unique encryption key",
                    "Saved Pages: If you open Reports, Accounts or Donations, your key stays in this browser until you clear its data or choose Clear this device in Settings, so that what you save there opens again. You can add a 12-word recovery phrase in Settings"
                ]
            },
            {
                title: "6.2 Who Holds the Key",
                content: "What you save to your account is encrypted. This covers your Zakat reports, accounts, bank connections and donations. You choose in Settings who holds the key:",
                listItems: [
                    "We keep the key for you (default): Your encryption key is stored in our database, protected by strict Row-Level Security (RLS), and it opens your data when you sign in, on any device. This means that we could technically read your data. We don't. You don't need a recovery phrase.",
                    "Only you hold the key: Your encryption key is locked with a 12-word recovery phrase that only you know. Our servers never see the unlocked key, so we cannot read your data.",
                    "Reports saved before December 28, 2026: Their key was only in the browser that saved them. When you use ZakatFlow in that browser while signed in, the reports change to your account's key. Until then, we cannot read them, and they open only in that browser. This does not happen if you keep your data on this device only.",
                    "On this device only: If you choose to keep your data on this device, your accounts, donations and Zakat reports stay in your browser. Reports that were already in your account stay there, encrypted, until you delete them.",
                    "Encryption Standard: All saved data uses AES-256-GCM symmetric encryption, whoever holds the key.",
                    "What's Encrypted: Calculation names, asset values, Zakat amounts, saved accounts and statements, bank connection data, donations, and your Zakat year dates. Record ids, the times when records were saved, the currency, the calendar type, and how an account was added are not encrypted.",
                    "Device-Specific Keys: Keys are generated client-side and handled in memory for maximum security."
                ]
            }
        ],
        warning: "Losing access: If we keep the key for you, we can help you get back into your account. If only you hold the key and you lose your recovery phrase, your data is permanently lost. We cannot reset the phrase or recover the data. Most people should let us keep the key. Hold it yourself only if you can store the phrase safely, for example in a password manager.",
    },
    {
        id: "sharing",
        title: "Data Sharing",
        subsections: [
            {
                title: "7.1 Shared Reports",
                content: "You can share a report that is saved in your account with another person, such as your spouse:",
                listItems: [
                    "You enter their email address and get a link to send them. We do not send them an email",
                    "Your browser encrypts a copy of the report for them. The key is in the link, in a part that browsers do not send to us. So that you can copy the link again, we also store that key, locked with your account's key. Section 6.2 says who holds your account's key. If we keep it for you, we could technically read the copy. We don't. If only you hold it, we cannot",
                    "To open it, they need the link and must sign in with the email address you entered. Their browser then keeps the key until they sign out or clear it",
                    "They see the name of the report, its amounts and your email address. They can read and download it, but not change it",
                    "When you change the report, your browser updates their copy",
                    "We store the encrypted copy, their email address and yours until one of you ends the sharing, until you delete the report or your data, or until either of you deletes their account. A PDF they downloaded stays with them"
                ]
            },
            {
                title: "7.2 Service Providers",
                content: "We use the following third-party services:",
                listItems: [
                    "Google Cloud / Gemini AI: Document processing and data extraction, and hosting for the MCP server that AI assistants use",
                    "Supabase: Database and authentication infrastructure, including the usage records",
                    "Google OAuth: Authentication provider",
                    "Plaid: Banking connectivity (if enabled by you)",
                    "Lovable: Website hosting, and basic usage and performance measurements"
                ]
            },
            {
                title: "7.3 No Sale or Sharing of Data",
                content: "We do not sell, rent, share, or trade your personal information to third parties for monetary or other valuable consideration. We do not engage in cross-context behavioral advertising. Therefore, we do not offer an opt-out mechanism for such practices."
            }
        ]
    },
    {
        id: "california",
        title: "California Privacy Rights (CCPA/CPRA)",
        content: "If you are a California resident, you have the following rights under the California Consumer Privacy Act (CCPA) as amended by the California Privacy Rights Act (CPRA):",
        subsections: [
            {
                title: "8.1 Your Rights",
                listItems: [
                    "Right to Know: Request information about the categories and specific pieces of personal data we collect, use, and disclose",
                    "Right to Delete: Delete your data directly in Settings, or request deletion by contacting us",
                    "Right to Correct: Request correction of inaccurate personal data we maintain about you",
                    "Right to Opt-Out of Sale/Sharing: We do not sell or share personal information, so this right does not apply",
                    "Right to Limit Use of Sensitive Personal Information: Your financial data is used only to provide the Service and to keep the rounded usage records and counts described in Sections 3.1, 3.3 and 5.2",
                    "Right to Non-Discrimination: We will not discriminate against you for exercising any of these rights"
                ]
            },
            {
                title: "8.2 Sensitive Personal Information",
                content: "We collect financial information which may be considered sensitive personal information under CPRA. We use it to calculate your Zakat, and we encrypt what you save. We also keep usage records with rounded totals, and counts such as how many calculations used each method. These are not encrypted and hold no name, email or account ID (see Sections 3.1, 3.3 and 5.2). We do not use sensitive personal information for any other purpose."
            },
            {
                title: "8.3 How to Exercise Your Rights",
                content: "You can exercise most of your privacy rights directly within the app:",
                listItems: [
                    "Delete All Data: Go to Settings, Your data, \"Delete all data\" to remove everything you saved while keeping your account",
                    "Delete Account: Go to Settings, Your data, \"Delete account\" to permanently delete your account and all associated data"
                ],
                note: "For other requests or if you prefer, contact us at privacy@vora.dev. We will respond to verifiable requests within 45 days. If we need more time (up to 90 days total), we will notify you."
            },
            {
                title: "8.4 Verification Process",
                content: "To protect your privacy, we will verify your identity before responding to requests. We may ask you to confirm information associated with your account (such as your email address). For deletion requests, we may require additional confirmation."
            },
            {
                title: "8.5 Authorized Agents",
                content: "You may designate an authorized agent to make requests on your behalf. The agent must provide proof of authorization (such as a power of attorney or signed permission), and we may still verify your identity directly."
            }
        ]
    },
    {
        id: "retention",
        title: "Data Retention & Deletion",
        content: "We retain your data for the following periods:",
        listItems: [
            "Session Data: Encrypted in browser localStorage; effectively deleted when you close your browser (encryption key is cleared from sessionStorage)",
            "Account Information: Retained while your account is active; deleted immediately upon account deletion",
            "Saved Calculations: Encrypted, and retained until you delete them or delete your account",
            "Uploaded Documents: We don't keep the file. Google keeps it and what was read for 55 days (see Section 4). Our own logs are anonymized (see Section 2.3)",
            "Document Details: Cleared when you reload or close the page. If you are signed in, the account and its amounts are saved, encrypted, until you delete them (see Section 2.3)",
            "AI Assistant Calculations: Single calculations are discarded as soon as the response is sent. Step-by-step sessions expire 30 minutes after the last change (see Section 5.2). A report that is saved to your account is kept like any other saved calculation (see Section 5.7)",
            "Usage Analytics: Anonymized usage records, counts and totals are kept, including after you delete your data or your account (see Section 9.1)"
        ],
        subsections: [
            {
                title: "9.1 Self-Service Deletion",
                content: "You can delete your data at any time through the Settings page:",
                listItems: [
                    "Delete All Data: Removes all saved calculations, assets, donations and shared access while keeping your account active",
                    "Delete Account: Permanently deletes your account, profile, and all associated data",
                    "What We Keep: Anonymized usage records and totals, such as rounded assets and Zakat and the number of referrals. They contain no name, email or account ID. When you delete your account, we also replace your invite code, so these records can't be linked to you. If you delete your data but keep your account, your invite link and its counts stay with your account."
                ],
                note: "Both actions are immediate and irreversible. Local encryption keys stored in your browser are also cleared during deletion."
            },
            {
                title: "9.2 Bank Connection Privacy (Plaid)",
                content: "When you link a bank, we read your balances and holdings once and then end the connection, so we no longer have access to your bank. If Plaid does not confirm that it ended, we keep the access token, encrypted with a server key, so that it can be ended later. Banks that you linked before we changed this can still be connected, until you delete your data. Account names, balances, and holding details are encrypted in your browser with your account's key. We keep that key for you by default, and cannot read the data if only you hold the key (see Section 6.2). Delete All Data and Delete Account also end any connection that is still open, and delete the tokens and the account and holding data. We retain the results of your past Zakat calculations (the final report) as part of your record, so you always have a history of your obligations."
            }
        ]
    },
    {
        id: "security",
        title: "Data Security",
        content: "We implement appropriate technical and organizational measures to protect your data, including:",
        listItems: [
            "Session-specific encryption for browser-stored data",
            "Encryption in your browser before storage, for saved calculations, assets, bank connection data and donations",
            "Secure HTTPS connections",
            "Row-level security policies in our database",
            "Regular security reviews",
            "Verifiable Code: Our entire codebase is open-source (AGPL v3), allowing independent security experts to verify our encryption and privacy claims"
        ]
    },
    {
        id: "children",
        title: "Children's Privacy",
        content: "The Service is not intended for use by individuals under the age of 13, and your AI assistant may set a higher minimum age. Users under the age of 18 should use the Service only under the supervision of a parent or guardian, as Zakat calculations involve financial data that requires adult judgment. We do not knowingly collect personal information from children under 13."
    },
    {
        id: "changes",
        title: "Changes to This Policy",
        content: "We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new policy on this page and updating the \"Last updated\" date."
    },
    {
        id: "contact",
        title: "Contact Us",
        content: "If you have questions about this Privacy Policy or our data practices, please contact:",
        note: "Email: privacy@vora.dev"
    }
];
