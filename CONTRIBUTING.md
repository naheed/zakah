# Contributing to ZakatFlow

Thank you for considering a contribution to ZakatFlow. Every improvement — whether a UI fix, a new MCP tool, or a scholarly methodology preset — helps Muslims calculate their Zakat with greater precision and confidence.

*Last updated: December 24, 2026 (v0.33.0)*

---

## Table of Contents

- [Three Ways to Contribute](#three-ways-to-contribute)
- [Getting Started](#getting-started)
- [Rules & Standards Index](#rules--standards-index)
- [Contributing a Methodology Preset (ZMCS)](#contributing-a-methodology-preset-zmcs)
- [Pull Request Process & Local Testing Principle](#pull-request-process--local-testing-principle)
- [Community](#community)

---

## Three Ways to Contribute

ZakatFlow is organized as a monorepo with three primary contribution tracks (`apps/web`, `apps/mcp-server`, and `packages/core`, alongside `apps/chatgpt-widget` and `apps/openai-plugin` for AI integrations).

### Track 1: Web Application (`apps/web`)
Build features that users interact with directly on [zakatflow.org](https://zakatflow.org).

**Key references:**
- [Web App Sub-PRD](docs/PRDs/web-app.md) — Product requirements and user journeys
- [React & Styling Rules](apps/web/docs/rules/react-style.md) 
- [Voice & Tone Standards](apps/web/docs/rules/content-voice.md)

### Track 2: AI Agents (`apps/mcp-server`)
Build tools that connect ZakatFlow to AI assistants via the Model Context Protocol.

**Key references:**
- [AI Assistants (MCP) Sub-PRD](docs/PRDs/mcp-ai-assistants.md)
- [MCP Server Architecture](docs/architecture/MCP_SERVER.md)
- [Backend & Security Rules](apps/web/docs/rules/backend-architecture.md)

### Track 3: ZMCS Methodology Presets (`packages/core`)
Author, audit, or verify scholarly methodology configurations. 

**Key references:**
- [ZMCS Standard Sub-PRD](docs/PRDs/zmcs-standard.md)
- [ZMCS Specification](apps/web/docs/ZMCS_SPECIFICATION.md)
- [Contributing a Methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md)
- [Zakat Jurisprudence](apps/web/docs/ZAKAT_JURISPRUDENCE.md)

If you are a scholar and would like to audit a preset, please open an issue or contact [naheed@vora.dev](mailto:naheed@vora.dev).

---

## Getting Started

You need Node.js 22.12 or later.

1. **Fork and clone the repository:**
   ```bash
   git clone https://github.com/naheed/zakah.git
   cd zakah
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp apps/web/.env.example .env
   # Edit with Supabase credentials
   ```

3. **Apply database migrations:**
   ```bash
   cd apps/web
   supabase link --project-ref YOUR_PROJECT_ID
   supabase db push
   cd ../..
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```

---

## Rules & Standards Index

To prevent documentation bloat and ensure precise AI Agent orchestration, all technical rules are modularized. **You must review the relevant rules before submitting a PR:**

- **Build Constraints:** [Monorepo Contract](apps/web/docs/rules/monorepo.md) (Read before adding `package.json` dependencies)
- **UI & Accessibility:** [React Style Guide](apps/web/docs/rules/react-style.md)
- **Copy & Terminology:** [Content Voice](apps/web/docs/rules/content-voice.md)
- **Databases & Encryption:** [Backend Architecture](apps/web/docs/rules/backend-architecture.md)
- **AI Agent Topologies:** [AGENTS.md](AGENTS.md) / [Orchestrator Workflow](.agent/workflows/orchestrate.md)

---

## Contributing a Methodology Preset (ZMCS)

1. **Copy an existing method** from `packages/core/src/config/methods/`. It is a JSON file.
2. **Customize all fields** citing authoritative sources (e.g. fatwas, institutions).
3. **Add it to the release list** in `packages/core/src/config/releases.json` and rebuild `@zakatflow/core` (`npm --workspace=packages/core run build`).
4. **Run the compliance test suite:** `npm --workspace=apps/web run test -- src/lib/__tests__/zmcs_compliance.test.ts`
5. **Submit a pull request** with the tag `fiqh: add [methodology-name] preset`.

---

## Pull Request Process & Local Testing Principle

Before opening a pull request, you **MUST** mathematically guarantee that the Lovable cloud build will succeed by running verification in your local environment. 

1. **Create a feature branch** from `main` (`git checkout -b feature/your-feature-name`).
2. Make changes following the relevant indices linked above.
3. **Execute the Local Testing Verifications:**
   ```bash
   # 1. Verify the unit tests of every package (build the calculator first: the ChatGPT connector uses the built copy)
   npm run build --workspace=packages/core
   npm run test
   
   # 2. Verify the browser and accessibility tests
   (cd apps/web && npx playwright test --project=chromium)
   
   # 3. Verify Lovable Cloud Build (MUST be run from the repository root)
   npm run build
   ```
   *Never push your branch if the root `npm run build` fails.*
   The `Tests` workflow repeats these checks on every pull request.
4. **Describe the change** in a new file in [`changelog/`](changelog/README.md). Don't edit `CHANGELOG.md`.
5. Push and open a pull request on GitHub using Conventional Commits (`feat:`, `fix:`, `docs:`, `fiqh:`).
6. Ensure a Senior Tech Lead stringently reviews the AES-256-GCM architecture implications and test coverage.

---

## Community

- **Issues:** [github.com/naheed/zakah/issues](https://github.com/naheed/zakah/issues)
- **Email:** [naheed@vora.dev](mailto:naheed@vora.dev)
- **Live App:** [zakatflow.org](https://zakatflow.org)

**JazakAllah khair for contributing.** May Allah accept your efforts.
