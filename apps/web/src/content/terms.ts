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

export interface TermSection {
    id: string;
    number: number;
    title: string;
    content?: string;
    listItems?: string[];
    disclaimer?: {
        text: string;
    };
}

export const termsSections: TermSection[] = [
    {
        id: "acceptance",
        number: 1,
        title: "Acceptance of Terms",
        content: "By accessing or using ZakatFlow (\"the Service\"), you agree to be bound by these Terms of Service (\"Terms\"). If you do not agree to these Terms, you may not use the Service."
    },
    {
        id: "description",
        number: 2,
        title: "Description of Service",
        content: "ZakatFlow is a web-based tool that helps users estimate their Zakat obligations based on the financial information they provide. The Service:",
        listItems: [
            "Calculates estimated Zakat based on user-provided financial data",
            "Allows users to save and retrieve encrypted calculations",
            "Enables document upload for automated data extraction",
            "Provides educational information about Zakat methodologies"
        ]
    },
    {
        id: "guidance",
        number: 3,
        title: "Guidance, Not Advice",
        content: "We designed this Service to empower you with calculation tools and educational resources. However, Zakat is a deeply personal act of worship, and financial situations are unique. We recommend that you:",
        disclaimer: {
            text: "Important: The Service does not provide financial, tax, legal, or religious advice. All calculations are provided for educational and informational purposes only. This applies whether you access ZakatFlow through our website, ChatGPT, or any other AI assistant."
        },
        listItems: [
            "Consult with qualified Islamic scholars for authoritative Zakat rulings",
            "Consult with tax professionals regarding tax implications",
            "Verify calculations independently before making financial decisions",
            "Understand that different schools of Islamic jurisprudence may have varying opinions"
        ]
    },
    {
        id: "responsibilities",
        number: 4,
        title: "User Responsibilities",
        content: "You are responsible for:",
        listItems: [
            "Accurate Data Entry: Providing accurate and complete financial information",
            "Account Security: Maintaining the security of your account credentials",
            "Encryption Keys: Understanding that, without an account, the key stays in your browser, and that clearing browser data will result in loss of access to encrypted calculations",
            "Backup: Downloading PDF reports or maintaining backups of important calculations",
            "Legal Compliance: Ensuring your use of the Service complies with applicable laws"
        ]
    },
    {
        id: "plaid",
        number: 5,
        title: "Secure Bank Connections (Plaid)",
        content: "We partner with Plaid Inc. (\"Plaid\") to securely connect your bank accounts.",
        listItems: [
            "Grant of Authority: By connecting, you grant Plaid the authority to access and transmit your financial information to us, governed by their Privacy Policy.",
            "Service Boundaries: Plaid is an independent service provider. While we trust our partners, we cannot accept liability for data handling that occurs on their systems."
        ]
    },
    {
        id: "encryption",
        number: 6,
        title: "Encryption and Data Loss",
        content: "What you save is encrypted. The key to your Zakat reports stays in the browser that saved them. If you have an account, we keep the key to everything else, such as accounts and donations, unless you choose to hold it yourself. For your Zakat reports, and for everything else if you have no account or hold the key yourself, you acknowledge that:",
        listItems: [
            "Encryption keys are device-specific and not backed up by us",
            "Clearing browser data, reinstalling your browser, or using a different device will result in loss of access to that data",
            "We cannot recover encrypted data if you lose your encryption keys",
            "You are solely responsible for maintaining access to your encryption keys"
        ]
    },
    {
        id: "ai-processing",
        number: 7,
        title: "AI Document Processing",
        content: "When you upload documents for data extraction:",
        listItems: [
            "Automated Assistance: We use AI to help extract data, but automation can make mistakes.",
            "Your Final Audit: We provide the tools, but you provide the judgment. Please verify all extracted numbers before finalizing.",
            "Liability Limits: Because we cannot control the quality of Uploaded documents or AI interpretation, we cannot accept liability for calculation errors."
        ]
    },
    {
        id: "chatgpt",
        number: 8,
        title: "AI Assistant Integration (ChatGPT and Claude)",
        content: "ZakatFlow is available as an integrated tool within ChatGPT, Claude and other AI assistants via the Model Context Protocol (MCP). By using ZakatFlow through these platforms:",
        listItems: [
            "Financial Disclaimer: ZakatFlow does not provide personalized financial advice, whether accessed through the web or AI assistants. The AI may help you gather and organize your financial information, but the calculation is performed by our engine using scholarly methodologies \u2014 not by AI judgment.",
            "Multi-Methodology: ZakatFlow supports several scholarly methodologies. The inclusion of any methodology does not constitute an endorsement, recommendation, or fatwa. Users should follow the guidance of their trusted Islamic scholars.",
            "Data Handling: Our MCP server processes your financial inputs in memory and does not save the exact amounts to a database. Single calculations are discarded as soon as the response is sent, and step-by-step sessions expire 30 minutes after the last change. A report link contains the amounts you entered, so anyone who has it can read them. It is encrypted, and stops opening after 90 days or when someone turns it off. If you open that report on our website, it is saved to your ZakatFlow account only if you choose to save it, encrypted. For each estimate or comparison we store an anonymized usage record with rounded totals. See our Privacy Policy (Section 5) for complete details.",
            "Age Restriction: You must be at least 13, or meet your AI assistant's minimum age if it is higher. Users under 18 should use ZakatFlow under parental supervision.",
            "Open Source: ZakatFlow's calculation engine and MCP server are open-source under AGPL v3. You may inspect the exact code that processes your data at github.com/naheed/zakah.",
            "Third-Party Platforms: When you use ZakatFlow through an AI assistant, you are also subject to its provider's terms and privacy policy, such as OpenAI's for ChatGPT or Anthropic's for Claude. ZakatFlow is not responsible for how the provider handles your data before it reaches or after it leaves our MCP server."
        ]
    },
    {
        id: "warranties",
        number: 9,
        title: "Service Sustainability & Warranties",
        content: "To provide this Service sustainably, we must limit our legal warranties. We build with care, but software is complex:",
        listItems: [
            "The Service is provided \"AS IS\" and \"AS AVAILABLE\".",
            "We cannot guarantee that the Service will always be uninterrupted or error-free.",
            "While we verify our methodology, we cannot warrant that it meets every interpretation of Islamic law.",
            "You are the final reviewer of your own Zakat calculation."
        ]
    },
    {
        id: "liability",
        number: 10,
        title: "Liability Limits",
        content: "We encourage you to verify your results. To the maximum extent permitted by law, the Service and its creator shall not be liable for:",
        listItems: [
            "Indirect, incidental, or consequential damages",
            "Loss of data or profits",
            "Errors in Zakat calculation or under/over-payment",
            "Issues arising from third-party services like Plaid or AI providers"
        ]
    },
    {
        id: "indemnification",
        number: 11,
        title: "Indemnification",
        content: "We offer this Service in good faith, and we ask you to use it the same way. To the extent permitted by law, you agree to indemnify, defend, and hold harmless ZakatFlow and its creator, contributors, and volunteers from claims made by third parties, and the resulting losses, damages, and reasonable attorneys' fees, that arise from:",
        listItems: [
            "Misuse: Your misuse of the Service",
            "Violations: Your violation of these Terms or of any law",
            "Uploaded Content: Content you upload that violates someone else's rights"
        ],
        disclaimer: {
            text: "Our Responsibility: This does not apply to the extent that a claim results from our own negligence, fraud, willful misconduct, or violation of law. We will notify you promptly of any claim. You may not settle a claim in a way that admits fault on our behalf without our written consent."
        }
    },
    {
        id: "intellectual",
        number: 12,
        title: "Intellectual Property",
        content: "The ZakatFlow code is open-source and licensed under the GNU Affero General Public License v3.0 (AGPL v3). You are free to inspect, modify, and redistribute the code under the terms of this license. However, the 'ZakatFlow' brand name, logo, and hosted service are proprietary."
    },
    {
        id: "termination",
        number: 13,
        title: "Account Termination",
        content: "We reserve the right to suspend or terminate your access to the Service at any time, without notice, for conduct that we believe violates these Terms or is harmful to other users or the Service."
    },
    {
        id: "disputes",
        number: 14,
        title: "Dispute Resolution",
        content: "Any disputes arising from these Terms or your use of the Service shall be resolved through good faith negotiation. If negotiation fails, disputes shall be resolved through binding arbitration in accordance with the rules of the American Arbitration Association, conducted in California. You agree to waive any right to participate in a class action lawsuit or class-wide arbitration."
    },
    {
        id: "governing",
        number: 15,
        title: "Governing Law",
        content: "These Terms shall be governed by and construed in accordance with the laws of the State of California, United States, without regard to its conflict of law provisions."
    },
    {
        id: "force-majeure",
        number: 16,
        title: "Force Majeure",
        content: "We shall not be liable for any failure or delay in performing our obligations where such failure or delay results from circumstances beyond our reasonable control, including but not limited to natural disasters, acts of government, internet or infrastructure failures, or third-party service outages."
    },
    {
        id: "assignment",
        number: 17,
        title: "Assignment",
        content: "You may not assign or transfer these Terms or your rights hereunder without our prior written consent. We may assign these Terms without restriction."
    },
    {
        id: "changes",
        number: 18,
        title: "Changes to Terms",
        content: "We reserve the right to modify these Terms at any time. We will notify you of material changes by posting the new Terms on this page and updating the \"Last updated\" date. Your continued use of the Service after changes constitutes acceptance of the new Terms."
    },
    {
        id: "severability",
        number: 19,
        title: "Severability",
        content: "If any provision of these Terms is found to be unenforceable, the remaining provisions will continue in full force and effect."
    },
    {
        id: "entire",
        number: 20,
        title: "Entire Agreement",
        content: "These Terms, together with our Privacy Policy, constitute the entire agreement between you and us regarding the Service and supersede all prior agreements and understandings."
    },
    {
        id: "contact",
        number: 21,
        title: "Contact",
        content: "For questions about these Terms, please contact:",
        listItems: [
            "Email: privacy@vora.dev"
        ]
    }
];
