/**
 * Trace a calculation step. Off by default: these messages contain the user's
 * financial figures, and stdout carries the protocol in the stdio MCP server.
 * Set ZMCS_DEBUG=1 to turn it on.
 */
export function debugLog(...args: unknown[]): void {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    if (env?.ZMCS_DEBUG === '1') console.log(...args);
}
