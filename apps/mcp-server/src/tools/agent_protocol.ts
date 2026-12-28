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
import { ZAKAT_PRESETS, applyLaw, getOurReadings } from "@zakatflow/core";
import { MADHAB_IDS } from "./financial_input.js";

/** Accept both the tool IDs ("hanafi") and the ZMCS config IDs ("hanafi-standard"). */
function findPreset(id: string) {
    return MADHAB_IDS.map((key) => [key, ZAKAT_PRESETS[key]] as const).find(([key, preset]) => key === id || preset.meta.id === id);
}

/** JSON replacer that drops UI copy duplicating each rule's description. */
const withoutUiCopy = (key: string, value: unknown) =>
    key === "tooltip" || key === "ui_label" || key === "guidance" ? undefined : value;

/** Sections with no citation of their own, so a gap is stated instead of filled in. */
const withoutBasis = (sections: Record<string, unknown>) =>
    Object.keys(sections).filter((name) => !JSON.stringify(sections[name]).includes('"scholarly_basis":'));

export function registerAgentProtocol(mcp: McpServer) {
    mcp.registerTool(
        "get_agent_protocol",
        {
            title: "Get Methodology Protocol",
            description: "Retrieve the full calculation rules for one Zakat methodology: how it treats each asset and liability type, its Nisab standard, and the scholarly basis where ZakatFlow has recorded one. our_readings lists the rules that are ZakatFlow's own reading, not a published ruling. Use this when the user asks how or why a methodology treats an asset or debt a certain way. Only the eight listed methods have rules here. Takes no amounts.",
            inputSchema: z.strictObject({
                methodology_id: z.string().describe("Methodology ID: bradford, hanafi, shafii, maliki, hanbali, amja, qaradawi, or tahir_anwar."),
            }),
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
            const match = findPreset(methodology_id.trim().toLowerCase());
            if (!match) {
                return {
                    isError: true,
                    content: [{
                        type: "text" as const,
                        text: `ZakatFlow holds no rules for "${methodology_id}". Available: ${MADHAB_IDS.join(', ')}`,
                    }],
                };
            }

            // Only the published rules. The core package's interview scripts tell a model how to
            // behave, which app directories do not allow in tool results.
            const [id, preset] = match;
            // With the US ages and rates, because the chat apps only ask about US accounts
            const { meta, thresholds, assets, liabilities } = applyLaw(preset);
            const rules = {
                methodology_id: id,
                name: meta.name,
                summary: meta.description,
                reference: meta.reference,
                thresholds,
                assets,
                liabilities,
                our_readings: getOurReadings(preset),
                no_scholarly_basis_recorded_for: withoutBasis({ ...assets, liabilities }),
            };

            return {
                content: [{
                    type: "text" as const,
                    text: JSON.stringify(rules, withoutUiCopy),
                }],
            };
        }
    );
}
