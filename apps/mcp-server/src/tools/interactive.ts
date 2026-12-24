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

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerAppTool } from "@modelcontextprotocol/ext-apps/server";
import { z } from "zod";
import { SessionStore } from "../session/store.js";
import { calculateZakat, ZAKAT_PRESETS } from "@zakatflow/core";
import { getMetalPrices } from "../prices.js";
import { financialFields, retirementAccess, UNDER_59_HALF_ASSUMED } from "./financial_input.js";
import { WIDGET_URI } from "../widget/template.js";

const SESSION_ASSET_ORDER = ['cash', 'gold', 'silver', 'stocks', 'retirement', 'loans'] as const;

function nextStepHint(completed: Set<string>): string {
    const remaining = SESSION_ASSET_ORDER.filter((t) => !completed.has(t));
    if (remaining.length === 0) {
        return "All core categories added. Call calculate_zakat for your full breakdown and report link.";
    }
    return `Next you can add ${remaining[0]} (or call calculate_zakat when ready).`;
}

export function registerInteractiveTools(server: McpServer) {
    // Tool to start a session
    server.registerTool(
        "start_session",
        {
            title: "Start Session",
            description: "Start a new ephemeral in-memory Zakat calculation session for step-by-step asset entry. Sessions expire after 30 minutes of inactivity.",
            outputSchema: {
                sessionId: z.string(),
                methodology: z.string(),
                expiresInMinutes: z.number(),
            },
            annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: false,
            },
            _meta: {
                "openai/toolInvocation/invoking": "Starting session…",
                "openai/toolInvocation/invoked": "Session started",
            },
        },
        async () => {
            const session = SessionStore.create();
            const methodology = ZAKAT_PRESETS[session.formData.madhab]?.meta?.name || session.formData.madhab;
            return {
                content: [{ type: "text" as const, text: `Session started. ID: ${session.id}` }],
                structuredContent: {
                    sessionId: session.id,
                    methodology,
                    expiresInMinutes: 30,
                },
                _meta: { widgetSessionId: session.id },
            };
        }
    );

    // Tool to add assets
    registerAppTool(
        server,
        "add_asset",
        {
            title: "Add Asset",
            description: "Add an asset or liability amount to an existing ephemeral Zakat calculation session and return the updated running estimate.",
            inputSchema: z.strictObject({
                sessionId: z.string().describe("The session ID returned by start_session."),
                assetType: z.enum(SESSION_ASSET_ORDER),
                amount: z.number().describe("Amount in USD to add to this category. Use a negative amount to correct an earlier entry."),
                over_59_half: financialFields.over_59_half,
                first_retirement_access_year: financialFields.first_retirement_access_year,
            }),
            outputSchema: {
                type: z.literal('session_progress'),
                sessionId: z.string(),
                assets: z.array(
                    z.object({
                        type: z.enum(SESSION_ASSET_ORDER),
                        amount: z.number(),
                    })
                ),
                runningZakat: z.number(),
                methodology: z.string(),
                nextHint: z.string(),
            },
            annotations: {
                readOnlyHint: false,
                destructiveHint: false,
                openWorldHint: false,
                idempotentHint: false,
            },
            _meta: {
                ui: {
                    resourceUri: WIDGET_URI,
                },
                "openai/toolInvocation/invoking": "Adding asset to session…",
                "openai/toolInvocation/invoked": "Session updated",
            },
        },
        async ({ sessionId, assetType, amount, over_59_half, first_retirement_access_year }) => {
            const session = SessionStore.get(sessionId);
            if (!session) {
                return {
                    content: [{ type: "text" as const, text: "Session not found. Please start a new session." }],
                    isError: true,
                };
            }

            const currentTotal = session.assets
                .filter((a) => a.type === assetType)
                .reduce((sum, a) => sum + a.amount, 0);
            if (currentTotal + amount < 0) {
                return {
                    content: [{
                        type: "text" as const,
                        text: `Cannot reduce ${assetType} below $0. The session currently has $${currentTotal} of ${assetType}.`,
                    }],
                    isError: true,
                };
            }

            // Map asset type to form data keys
            const updates: Partial<typeof session.formData> = {};
            switch (assetType) {
                case 'cash': updates.checkingAccounts = (session.formData.checkingAccounts || 0) + amount; break;
                case 'gold': updates.goldInvestmentValue = (session.formData.goldInvestmentValue || 0) + amount; break;
                case 'silver': updates.silverInvestmentValue = (session.formData.silverInvestmentValue || 0) + amount; break;
                case 'stocks': updates.passiveInvestmentsValue = (session.formData.passiveInvestmentsValue || 0) + amount; break;
                case 'retirement': updates.traditionalIRABalance = (session.formData.traditionalIRABalance || 0) + amount; break;
                case 'loans': updates.unpaidBills = (session.formData.unpaidBills || 0) + amount; break;
            }

            if (assetType === 'gold' || assetType === 'silver') updates.hasPreciousMetals = true;

            // Later entries keep the answer unless they give a new one
            const answersAccess = over_59_half !== undefined || first_retirement_access_year !== undefined;
            if (answersAccess) {
                Object.assign(updates, retirementAccess({ over_59_half, first_retirement_access_year }));
                session.retirementAccessKnown = true;
            }

            const updatedSession = SessionStore.update(sessionId, updates, { type: assetType, amount });
            if (!updatedSession) {
                return {
                    content: [{ type: "text" as const, text: "Failed to update session." }],
                    isError: true,
                };
            }

            const prices = await getMetalPrices();
            const calculation = calculateZakat(updatedSession.formData, prices.silver, prices.gold);
            const methodology = ZAKAT_PRESETS[updatedSession.formData.madhab]?.meta?.name || updatedSession.formData.madhab;
            const accessNote = updatedSession.formData.traditionalIRABalance > 0 && !updatedSession.retirementAccessKnown
                ? `\n\n${UNDER_59_HALF_ASSUMED}`
                : '';
            const completed = new Set(updatedSession.assets.map((a) => a.type));

            return {
                content: [{
                    type: "text" as const,
                    text: `Updated ${assetType} by adding $${amount}. New Zakat Due: $${calculation.zakatDue.toFixed(2)}${accessNote}`,
                }],
                structuredContent: {
                    type: 'session_progress' as const,
                    sessionId,
                    assets: updatedSession.assets,
                    runningZakat: calculation.zakatDue,
                    methodology,
                    nextHint: nextStepHint(completed),
                },
                _meta: {
                    widgetSessionId: sessionId,
                },
            };
        }
    );
}
