# ZakatFlow ChatGPT widget

The MCP server returns structured results. The host sends them to the bundled Preact app using the MCP Apps bridge. The widget presents the amounts calculated by the server. It does not run the Zakat engine.

| View | Data and interactions |
| --- | --- |
| Estimate | Method, amount due, counted assets, deductions, effective nisab and any verified adjustments. **Review inputs** expands in place to show what was entered next to what counted. It is hidden when the server sends no review data. A corrected estimate also shows the total it replaces, the difference and what changed. Compare methods or correct inputs in chat. Opening a report is optional and discloses who can read the amounts. |
| Comparison | Two to four methods in request order. Choose a reference to see differences without recalculating. When worn jewelry, long-term investments or a nisab is the only cause of a difference, one button asks about the largest such difference in chat, without amounts. Otherwise the button asks for a general explanation. Failed methods remain unavailable. |
| Assets by method | Available when the host advertises fullscreen and reconciled details exist. A declined or unsupported request leaves the inline summary and a chat action. |
| Guided session | Six optional categories, net corrections, reviewed zeroes, skipped categories and expiry. Details such as crypto, jewelry, metal by weight and a monthly mortgage payment are listed with their own unit. Amounts that may already be part of another balance are listed apart from the subtotal until the user settles them. Users confirm balances before the final calculation. |
| Nisab | Metal, weight, threshold and price freshness for the selected method. |

<img src="../../docs/images/review-inputs.png" alt="Estimate card with Review inputs open, listing each entered amount and how much of it counted" width="480">

*Example amounts. More cards: [comparison](../../docs/images/comparison.png), [guided session](../../docs/images/guided-session.png), [nisab](../../docs/images/nisab.png).*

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
node_modules/.bin/tsc -p apps/mcp-server/evals --noEmit
node apps/openai-plugin/scripts/build-zip.mjs --validate-only
node --experimental-vm-modules apps/chatgpt-widget/e2e/compiled-smoke.mjs
node_modules/.bin/playwright install chromium
(cd apps/chatgpt-widget && ../../node_modules/.bin/playwright test)
```

The smoke test reads the UI resource from the compiled server over an in-memory MCP connection, checks it against the built file and renders real tool responses with synthetic inputs in jsdom. Playwright exercises the same resource in Chromium at 320, 375 and 1024 pixels, including dark mode, reduced motion, keyboard focus and order, status announcements, clipped or lost text after resizing, fullscreen approval and denial, and axe checks. Neither test contacts ChatGPT. To rerun one browser file while developing, add its name, such as `playwright test accessibility`.

After deploying, run `node apps/chatgpt-widget/e2e/live-check.mjs` to confirm that the server has the widget you tested, then complete the [ChatGPT host checks](HOST_CHECKS.md). They cover real rendering, follow-ups in the conversation and declining unsupported requests, with synthetic inputs and expected amounts.

## License

[AGPL-3.0-or-later](../../LICENSE) — © 2026 ZakatFlow
