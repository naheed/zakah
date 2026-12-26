# Architecture: Interactive Chat Widgets (MCP Apps SDK)

Technical design for rendering interactive ZakatFlow cards inside **ChatGPT** and **Claude** via the MCP Apps bridge (`apps/chatgpt-widget` + `apps/mcp-server`).

> For the conversational product requirements, UX principles, and non-goals, see [AI Assistants (MCP) Sub-PRD](../PRDs/mcp-ai-assistants.md). For release verification, see [Host Checks](../../apps/chatgpt-widget/HOST_CHECKS.md).

---

## 1. Overview & System Context

When an AI assistant calls a ZakatFlow MCP tool, `apps/mcp-server` returns both a concise text summary (for text-only clients such as Claude Code or Gemini CLI) and a typed `structuredContent` payload linked to the widget template resource `ui://zakatflow/calculator-widget.html`.

```mermaid
graph TB
    User["User (ChatGPT / Claude)"] --> Host["AI Host Client"]
    Host -->|"Streamable HTTP (POST /mcp)"| MCP["apps/mcp-server"]
    MCP -->|"@zakatflow/core"| Engine["ZMCS v1.3.0 Engine"]
    MCP -->|"structuredContent + ui:// resource"| Bridge["MCP Apps bridge (src/host.ts)"]
    Bridge -->|"PostMessage + Host Styles"| Widget["apps/chatgpt-widget (Sandboxed iframe)"]
    Widget -->|"User-initiated deep link"| Web["zakatflow.org"]
```

### Package Boundaries

| Package | Responsibility | Key Dependencies |
| :--- | :--- | :--- |
| `packages/core` | ZMCS `v1.3.0` calculation engine, 8 presets, 8 agent protocols, Zod schemas | `zod` (zero UI deps) |
| `apps/mcp-server` | Streamable HTTP & Stdio MCP tools, widget URI registration, ephemeral sessions, conversation evals | `@zakatflow/core`, `@modelcontextprotocol/sdk` |
| `apps/chatgpt-widget` | Self-contained, unminified single-file widget + Playwright E2E/a11y suite | Preact (through the React API), Tailwind 4 |
| `apps/openai-plugin` | OpenAI Portable Agent Plugin manifest (`plugin.json`), companion `SKILL.md`, ZIP builder | Zero runtime deps |

---

## 2. Widget Views & State Routing

`apps/chatgpt-widget/src/App.tsx` connects via `useHost()` (`src/host.ts`) and applies the host's light/dark theme, fonts, and CSS variables immediately via `useHostStyles()`. Incoming tool results are routed by **data shape discrimination** (`src/state.ts`), decoupling the widget from specific tool names:

| View Kind | Component | Key Capabilities |
| :--- | :--- | :--- |
| `result` | `ZakatResultCard` | Obligation hero figure, Nisab status, expandable `InputReview` (raw entered vs. counted amounts), `Explanation` (methodology rulings), `Actions` (one-click **Edit inputs** follow-up message), and `ReportLink` (privacy warning shown before opening `zakatflow.org`). |
| `comparison` | `MethodologyComparisonCard` | Side-by-side totals across 2–4 methodologies, selectable reference methodology, expandable `AssetMatrix` (**Compare assets**), difference explanations, one follow-up question about the largest difference with a single confirmed cause (`src/followUp.ts`), and fullscreen state retention. |
| `session` | `SessionProgressCard` | Running balances across step-by-step intake with revision-number guard against out-of-order updates, provisional subtotal notices, and next-step prompts. |
| `nisab` | `NisabCard` | Methodology-specific gold or silver Nisab threshold with spot prices and pricing date. |

The Nisab card, and the result card with **Review inputs** open (example amounts):

<img src="../images/nisab.png" alt="Nisab card for Hanafi showing $834.16 for 612.36 g of silver and the pricing date" width="480">

<img src="../images/review-inputs.png" alt="Result card with Review inputs open, listing each entered amount and how much of it counted" width="480">

See also the [comparison card](../images/comparison.png) and the [session card](../images/guided-session.png).

### Accessibility & Host Interaction
- **Screen-reader live announcements:** A persistent `<p role="status">` region announces updated totals, comparisons, sessions, and Nisab values whenever a new view renders.
- **Follow-up messages & external links:** Uses the host's native OpenAI bridge (`window.openai.sendFollowUpMessage` / `openExternal`) when present, falling back cleanly to the standard MCP Apps messages, sent by `src/host.ts` (`sendMessage` / `openLink`).

---

## 3. Packaging & Content Security Policy

`apps/chatgpt-widget` is intentionally isolated from `apps/web`:
- Builds to a **single self-contained HTML file** (a small inlining plugin in `vite.config.ts`), left unminified so that directory reviewers can read it, served directly by `apps/mcp-server/src/widget/template.ts`.
- Uses Tailwind CSS 4 cleanly without conflicting with `apps/web`'s Tailwind CSS 3 / shadcn configuration.
- Enforces a strict CSP:
  - `connectDomains: []` and `resourceDomains: []` — the widget makes **zero outbound network requests** from the iframe.
  - `openai/widgetDomain` is set to `https://mcp.zakatflow.org` for ChatGPT, while shared `ui.domain` stays unset so Claude accepts its own `claudemcpcontent.com` sandbox origin.

---

## 4. Verification & Testing Layers

| Layer | Location | What It Verifies |
| :--- | :--- | :--- |
| **Unit & Component Tests** | `apps/chatgpt-widget/src/__tests__/` | View routing, `InputReview`, `AssetMatrix`, `Explanation`, `Nisab`, `ReportLink`, `Actions`, bridge callbacks, and formatting. |
| **Playwright Rendering & A11y** | `apps/chatgpt-widget/e2e/` (`widget.spec.ts`, `accessibility.spec.ts`, `compiled-smoke.mjs`) | Simulated host rendering across desktop/mobile viewports, light/dark themes, no clipping, and zero `axe-core` WCAG 2.1 AA violations. |
| **Live Bundle Check** | `node apps/chatgpt-widget/e2e/live-check.mjs` | Confirms the deployed server serves the exact widget bundle hash verified in CI (`current` vs. `different` / `fallback`). |
| **Manual Cross-Host Checks** | [apps/chatgpt-widget/HOST_CHECKS.md](../../apps/chatgpt-widget/HOST_CHECKS.md) | End-to-end verification in real ChatGPT and Claude clients (web + mobile) after any widget or tool deploy. |
| **Conversation Evals** | [apps/mcp-server/evals/conversations/README.md](../../apps/mcp-server/evals/conversations/README.md) | Deterministic PR checks + live model runs measuring tool routing, input accuracy, clarification quality, and refusals. |

---

## 5. References

- [MCP Apps SDK](https://modelcontextprotocol.io/apps)
- [MCP Server Architecture](MCP_SERVER.md)
- [AI Assistants (MCP) Sub-PRD](../PRDs/mcp-ai-assistants.md)
- [OpenAI Plugin Submission README](../../apps/openai-plugin/README.md)
