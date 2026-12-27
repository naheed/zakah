// AGPL-3.0-or-later
import type { IncomingHttpHeaders } from "node:http";
import type { McpClientSource } from "./tools/report_link.js";

/** Infer the MCP client platform for report-link attribution. */
export function detectMcpClientSource(headers: IncomingHttpHeaders): McpClientSource {
    const combined = `${headers["user-agent"] ?? ""} ${headers.origin ?? ""}`;
    if (/claude|anthropic/i.test(combined)) return "claude";
    if (/chatgpt|openai/i.test(combined)) return "chatgpt";
    return "mcp";
}

/** The same, with two more assistants. Only for the counts of tool use, because the website knows the three above. */
export const detectSurface = (headers: IncomingHttpHeaders): string => {
    const source = detectMcpClientSource(headers);
    return source !== "mcp" ? source : /gemini|cursor/i.exec(headers["user-agent"] ?? "")?.[0].toLowerCase() ?? source;
};
