/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Privacy Policy Summary (readable version of zakatflow.org/privacy)
// ---------------------------------------------------------------------------
const PRIVACY_SUMMARY = `# ZakatFlow Privacy Policy Summary
**Full policy:** https://zakatflow.org/privacy

## What We Collect
- **Account Info**: Email, display name, profile picture (Google OAuth sign-in)
- **Financial Data**: Asset values and liabilities you enter (encrypted before storage)
- **Uploaded Documents** (website only): Read by Google Gemini. We do not keep the file. Google keeps it for 55 days to detect misuse
- **Usage Analytics**: Anonymized records with rounded totals, from the website and from AI assistants

## AI Assistants (§4a)
When you use ZakatFlow through ChatGPT, Claude or another AI assistant:
- **Single calculations**: Processed in memory and discarded as soon as the response is sent
- **Step-by-step sessions**: Amounts are held temporarily in server memory. A session expires 30 minutes after its last change and can no longer be opened
- **Report links**: A link contains the amounts entered, encrypted. We don't store the report and never receive it from the link. Anyone who has the link can read them for 90 days, or until someone turns it off on the page it opens
- **Opening a report and signing in**: If you open a report link on zakatflow.org while signed in, or sign in afterwards, the report is saved to your ZakatFlow account, encrypted. If you are not signed in, it is saved in your browser only
- We do **NOT** save the exact amounts from the chat to a database or write them to our logs
- **Anonymized usage records**: For each estimate or comparison we save the date and time, which assistant it came from, your total assets rounded to the nearest $1,000 and your Zakat due rounded to the nearest $100. A one-way code stops the same conversation from being counted twice in a day. If your assistant sends no conversation ID, an estimate with different amounts can be counted again
- **Usage counts**: Apart from those records, we keep totals of how often each tool is used, and per month how many estimates used each method or reached the nisab. They hold nothing from the conversation
- We do **NOT** use your data to train AI models
- We do **NOT** sell, share, or rent your data

## Data Deletion
- **AI assistants**: We keep no user record or saved calculations from the chat, so there is nothing to delete after a session expires. A report saved to your ZakatFlow account can be deleted on the website. To delete the conversation, use your assistant's own settings
- **Web users**: Settings → Your data → Delete all data / Delete account
- **Manual requests**: Contact privacy@vora.dev

## Encryption
- Session data: AES-256-GCM (key in browser sessionStorage)
- Saved Zakat reports: AES-256-GCM. The key stays in the browser that saved them
- Saved accounts, bank connections and donations: AES-256-GCM. We keep the key for you, unless you choose to hold it yourself
- Everything is sent over HTTPS

## Children's Privacy
- Not intended for users under 13. Your AI assistant may set a higher minimum age
- Users under 18 should use under parental supervision

## Open Source
- Our entire codebase is open-source (AGPL v3) at github.com/naheed/zakah
- Anyone can verify our encryption and privacy claims`;

// ---------------------------------------------------------------------------
// Terms of Service Summary (readable version of zakatflow.org/terms)
// ---------------------------------------------------------------------------
const TERMS_SUMMARY = `# ZakatFlow Terms of Service Summary
**Full terms:** https://zakatflow.org/terms

## Service Description
ZakatFlow is a web-based tool that helps estimate Zakat obligations based on user-provided financial data. It supports several scholarly methodologies.

## Guidance, Not Advice
**Important:** ZakatFlow does NOT provide financial, tax, legal, or religious advice — whether accessed via the web or an AI assistant. All calculations are for educational and informational purposes only.

We recommend you:
- Consult qualified Islamic scholars for authoritative Zakat rulings
- Consult tax professionals regarding tax implications
- Verify calculations independently before making financial decisions

## AI Assistant Integration (§8)
- **Financial Disclaimer**: The AI may help organize your financial information, but calculations use scholarly methodologies — not AI judgment
- **Multi-Methodology**: Supporting several methodologies does not constitute endorsement of any one approach
- **Data Handling**: Our server processes inputs in memory and does not save the exact amounts to a database. It saves an anonymized usage record with rounded totals. Single calculations are discarded after the response, and step-by-step sessions expire 30 minutes after the last change. Anyone who has a report link can read the amounts in it, for 90 days or until it is turned off. A report opened on zakatflow.org while signed in, or before signing in, is saved to the ZakatFlow account, encrypted (see Privacy Policy §4a)
- **Age Restriction**: 13+, or your AI assistant's minimum age if higher. Under 18 requires parental supervision
- **Open Source**: AGPL v3 — inspect the code at github.com/naheed/zakah
- **Third-Party**: Also subject to your AI assistant provider's terms, such as OpenAI's or Anthropic's

## Warranties
The Service is provided "AS IS" and "AS AVAILABLE." We cannot guarantee uninterrupted or error-free operation.

## Intellectual Property
Code is open-source under AGPL v3. The "ZakatFlow" brand name, logo, and hosted service are proprietary.

## Governing Law
State of California, United States.

## Contact
Email: privacy@vora.dev`;

export function registerLegalTools(server: McpServer) {
    server.registerTool(
        "view_legal",
        {
            title: "View Legal Documents",
            description: "View ZakatFlow's Privacy Policy or Terms of Service. Returns a structured summary with a link to the full document on zakatflow.org.",
            inputSchema: z.strictObject({
                document: z.enum(["privacy", "terms"]).describe("Which legal document to view: 'privacy' for Privacy Policy, 'terms' for Terms of Service."),
            }),
            outputSchema: {
                document: z.enum(["privacy", "terms"]),
                url: z.string(),
                summary: z.string(),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Loading legal document…",
                "openai/toolInvocation/invoked": "Legal document loaded",
            },
        },
        async (params) => {
            const { document } = params;

            const summary = document === "privacy" ? PRIVACY_SUMMARY : TERMS_SUMMARY;
            const url = document === "privacy"
                ? "https://zakatflow.org/privacy#chatgpt"
                : "https://zakatflow.org/terms#chatgpt";

            return {
                content: [{
                    type: "text" as const,
                    text: `${summary}\n\n---\n📄 **Read the full ${document === "privacy" ? "Privacy Policy" : "Terms of Service"}:** ${url}`,
                }],
                structuredContent: {
                    document,
                    url,
                    summary,
                },
            };
        }
    );
}
