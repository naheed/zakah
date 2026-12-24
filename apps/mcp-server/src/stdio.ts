import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerCalculateZakat } from "./tools/calculate_zakat.js";
import { registerParseBlob } from "./tools/parse_blob.js";
import { registerInteractiveTools } from "./tools/interactive.js";
import { registerAgentProtocol } from "./tools/agent_protocol.js";
import { registerCompareMadhabs } from "./tools/compare_madhabs.js";
import { registerWidgetTemplate } from "./widget/template.js";
import { SERVER_VERSION } from "./version.js";

// Initialize MCP Server
const mcp = new McpServer({
    name: "ZakatFlow MCP Server (Stdio)",
    version: SERVER_VERSION
});

// Register widget template (must be before tools that reference it)
registerWidgetTemplate(mcp);

// Register Tools
registerCalculateZakat(mcp);
registerParseBlob(mcp);
registerInteractiveTools(mcp);
registerAgentProtocol(mcp);
registerCompareMadhabs(mcp);

// Connect via Stdio
async function main() {
    const transport = new StdioServerTransport();
    await mcp.connect(transport);
    console.error("ZakatFlow MCP Server (Stdio) running on stdio");
}

main().catch((error) => {
    console.error("Fatal error in main():", error);
    process.exit(1);
});
