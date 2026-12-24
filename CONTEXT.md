# ZakatFlow Global Context Index

This file is the **master index** for AI Agents operating in the ZakatFlow repository. 

To conserve context tokens and prevent hallucinations, **DO NOT** request monolithic files. Use this index to locate the specific, atomic Markdown file required for your current task.

## Key Root Files
- [AGENTS.md](./AGENTS.md) — Manifest of all AI agent personas, rules, and boundaries.
- [README.md](./README.md) — High-level project onboarding and setup.
- [CONTRIBUTING.md](./CONTRIBUTING.md) — Human/AI contribution workflows and PR processes.

## Rules & Standards (`apps/web/docs/rules/`)
When building features, refer to these strict guidelines:
- [React Style & CSS](apps/web/docs/rules/react-style.md) — UI logic, shadcn/ui, Tailwind semantic tokens, accessibility.
- [Content & Voice](apps/web/docs/rules/content-voice.md) — The "Dignified Guide" tone, methodology glossary, and number formatting.
- [Backend & Security](apps/web/docs/rules/backend-architecture.md) — Supabase Edge Functions, Row Level Security, Plaid handling.
- [Monorepo Contract](apps/web/docs/rules/monorepo.md) — Rules for dependencies, Lovable build constraints, and workspace resolution.

## Product Strategy & Guides
- [Product Strategy](docs/PRODUCT_STRATEGY.md) — First-principles vision, target users, key decisions, and explicit non-goals.
- [Web Product Guide](apps/web/PRODUCT.md) — User journeys, product decisions, and non-goals for `zakatflow.org`.
- [AI Assistants Product Guide](apps/mcp-server/PRODUCT.md) — Conversational UX principles, experiences, and guardrails for ChatGPT, Claude, and Gemini.
- [Evaluation PRD](docs/PRDs/eval-infrastructure.md) — Product requirements and success metrics for conversational & multi-host evaluations.
- [Claude Connector Guide](docs/claude-connector.md) — Setup, tools, and data handling for Claude users.

## Architecture & Fiqh
- [System Design](apps/web/docs/architecture/system-design.md) — End-to-end architecture diagrams and transport protocols.
- [MCP Server Architecture](docs/architecture/MCP_SERVER.md) — Streamable HTTP/Stdio transport, tool registry, env vars, and Cloud Run deployment.
- [Interactive Chat Widgets Architecture](docs/architecture/CHATGPT_APPS_SDK.md) — MCP Apps SDK bridge, 4 widget cards, CSP, and E2E verification.
- [ZMCS Specification](apps/web/docs/ZMCS_SPECIFICATION.md) — The core methodology configuration schema rules (`v1.1.0`).
- [Zakat Jurisprudence](apps/web/docs/ZAKAT_JURISPRUDENCE.md) — Scholarly basis and fiqh foundations for calculations.

## Workspace Skills (`.agents/skills/`)
- [Technical & Jurisprudential Writing](.agents/skills/zakatflow-technical-writing/SKILL.md) — Google/Stripe documentation standards combined with Islamic jurisprudence (*fiqh*) precision and ZMCS code parity.
