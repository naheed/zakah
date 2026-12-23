/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
    registerAppResource,
    RESOURCE_MIME_TYPE,
} from "@modelcontextprotocol/ext-apps/server";

// ---------------------------------------------------------------------------
// Widget Template URIs
// ---------------------------------------------------------------------------
export const WIDGET_URI = "ui://zakatflow/calculator-widget.html";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Resolves cleanly from both src/widget/template.ts and dist/widget/template.js,
// and matches apps/mcp-server/Dockerfile runner layout.
const BUNDLED_WIDGET_PATH = path.resolve(
    __dirname,
    "../../../chatgpt-widget/dist/index.html"
);

// Minimal, theme-aware fallback HTML if the widget bundle has not been built yet.
const FALLBACK_WIDGET_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ZakatFlow Calculator</title>
  <style>
    :root { color-scheme: light dark; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; padding: 12px; color: CanvasText; background: transparent; }
    .card { border: 1px solid color-mix(in srgb, CanvasText 15%, transparent); border-radius: 12px; padding: 16px; }
    h2 { margin: 0 0 8px; font-size: 16px; }
    .row { display: flex; justify-content: space-between; font-size: 14px; margin: 4px 0; }
    .muted { opacity: 0.7; font-size: 12px; }
    .disclaimer { margin-top: 12px; text-align: center; font-size: 11px; opacity: 0.7; }
  </style>
</head>
<body>
  <div class="card" id="app">
    <h2>ZakatFlow</h2>
    <p class="muted">Waiting for calculation results…</p>
  </div>
  <script type="module">
    const fmt = (v) => '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    window.addEventListener('message', (event) => {
      let msg;
      try { msg = typeof event.data === 'string' ? JSON.parse(event.data) : event.data; } catch { return; }
      const data = msg?.method === 'ui/notifications/tool-result' ? msg?.params?.result?.structuredContent : null;
      if (!data) return;
      const el = document.getElementById('app');
      if (data.type === 'comparison' && Array.isArray(data.comparisons)) {
        el.innerHTML = '<h2>Methodology Comparison</h2>' + data.comparisons.map((c) =>
          '<div class="row"><span>' + esc(c.methodologyName) + '</span><strong>' + (c.error ? esc(c.error) : fmt(c.zakatDue)) + '</strong></div>'
        ).join('') + '<p class="disclaimer">ZakatFlow provides calculations, not fatwas. Consult a qualified scholar.</p>';
      } else if (data.type === 'session_progress' && Array.isArray(data.assets)) {
        el.innerHTML = '<h2>Session Progress</h2>' + data.assets.map((a) =>
          '<div class="row"><span>' + esc(a.type) + '</span><strong>' + fmt(a.amount) + '</strong></div>'
        ).join('') + (data.runningZakat !== undefined ? '<div class="row"><span>Estimated Zakat</span><strong>' + fmt(data.runningZakat) + '</strong></div>' : '');
      } else if (typeof data.zakatDue === 'number') {
        el.innerHTML = '<h2>' + esc(data.methodology || 'Zakat Calculation') + '</h2>' +
          '<div class="row"><span>Zakat Due</span><strong>' + fmt(data.zakatDue) + '</strong></div>' +
          '<div class="row"><span>Net Zakatable Wealth</span><span>' + fmt(data.netZakatableWealth) + '</span></div>' +
          '<div class="row"><span>Nisab Threshold</span><span>' + fmt(data.nisab) + '</span></div>' +
          '<p class="disclaimer">ZakatFlow provides calculations, not fatwas. Consult a qualified scholar.</p>';
      }
    });
  </script>
</body>
</html>`;

let cachedWidgetHtml: string | null = null;

/** Reset cached widget HTML (used for testing). */
export function resetWidgetHtmlCache(): void {
    cachedWidgetHtml = null;
}

/**
 * Returns the self-contained widget HTML built from apps/chatgpt-widget.
 * Caches the bundled file once loaded.
 */
export function getWidgetHtml(): string {
    if (cachedWidgetHtml) return cachedWidgetHtml;
    try {
        if (fs.existsSync(BUNDLED_WIDGET_PATH)) {
            const html = fs.readFileSync(BUNDLED_WIDGET_PATH, "utf-8");
            if (html.trim().length > 0) {
                cachedWidgetHtml = html;
                return cachedWidgetHtml;
            }
        }
    } catch (error) {
        console.warn("[Widget] Failed to load bundled widget HTML:", (error as Error).message);
    }
    console.warn(`[Widget] Bundled widget not found at ${BUNDLED_WIDGET_PATH}; serving minimal fallback.`);
    return FALLBACK_WIDGET_HTML;
}

/**
 * Registers the ZakatFlow calculator widget template as an MCP App resource.
 * This template is referenced by tools via _meta.ui.resourceUri.
 */
export function registerWidgetTemplate(server: McpServer) {
    registerAppResource(
        server,
        "ZakatFlow Calculator Widget",
        WIDGET_URI,
        {
            description: "Interactive Zakat calculation, methodology comparison, and session progress cards rendered in the conversation",
        },
        async () => ({
            contents: [
                {
                    uri: WIDGET_URI,
                    mimeType: RESOURCE_MIME_TYPE,
                    text: getWidgetHtml(),
                    _meta: {
                        ui: {
                            prefersBorder: true,
                            csp: {
                                connectDomains: [],
                                resourceDomains: [],
                            },
                        },
                        // ChatGPT only. Leave the shared ui.domain key unset: Claude accepts nothing there but
                        // its own {hash}.claudemcpcontent.com origin, and shows an error instead of the widget.
                        "openai/widgetDomain": "https://mcp.zakatflow.org",
                        "openai/widgetCSP": {
                            connect_domains: [],
                            resource_domains: [],
                            redirect_domains: ["https://zakatflow.org"],
                        },
                        "openai/widgetDescription":
                            "Interactive Zakat calculation showing amount due, methodology breakdown, methodology comparison, session progress, and link to full report on ZakatFlow.org.",
                    },
                },
            ],
        })
    );
}
