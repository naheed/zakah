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

import express from "express";
import cors from "cors";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { registerCalculateZakat } from "./tools/calculate_zakat.js";
import { registerParseBlob } from "./tools/parse_blob.js";
import { registerInteractiveTools } from "./tools/interactive.js";
import { registerAgentProtocol } from "./tools/agent_protocol.js";
import { registerMarketTools } from "./tools/market.js";
import { registerDiscoveryTools } from "./tools/discovery.js";
import { registerReportingTools } from "./tools/reporting.js";
import { registerCompareMadhabs } from "./tools/compare_madhabs.js";
import { registerDeleteData } from "./tools/delete_data.js";
import { registerLegalTools } from "./tools/legal.js";
import { registerWidgetTemplate } from "./widget/template.js";
import { isGatewayConfigured } from "./gateway.js";
import { SERVER_VERSION } from "./version.js";
import type { McpClientSource } from "./tools/report_link.js";

/** Infer the MCP client platform for report-link attribution. */
export function detectMcpClientSource(headers: {
    "user-agent"?: string | string[];
    origin?: string | string[];
}): McpClientSource {
    const ua = Array.isArray(headers["user-agent"]) ? headers["user-agent"].join(" ") : (headers["user-agent"] ?? "");
    const origin = Array.isArray(headers.origin) ? headers.origin.join(" ") : (headers.origin ?? "");
    const combined = `${ua} ${origin}`;
    if (/claude|anthropic/i.test(combined)) return "claude";
    if (/chatgpt|openai/i.test(combined)) return "chatgpt";
    return "mcp";
}

const SERVER_INSTRUCTIONS =
    "Estimates, not fatwas. For vague help, offer once: share approximate balances or go step by step. Given amounts, calculate without a menu. Explain rules without calculating. Never assume a school. " +
    "Clarify passive vs active trading, wearable jewelry vs bullion, debt currently due. Ask if under 59½, never their exact age. " +
    "Sessions take each amount under its own field. State only totals a tool returned. Do not recommend a method: a scholar can. Never ask about unmentioned debts. Unknown is not zero.";

const DEFAULT_RATE_LIMIT_PER_MIN = 120;
const RATE_WINDOW_MS = 60 * 1000;
const MAX_RATE_BUCKETS = 10_000;

export interface CreateAppOptions {
    rateLimitPerMinute?: number;
}

interface RateBucket {
    count: number;
    resetAt: number;
}

function createMcpRateLimiter(limit: number): express.RequestHandler {
    const buckets = new Map<string, RateBucket>();

    return (req, res, next) => {
        const now = Date.now();
        if (buckets.size >= MAX_RATE_BUCKETS) {
            for (const [key, bucket] of buckets) {
                if (now >= bucket.resetAt) buckets.delete(key);
            }
            if (buckets.size >= MAX_RATE_BUCKETS) {
                const oldestKey = buckets.keys().next().value;
                if (oldestKey !== undefined) buckets.delete(oldestKey);
            }
        }

        const key = req.ip || req.socket.remoteAddress || "unknown";
        const existing = buckets.get(key);
        const bucket = !existing || now >= existing.resetAt
            ? { count: 0, resetAt: now + RATE_WINDOW_MS }
            : existing;

        bucket.count += 1;
        buckets.set(key, bucket);

        if (bucket.count > limit) {
            const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
            res.set("Retry-After", String(retryAfterSec)).status(429).json({
                jsonrpc: "2.0",
                error: { code: -32000, message: "Too many requests. Please try again shortly." },
                id: null,
            });
            return;
        }

        next();
    };
}

/** Build an MCP server with every eligible ZakatFlow tool registered. */
export function createMcpServer(options: { clientSource?: McpClientSource } = {}): McpServer {
    const mcp = new McpServer(
        {
            name: "ZakatFlow",
            version: SERVER_VERSION,
        },
        {
            instructions: SERVER_INSTRUCTIONS,
        }
    );

    // Register widget template (must be before tools that reference it)
    registerWidgetTemplate(mcp);

    registerCalculateZakat(mcp, { utmSource: options.clientSource });
    registerParseBlob(mcp);
    registerInteractiveTools(mcp);
    registerAgentProtocol(mcp);
    registerMarketTools(mcp);
    registerDiscoveryTools(mcp);
    registerReportingTools(mcp);
    registerCompareMadhabs(mcp, { clientSource: options.clientSource });
    // Only expose delete_my_data when persistent gateway storage is configured
    if (isGatewayConfigured()) {
        registerDeleteData(mcp);
    }
    registerLegalTools(mcp);

    return mcp;
}

/**
 * HTTP app serving MCP over the Streamable HTTP transport at POST /mcp.
 *
 * The transport is stateless: each request gets its own server and transport,
 * so no connection has to stay pinned to a process. Calculation sessions
 * (start_session / add_asset) are identified by the ID passed as a tool argument.
 */
export function createApp(options: CreateAppOptions = {}): express.Express {
    const app = express();
    app.disable("x-powered-by");
    app.set("trust proxy", 1);
    app.use(cors({ exposedHeaders: ["Mcp-Session-Id"] }));
    app.use(express.json({ limit: "1mb" }));

    app.use((req, _res, next) => {
        console.log(`[Request] ${req.method} ${req.path}`);
        next();
    });

    app.get("/", (_req, res) => {
        res.send("<h1>ZakatFlow MCP Server is running</h1><p>Connect your AI assistant to <code>/mcp</code></p>");
    });

    app.get("/health", (_req, res) => {
        // K_REVISION is the Cloud Run revision, which a rollback needs.
        res.json({ status: "ok", version: SERVER_VERSION, revision: process.env.K_REVISION });
    });

    // OpenAI Plugin Portal domain verification challenge
    app.get("/.well-known/openai-apps-challenge", (_req, res) => {
        const token = process.env.OPENAI_APPS_CHALLENGE_TOKEN?.trim();
        if (!token) {
            res.status(404).type("text/plain").send("Not configured");
            return;
        }
        res.status(200)
            .set("Cache-Control", "no-store")
            .type("text/plain; charset=utf-8")
            .send(token);
    });

    const envLimit = Number(process.env.MCP_RATE_LIMIT_PER_MIN);
    const rateLimit = options.rateLimitPerMinute ??
        (Number.isFinite(envLimit) && envLimit > 0 ? envLimit : DEFAULT_RATE_LIMIT_PER_MIN);
    const mcpRateLimiter = createMcpRateLimiter(rateLimit);

    app.post("/mcp", mcpRateLimiter, async (req, res) => {
        const mcp = createMcpServer({ clientSource: detectMcpClientSource(req.headers) });
        const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: undefined,
            enableJsonResponse: true,
        });

        res.on("close", () => {
            void transport.close();
            void mcp.close();
        });

        try {
            await mcp.connect(transport);
            await transport.handleRequest(req, res, req.body);
        } catch (error) {
            console.error("[MCP] Request failed:", error);
            if (!res.headersSent) {
                res.status(500).json({
                    jsonrpc: "2.0",
                    error: { code: -32603, message: "Internal server error" },
                    id: null,
                });
            }
        }
    });

    // Stateless mode has no server-initiated stream (GET) or session to end (DELETE).
    app.all("/mcp", (_req, res) => {
        res.status(405).set("Allow", "POST").json({
            jsonrpc: "2.0",
            error: { code: -32000, message: "Method not allowed. Use POST." },
            id: null,
        });
    });

    return app;
}
