# ZakatFlow MCP Server — Product Guide

> Connect ZakatFlow's Zakat calculation engine to any AI assistant via the Model Context Protocol.

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)
[![MCP](https://img.shields.io/badge/MCP-1.0-blue.svg)](https://modelcontextprotocol.io)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org)

*Last updated: February 17, 2026 (v0.32.0)*

---

## Table of Contents

- [Overview](#overview)
- [Available Tools](#available-tools)
- [Transport Modes](#transport-modes)
- [Quick Start](#quick-start)
  - [Claude Desktop (Stdio)](#claude-desktop-stdio)
  - [ChatGPT and Claude (HTTP)](#chatgpt-and-claude-http)
  - [Docker Deployment](#docker-deployment)
- [Architecture](#architecture)
- [Configuration](#configuration)
- [Development](#development)
- [License](#license)

---

## Overview

The ZakatFlow MCP Server exposes the `@zakatflow/core` calculation engine as a set of tools that any [Model Context Protocol](https://modelcontextprotocol.io) client can call. This enables AI assistants like ChatGPT and Claude to perform real Zakat calculations, answer methodology-specific questions, and generate deep-link reports — all powered by the same engine that runs the [ZakatFlow web application](https://zakatflow.org).

**Key properties:**

- **Real calculations** — The server imports `@zakatflow/core` and runs the full ZMCS engine. Results are not mocked or approximated.
- **Methodology-aware** — Each of the eight scholarly presets has an agent protocol that guides AI behavior according to that methodology's rules.
- **Stateful sessions** — The interactive tools maintain an in-memory session store, allowing users to build up a portfolio across multiple conversation turns.
- **Two transports** — Streamable HTTP for remote clients and Stdio for local MCP clients.

---

## Available Tools

The server registers nine tools across five categories:

### Calculation

| Tool | Parameters | Description |
|------|-----------|-------------|
| `calculate_zakat` | `cash`, `gold_value`, `gold_grams`, `silver_value`, `silver_grams`, `short_term_investments`, `long_term_investments`, `retirement_total`, `over_59_half`, `loans`, `monthly_mortgage`, `madhab` | Run a full Zakat calculation. Returns total assets, liabilities, net zakatable wealth, Nisab threshold, and Zakat due. |
| `parse_blob_input` | `blob` | Extract asset values from unstructured text (e.g., "I have $50,000 in cash and $10,000 in gold"). Returns the asset map plus `extraction`, which accounts for each amount once: `mapped` to a `calculate_zakat` field, `ambiguous`, `unresolved` or `excluded`. |

### Interactive Session

| Tool | Parameters | Description |
|------|-----------|-------------|
| `start_session` | *(none)* | Create a new calculation session. Returns a session ID for use in subsequent calls. |
| `add_asset` | `sessionId`, `assetType`, `amount` | Add an asset to an active session. The session totals `cash`, `gold`, `silver`, `stocks`, `retirement` and `loans`. Any other `calculate_zakat` amount is accepted under its own field name, kept, and returned in `handoff` for `calculate_zakat` instead of being totalled. |

### Discovery

| Tool | Parameters | Description |
|------|-----------|-------------|
| `list_methodologies` | *(none)* | List all available ZMCS methodology presets with IDs, names, descriptions, and default Nisab standard. |
| `get_nisab_info` | `methodology_id` (optional) | Get the Nisab threshold for a specific methodology. Returns the standard (gold or silver), current value in USD, required grams, and market prices. |

### Agent Protocol

| Tool | Parameters | Description |
|------|-----------|-------------|
| `get_agent_protocol` | `methodology_id` | Retrieve the full agent protocol for a methodology. The protocol contains behavioral instructions that guide the AI to answer questions according to that scholar's rulings. |

### Market and Reporting

| Tool | Parameters | Description |
|------|-----------|-------------|
| `get_market_prices` | `currency` (default: USD) | Get current gold and silver prices (per gram and per ounce). Uses the latest daily prices from the web app's price table, and says so when it has to use built-in approximate prices. |
| `create_report_link` | `cash`, `gold_value`, `silver_value`, `stocks`, `retirement`, `loans`, `madhab` | Generate a deep link to `zakatflow.org` with the calculation pre-filled. The user can open the link to view, print, or export a full PDF report. |

---

## Transport Modes

### Streamable HTTP

The HTTP transport is designed for remote clients, including ChatGPT and Claude custom connectors.

- **Endpoint:** `POST /mcp` — Handles all MCP requests
- **Health check:** `GET /health` — Returns `{"status":"ok"}`
- **Status page:** `GET /` — Returns a simple HTML status page

The transport is stateless: each request gets a fresh `McpServer` instance, so clients don't hold a connection open. The older HTTP+SSE transport (`/sse` and `/messages`), which the MCP specification deprecates, is no longer served.

### Stdio

The Stdio transport communicates over standard input/output and is designed for local MCP clients like Claude Desktop.

- **Entry point:** `src/stdio.ts` (compiled to `dist/stdio.js`)
- **No HTTP server** — Communication happens entirely over stdin/stdout
- **Single instance** — One MCP server per process

---

## Quick Start

### Claude Desktop (Stdio)

Add the following to your Claude Desktop MCP configuration:

```json
{
  "mcpServers": {
    "zakatflow": {
      "command": "node",
      "args": ["apps/mcp-server/dist/stdio.js"],
      "env": {
        "NODE_ENV": "development"
      }
    }
  }
}
```

> **Prerequisite:** Build the project first with `cd apps/mcp-server && npm run build`. The compiled output is at `dist/stdio.js`.

### ChatGPT and Claude (HTTP)

1. Deploy the MCP server (see [Docker Deployment](#docker-deployment) below).
2. Add a custom connector in ChatGPT or Claude with the URL `https://your-server.example.com/mcp`.

### Docker Deployment

Build and run the Docker image from the repository root:

```bash
# Build the image (context must be the repo root for monorepo dependencies)
docker build -t zakatflow-mcp -f apps/mcp-server/Dockerfile .

# Run the container
docker run -d \
  -p 8080:8080 \
  -e NODE_ENV=production \
  -e CLIENT_URL=https://zakatflow.org \
  --name zakatflow-mcp \
  zakatflow-mcp
```

The MCP endpoint will be available at `http://localhost:8080/mcp`.

### Cloud Run

In [Cloud Shell](https://shell.cloud.google.com), or anywhere with Docker and a signed-in `gcloud`:

```bash
./apps/mcp-server/deploy.sh
```

The script builds the image, pushes it to Artifact Registry, and deploys it to the Cloud Run service. The project, region, and service name can be overridden from the environment.

The service is limited to one instance, which keeps the in-memory calculation sessions in one place. Without `MCP_GATEWAY_SECRET`, the server stores nothing in Supabase and data deletion is unavailable. Leave it unset on a public deployment until users are authenticated.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  MCP Client                          │
│         (ChatGPT, Claude, custom agent)              │
└──────────────────────┬──────────────────────────────┘
                       │  MCP Protocol (HTTP or Stdio)
                       ▼
┌─────────────────────────────────────────────────────┐
│              ZakatFlow MCP Server                    │
│  ┌───────────────────────────────────────────────┐  │
│  │              Tool Registry                     │  │
│  │  calculate_zakat  │  parse_blob_input          │  │
│  │  start_session    │  add_asset                 │  │
│  │  list_methods     │  get_nisab_info            │  │
│  │  get_agent_proto  │  get_market_prices         │  │
│  │  create_report    │                            │  │
│  └───────────┬───────────────────────────────────┘  │
│              │                                       │
│  ┌───────────▼───────────────────────────────────┐  │
│  │          Session Store (in-memory)             │  │
│  │   Map<sessionId, { formData, lastUpdated }>    │  │
│  └───────────────────────────────────────────────┘  │
└──────────────────────┬──────────────────────────────┘
                       │  imports
                       ▼
┌─────────────────────────────────────────────────────┐
│              @zakatflow/core                         │
│  calculateZakat() · calculateNisab()                 │
│  ZAKAT_PRESETS · AVAILABLE_PRESETS                    │
│  Agent Protocols (8 methodologies)                   │
│  ZakatFormData · defaultFormData                     │
│  GOLD_PRICE · SILVER_PRICE · GRAMS_PER_OUNCE        │
└─────────────────────────────────────────────────────┘
```

### Key Design Decisions

- **Per-request server instances.** Each HTTP request creates a new `McpServer` instance, so requests are isolated from each other.
- **In-memory session store.** Interactive sessions (`start_session`, `add_asset`) are stored in a `Map` and scoped to the server process lifetime. Sessions are not persisted across restarts or shared between processes, so run a single instance until they are.
- **Shared core library.** The server imports `@zakatflow/core` for all calculation and methodology logic. No Zakat logic is implemented in the MCP server itself.
- **Daily metal prices.** Nisab, gram conversion, and `get_market_prices` use the latest row in the Supabase `nisab_values` table, the same source as the web app, cached for an hour. Without `SUPABASE_URL` and `SUPABASE_ANON_KEY`, or if the table can't be reached, the server uses built-in approximate prices and says so in its answer.

---

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | Set to `production` for deployed environments |
| `PORT` | `8080` (Docker) / `3001` (local) | HTTP server port |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | *(none)* | Read access to the daily metal prices |
| `CLIENT_URL` | `https://zakatflow.org` (prod) / `http://localhost:8080` (dev) | Base URL for generated report deep links |

---

## Development

### Prerequisites

- Node.js 18+
- npm 9+

### Local Development

```bash
cd apps/mcp-server

# Install dependencies (from repo root)
cd ../.. && npm install && cd apps/mcp-server

# Start development server (HTTP transport, hot-reload)
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

### Project Structure

```
apps/mcp-server/
├── src/
│   ├── index.ts              # HTTP entry point
│   ├── app.ts                # Express app and Streamable HTTP transport
│   ├── stdio.ts              # Stdio transport entry point
│   ├── session/
│   │   ├── coverage.ts       # What a session totals, and what it hands to calculate_zakat
│   │   └── store.ts          # In-memory session store
│   └── tools/
│       ├── calculate_zakat.ts    # Full Zakat calculation
│       ├── parse_blob.ts         # Unstructured text parser
│       ├── interactive.ts        # Session management (start_session, add_asset)
│       ├── agent_protocol.ts     # Methodology agent protocols
│       ├── market.ts             # Gold/silver market prices
│       ├── discovery.ts          # list_methodologies, get_nisab_info
│       └── reporting.ts          # Deep link report generation
├── Dockerfile                # Multi-stage Docker build
├── tsconfig.json             # TypeScript configuration
└── package.json              # Dependencies and scripts
```

### Testing with MCP Inspector

You can use the [MCP Inspector](https://github.com/modelcontextprotocol/inspector) to test tools interactively:

```bash
# Start the server
npm run dev

# In another terminal, connect the inspector
npx @modelcontextprotocol/inspector --transport http --server-url http://localhost:3001/mcp
```

---

## Contributing

We welcome contributions to the MCP server. See [Track 2: AI Agents](../../CONTRIBUTING.md#track-2-ai-agents-appsmcp-server) in the Contributing Guide for:

- How to add a new MCP tool
- Agent protocol authoring guidelines
- Testing with MCP Inspector
- Code standards and pull request process

---

## License

This project is licensed under the **GNU Affero General Public License v3.0**. See [LICENSE](../../LICENSE) for details.

---

<p align="center">
  <strong>May Allah accept your Zakat and purify your wealth.</strong>
</p>
