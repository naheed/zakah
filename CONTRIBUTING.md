# Contributing to ZakatFlow

Thank you for helping. A clear bug report, a corrected source, a better sentence and a new feature all help Muslims to calculate their Zakat correctly.

---

## Table of Contents

- [Three Ways to Contribute](#three-ways-to-contribute)
- [Getting Started](#getting-started)
- [Rules & Standards Index](#rules--standards-index)
- [Contributing a Methodology Preset (ZMCS)](#contributing-a-methodology-preset-zmcs)
- [Pictures and the Sample Report](#pictures-and-the-sample-report)
- [Pull Request Process & Local Testing Principle](#pull-request-process--local-testing-principle)
- [Community](#community)

---

## Three Ways to Contribute

Most work is in one of three parts of the repository. The chat cards (`apps/chatgpt-widget`) and the ChatGPT plugin package (`apps/openai-plugin`) belong to Track 2.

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

2. **Set up the environment.** You need this only for signing in, reading statements and linking banks. The calculator works without it.
   ```bash
   cp apps/web/.env.example .env
   # Edit with Supabase credentials
   ```

3. **Create the database** in your own Supabase project, if you did step 2:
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

Read the rules for the part that you change:

- **Build Constraints:** [Monorepo Contract](apps/web/docs/rules/monorepo.md) (Read before adding `package.json` dependencies)
- **UI & Accessibility:** [React Style Guide](apps/web/docs/rules/react-style.md)
- **Copy & Terminology:** [Content Voice](apps/web/docs/rules/content-voice.md)
- **Databases & Encryption:** [Backend Architecture](apps/web/docs/rules/backend-architecture.md)
- **AI Agent Topologies:** [AGENTS.md](AGENTS.md) / [Orchestrator Workflow](.agent/workflows/orchestrate.md)

---

## Contributing a Methodology Preset (ZMCS)

A methodology is a JSON file, so you don't change the calculator. In short:

1. **Copy an existing method** in `packages/core/src/config/methods/`.
2. **Set every rule** from the scholar's or the organization's own sources, and cite them. Say in `meta.follows` whose rulings it follows, and in `our_reading` what no source settles.
3. **Add it to the release list**, `packages/core/src/config/releases.json`. Build the core package, and commit `methods.generated.ts`, which the build writes.
4. **Add the expected amounts** to `packages/core/src/__tests__/methodologyRulebook.ts`, from the rulings and not from your config.
5. **Run the tests** with `npm test`.
6. **Open a pull request** with a title such as `fiqh: add [name] methodology`.

[Contributing a methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md) explains each step.

---

## Pictures and the Sample Report

The pictures in [`docs/images`](docs/images) come from the running product, so don't edit them by hand. If you change a page or a card that they show, make them again:

1. **Website and sample PDF:** Run `npm run build`, and then `npm run preview -- --port 4173`. In another terminal, run `npm --workspace=apps/web run capture:docs`.
2. **Chat cards:** Run `node apps/mcp-server/scripts/capture-listing-screenshots.mjs docs/images <mcp-url> --docs`. If you use the live server, these estimates are added to its usage totals.
3. **Look at each picture**, and check that its description in the document is still true.

Use only the example amounts in the scripts, never real balances.

---

## Pull Request Process & Local Testing Principle

Lovable builds the website from the root of the repository. Run these checks on your computer before you open a pull request, so that the build does not fail there.

1. **Create a feature branch** from `main` (`git checkout -b feature/your-feature-name`).
2. Make changes following the relevant indices linked above.
3. **Run the checks:**
   ```bash
   # 1. Verify the unit tests of every package (build the calculator first: the ChatGPT connector uses the built copy)
   npm run build --workspace=packages/core
   npm run test
   
   # 2. Verify the browser and accessibility tests
   (cd apps/web && npx playwright test --project=chromium)
   
   # 3. Build the website, from the root of the repository
   npm run build
   ```
   Don't push if `npm run build` fails.
   The `Tests` workflow repeats these checks on every pull request.
4. **Describe the change** in a new file in [`changelog/`](changelog/README.md). Don't edit `CHANGELOG.md`.
5. Push and open a pull request on GitHub using Conventional Commits (`feat:`, `fix:`, `docs:`, `fiqh:`).
6. If you changed encryption, sign-in or bank connections, say so in the description. The maintainer reviews those parts closely.

---

## Community

- **Issues:** [github.com/naheed/zakah/issues](https://github.com/naheed/zakah/issues)
- **Email:** [naheed@vora.dev](mailto:naheed@vora.dev)
- **Live App:** [zakatflow.org](https://zakatflow.org)

**JazakAllah khair for contributing.** May Allah accept your efforts.
