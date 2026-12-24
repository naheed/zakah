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
import { callGateway, isGatewayConfigured } from "../gateway.js";

export function registerDeleteData(server: McpServer) {
    server.registerTool(
        "delete_my_data",
        {
            title: "Delete My Data",
            description: "Permanently delete all your ZakatFlow data associated with your ChatGPT account. This removes your user record and all saved calculation sessions. Anonymized analytics (rounded totals with no identifying information) are retained as disclosed in our Privacy Policy §4a.3. This action is IRREVERSIBLE.",
            inputSchema: z.strictObject({
                chatgpt_user_id: z.string().describe("Your ChatGPT user ID (provided by OpenAI). Ask the user to confirm their identity before proceeding."),
                confirm: z.boolean().describe("Must be true to execute deletion. Set to false to preview what would be deleted without actually deleting."),
            }),
            annotations: {
                readOnlyHint: false,
                destructiveHint: true,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Processing data deletion…",
                "openai/toolInvocation/invoked": "Data deletion processed",
            },
        },
        async (params) => {
            const { chatgpt_user_id, confirm } = params;

            if (!isGatewayConfigured()) {
                return {
                    isError: true,
                    content: [{
                        type: "text" as const,
                        text: "Data deletion is not available at this time (gateway not configured). Please contact privacy@vora.dev for manual deletion.",
                    }],
                };
            }

            try {
                // Preview mode never queries find_or_create_user so nonexistent IDs never create records.
                if (!confirm) {
                    return {
                        content: [{
                            type: "text" as const,
                            text: `📋 **Data Deletion Preview** (no data was deleted)\n\nConfirming deletion for ChatGPT user ID "${chatgpt_user_id}" will permanently remove:\n- **1 user record** (if present)\n- **All saved calculation sessions** associated with that account\n\nTo proceed with permanent deletion, call this tool again with \`confirm: true\`.\n\n⚠️ This action is irreversible. Anonymized analytics (rounded totals) will be retained per our Privacy Policy §4a.3 as they contain no personally identifiable information.`,
                        }],
                    };
                }

                const userData = await callGateway<{ deleted: boolean; user_id: string }>('delete_user_data', {
                    chatgpt_user_id,
                });

                if (userData?.deleted) {
                    return {
                        content: [{
                            type: "text" as const,
                            text: `✅ **Data Deletion Complete**\n\nThe following data has been permanently deleted:\n- **1 user record** for ChatGPT user "${chatgpt_user_id}"\n\nAnonymized aggregate analytics (rounded asset/Zakat totals with no identifying information) are retained per our Privacy Policy §4a.3.\n\nIf you use ZakatFlow again through ChatGPT, a new user record will be created automatically.`,
                        }],
                    };
                }

                return {
                    content: [{
                        type: "text" as const,
                        text: `No data found for ChatGPT user ID "${chatgpt_user_id}". No action was taken.`,
                    }],
                };
            } catch (e) {
                console.error("[DeleteData] Deletion failed:", (e as Error).message);
                return {
                    isError: true,
                    content: [{
                        type: "text" as const,
                        text: "Unable to complete data deletion right now. Please try again later or contact privacy@vora.dev.",
                    }],
                };
            }
        }
    );
}
