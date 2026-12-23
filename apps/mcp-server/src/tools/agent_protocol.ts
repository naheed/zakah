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

import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
    bradfordAgent,
    amjaAgent,
    tahirAnwarAgent,
    qaradawiAgent,
    hanafiAgent,
    shafiiAgent,
    malikiAgent,
    hanbaliAgent
} from "@zakatflow/core";

const VALID_METHODOLOGY_IDS = [
    'bradford',
    'hanafi',
    'shafii',
    'maliki',
    'hanbali',
    'amja',
    'qaradawi',
    'tahir_anwar',
] as const;

export function registerAgentProtocol(mcp: McpServer) {
    mcp.registerTool(
        "get_agent_protocol",
        {
            title: "Get Methodology Protocol",
            description: "Retrieve the detailed Islamic jurisprudence calculation rules and guidance for a specific Zakat methodology. Use this when the user asks how a methodology treats specific assets or liabilities.",
            inputSchema: {
                methodology_id: z.string().describe("Methodology ID: bradford, hanafi, shafii, maliki, hanbali, amja, qaradawi, or tahir_anwar."),
            },
            annotations: {
                readOnlyHint: true,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: true,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Loading methodology rules…",
                "openai/toolInvocation/invoked": "Methodology rules loaded",
            },
        },
        async ({ methodology_id }: { methodology_id: string }) => {
            const normalized = methodology_id.trim().toLowerCase();
            let protocol;

            switch (normalized) {
                case 'bradford':
                    protocol = bradfordAgent;
                    break;
                case 'amja':
                case 'amja-standard':
                    protocol = amjaAgent;
                    break;
                case 'tahir_anwar':
                case 'tahir-anwar-hanafi':
                    protocol = tahirAnwarAgent;
                    break;
                case 'qaradawi':
                case 'qaradawi-fiqh-alzakah':
                    protocol = qaradawiAgent;
                    break;
                case 'hanafi':
                case 'hanafi-standard':
                    protocol = hanafiAgent;
                    break;
                case 'shafii':
                case 'shafii-standard':
                    protocol = shafiiAgent;
                    break;
                case 'maliki':
                case 'maliki-standard':
                    protocol = malikiAgent;
                    break;
                case 'hanbali':
                case 'hanbali-standard':
                    protocol = hanbaliAgent;
                    break;
                default:
                    return {
                        isError: true,
                        content: [{
                            type: "text" as const,
                            text: `Protocol not found for ID: ${methodology_id}. Available: ${VALID_METHODOLOGY_IDS.join(', ')}`,
                        }],
                    };
            }

            return {
                content: [{
                    type: "text" as const,
                    text: JSON.stringify(protocol, null, 2),
                }],
            };
        }
    );
}
