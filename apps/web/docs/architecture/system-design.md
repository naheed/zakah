# ZakatFlow System Design

This document details the high-level infrastructure that powers ZakatFlow's calculation wizard and MCP Server ecosystem.

## High-Level Architecture
```text
┌─────────────────────────────────────────────────────────────────────────┐
│                        apps/web (React / Vite)                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐ │
│  │  Wizard   │  │  Assets  │  │ Donations│  │  Report  │  │ Settings │ │
│  │  Pages    │  │ Dashboard│  │ Tracking │  │  Export  │  │  & Vault │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘ │
│       └──────────────┼───────────────┼──────────────┼───────────┘       │
│                      ▼               ▼              ▼                   │
│           ┌──────────────────────────────────────────────────┐          │
│           │              @zakatflow/core                      │          │
│           │   ZMCS Engine · 9 Presets · Types · Utilities     │          │
│           └──────────────────────────────────────────────────┘          │
│                      │                                                  │
│  ┌───────────────────┼───────────────────────────────────────────────┐  │
│  │  Privacy Vault (AES-256-GCM)  │  Active Hawl Manager  │  Plaid  │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────────────┘
                         │                          │
                         ▼                          ▼
┌──────────────────────────────────┐  ┌────────────────────────────────┐
│       Backend (Supabase)          │  │    apps/mcp-server              │
│  ┌────────┐  ┌────────────────┐  │  │  ┌──────────────────────────┐  │
│  │  Auth   │  │   Edge Funcs   │  │  │  │  MCP Tools (HTTP)*      │  │
│  │(Google) │  │ ┌────────────┐ │  │  │  │  calculate_zakat        │  │
│  └────────┘  │ │ AI Parser  │ │  │  │  │  parse_blob_input       │  │
│  ┌────────┐  │ │ (Gemini)   │ │  │  │  │  list_methodologies     │  │
│  │Postgres│  │ ├────────────┤ │  │  │  │  get_agent_protocol     │  │
│  │   DB   │  │ │ Plaid Sync │ │  │  │  │  get_market_prices      │  │
│  └────────┘  │ └────────────┘ │  │  │  │  create_report_link     │  │
│              │                │  │  │  │  compare_madhabs        │  │
│              │                │  │  │  │  get_nisab_info         │  │
│              │                │  │  │  │  start_session          │  │
│              │                │  │  │  │  add_asset              │  │
│              │                │  │  │  │  view_legal             │  │
│              └────────────────┘  │  │  └──────────────────────────┘  │
└──────────────────────────────────┘  │       uses @zakatflow/core      │
                                      └────────────────────────────────┘
```

\* The local Stdio server has six of these tools. See [MCP Server Architecture](../../../../docs/architecture/MCP_SERVER.md#2-transport-modes).

## Packages
The repository is organized around three primary packages (plus `apps/chatgpt-widget` and `apps/openai-plugin` for AI client integrations):

### `@zakatflow/core` (Calculation Library)
- The Zakat Methodology Configuration Standard (ZMCS v1.1.0) JSON engine.
- Contains all computation logic (`calculateZakat`, `calculateNisab`), 60+ parameters, and the 9 Scholarly Methodology Presets.
- Evaluated independently of the UI framework.

### `apps/web` (Frontend Wizard)
- Houses the guided Zakat steps, financial reporting/Sankey charts, document upload parsing interfaces, and Bank Sync configurations.
- Interacts with Supabase Auth and Edge functions.
- Protected client-side by the `Privacy Vault`.

### `apps/mcp-server` (AI Integrations)
- A standalone Model Context Protocol server exposing the `@zakatflow/core` engine to external AI clients (ChatGPT, Claude).
- Implements two transport protocols:
  1. **Streamable HTTP (`POST /mcp`)**: Stateless HTTP transport for remote clients (replaces the deprecated SSE transport).
  2. **Stdio**: Local machine streaming over stdin/stdout.
