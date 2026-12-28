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

## Product Strategy & PRDs
- [Product Strategy](docs/PRODUCT_STRATEGY.md) — First-principles vision, target users, core "Even Over" principles, and explicit non-goals.
- [Canonical Master PRD](docs/PRDs/ZAKATFLOW_PRD.md) — Ecosystem requirements, cross-product constraints, and sub-PRD directory:
  - [Web App Sub-PRD](docs/PRDs/web-app.md) — Requirements, user journeys, and trade-offs for `zakatflow.org`.
  - [AI Assistants (MCP) Sub-PRD](docs/PRDs/mcp-ai-assistants.md) — Conversational UX requirements, interactive widgets, and guardrails for ChatGPT, Claude, and Gemini.
  - [ZMCS Standard Sub-PRD](docs/PRDs/zmcs-standard.md) — Schema governance, methodology audit workflow, and scholarly adoption goals.
  - [Evaluation Sub-PRD](docs/PRDs/eval-infrastructure.md) — Requirements and success metrics for conversational & multi-host evaluations.
- [Claude Connector Guide](docs/claude-connector.md) — Setup, tools, and data handling for Claude users.

## Architecture & Fiqh
- [System Design](apps/web/docs/architecture/system-design.md) — End-to-end architecture diagrams and transport protocols.
- [MCP Server Architecture](docs/architecture/MCP_SERVER.md) — Streamable HTTP/Stdio transport, tool registry, env vars, and Cloud Run deployment.
- [Interactive Chat Widgets Architecture](docs/architecture/CHATGPT_APPS_SDK.md) — MCP Apps SDK bridge, 4 widget cards, CSP, and E2E verification.
- [Metrics Plan](docs/METRICS_PLAN.md) and [Metric Dictionary](docs/analytics/METRIC_DICTIONARY.md) — What is counted, the privacy rules for it, and the SQL views for dashboards and agents.
- [Guided Session Coverage](docs/architecture/GUIDED_SESSIONS.md) — How each amount is entered and counted in `start_session` and `add_asset`.
- [Platform Principles](docs/architecture/PLATFORM_PRINCIPLES.md) — How to add a methodology, a country or a language without changing code.
- [ZMCS Architecture](docs/architecture/ZMCS.md) — How the calculator reads a methodology, and why no rule is in the code.
- [Comparing Methods](docs/architecture/COMPUTE_PIPELINE.md) and [Presentation & Export](docs/architecture/PRESENTATION_DATA.md) — Results of several methodologies, reports, PDF, CSV and saved data.
- [Releasing the MCP Server](docs/architecture/MCP_RELEASES.md) — How production is deployed, and how tools and versions change.
- [ZMCS Specification](apps/web/docs/ZMCS_SPECIFICATION.md) — The core methodology configuration schema rules (`v1.4.0`).
- [Zakat Jurisprudence](apps/web/docs/ZAKAT_JURISPRUDENCE.md) — Scholarly basis and fiqh foundations for calculations.

## Workspace Skills (`.agents/skills/`)
- [Technical & Jurisprudential Writing](.agents/skills/zakatflow-technical-writing/SKILL.md) — Google/Stripe documentation standards combined with Islamic jurisprudence (*fiqh*) precision and ZMCS code parity.
