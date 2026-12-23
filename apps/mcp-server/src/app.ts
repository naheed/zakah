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

/** Build an MCP server with every ZakatFlow tool registered. */
export function createMcpServer(): McpServer {
    const mcp = new McpServer({
        name: "ZakatFlow MCP Server",
        version: "1.0.0"
    });

    // Register widget template (must be before tools that reference it)
    registerWidgetTemplate(mcp);

    registerCalculateZakat(mcp);
    registerParseBlob(mcp);
    registerInteractiveTools(mcp);
    registerAgentProtocol(mcp);
    registerMarketTools(mcp);
    registerDiscoveryTools(mcp);
    registerReportingTools(mcp);
    registerCompareMadhabs(mcp);
    registerDeleteData(mcp);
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
export function createApp(): express.Express {
    const app = express();
    app.use(cors());
    app.use(express.json({ limit: "1mb" }));

    app.use((req, _res, next) => {
        console.log(`[Request] ${req.method} ${req.path}`);
        next();
    });

    app.get("/", (_req, res) => {
        res.send("<h1>ZakatFlow MCP Server is running</h1><p>Connect your AI assistant to <code>/mcp</code></p>");
    });

    app.get("/health", (_req, res) => {
        res.json({ status: "ok" });
    });

    app.post("/mcp", async (req, res) => {
        const mcp = createMcpServer();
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
