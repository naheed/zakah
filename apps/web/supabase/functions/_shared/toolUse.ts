/** What the chat server may count. A test there checks that every tool is on the list. */

export const SURFACES = ["chatgpt", "claude", "gemini", "cursor", "mcp"];

export const TOOLS = [
  "calculate_zakat", "compare_madhabs", "parse_blob_input", "start_session", "add_asset", "list_methodologies", "get_nisab_info",
  "get_agent_protocol", "get_market_prices", "create_report_link", "view_legal", "delete_my_data",
];

/** The labels that each metric can have, in order. */
export const TOOL_METRICS: Record<string, [string[], string[]]> = {
  tool_call: [TOOLS, ["ok", "error", "validation_error"]],
  tool_signal: [["correction", "possible_overlap", "stale_revision", "session_ready", "report_link", "no_report_link", "fallback_prices"], TOOLS],
  rate_limited: [[""], [""]],
};
