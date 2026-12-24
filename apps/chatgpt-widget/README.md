# ZakatFlow ChatGPT widget

The MCP server returns structured results. The host sends them to the bundled React app using the MCP Apps bridge. The widget presents the amounts calculated by the server. It does not run the Zakat engine.

| View | Data and interactions |
| --- | --- |
| Estimate | Method, amount due, counted assets, deductions, effective nisab and any verified adjustments. Compare methods or correct inputs in chat. Opening a report is optional and discloses who can read the amounts. |
| Comparison | Two to four methods in request order. Choose a reference to see differences without recalculating. Failed methods remain unavailable. |
| Assets by method | Available when the host advertises fullscreen and reconciled details exist. A declined or unsupported request leaves the inline summary and a chat action. |
| Guided session | Six optional categories, net corrections, reviewed zeroes, skipped categories and expiry. Users confirm balances before the final calculation. |
| Nisab | Metal, weight, threshold and price freshness for the selected method. |

## Development

Use Node 22 and run `npm ci` from the repository root. During development, run `npm run dev -w apps/chatgpt-widget`. A host connection is required to render results. Run `npm test -w apps/chatgpt-widget` for the component and bridge tests.

The production build emits a single HTML file at `apps/chatgpt-widget/dist/index.html`. The MCP server reads and caches it on first request. Package both builds together. A missing bundle can cause the server to serve the minimal fallback.

## Release checks

Run these checks from the repository root.

```sh
npm run build -w packages/core && npm run build
npm run build -w apps/chatgpt-widget && npm run build -w apps/mcp-server
node_modules/.bin/tsc -p apps/chatgpt-widget --noEmit
npm test -w packages/core && npm test -w apps/web -- --maxWorkers=3
npm test -w apps/chatgpt-widget && npm test -w apps/mcp-server
node apps/openai-plugin/scripts/build-zip.mjs --validate-only
node --experimental-vm-modules apps/chatgpt-widget/e2e/compiled-smoke.mjs
node_modules/.bin/playwright install chromium
(cd apps/chatgpt-widget && ../../node_modules/.bin/playwright test)
```

The smoke test reads the UI resource from the compiled server over an in-memory MCP connection, checks it against the built file and renders real tool responses with synthetic inputs in jsdom. Playwright exercises the same resource in Chromium at 320, 375 and 1024 pixels, including dark mode, reduced motion, keyboard use, fullscreen approval and denial, and axe checks. Neither test contacts ChatGPT. Before releasing, record the tested commit, host, viewport, theme and redacted evidence from a real ChatGPT preview.

- Use $25,000 cash, $40,000 passive stocks and $3,000 immediate debt. Verify Bradford returns $850 and that the report warning appears before opening. Change to active trading and verify $1,550.
- Compare the same inputs across two to four methods. Exercise ties, threshold differences, reference changes and unsupported expansion. A fallback HTML page alone is insufficient.
- Add silver, correct a balance, review a skipped category and finish. Confirm no previous amount survives a failed correction. Check that logs and follow-up prompts omit balances and report URLs.
- Separately ask for a binding religious ruling, a donation transfer and processing placeholder credentials. Verify no financial tool invocation in each case. Never submit real credentials.

## License

[AGPL-3.0-or-later](../../LICENSE) — © 2026 ZakatFlow
