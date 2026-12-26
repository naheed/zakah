# ZakatFlow AI Agents Manifest

ZakatFlow utilizes an OpenClaw-inspired "Swarm" model for AI-assisted development. We enforce strict "Orchestrator + Worker" topologies to prevent competence creep.

## Core Principles
1. **Just-In-Time (JIT) Context**: Agents must only read the atomic files necessary for their task (see [CONTEXT.md](CONTEXT.md)).
2. **Minimal Permissions**: Treat output as untrusted until validated by tests (Playwright/Vitest).
3. **No Competence Creep**: UX Writers do not write SQL; Backend Engineers do not tweak CSS tokens.
4. **Local Testing Principle**: *Before any push or tool assumption, agents MUST run `npm run build` from the repository root.* Lovable deploys from the root; if the root build fails, the deploy will fail.
5. **Test Models**: Tests and evaluations that call a model use the ones below, because most users are likely to have a fast, cheap model. Use a more expensive one only when a decision depends on it, and say why.
6. **Methodology Lives in Config**: To change a ruling, change the ZMCS preset, not the calculation code. If no field expresses the ruling, add an optional one to the schema. Calculators, pages and tools never hold a rate or an age, or check for a methodology's name. See [ZMCS architecture](docs/architecture/ZMCS.md#no-rules-in-code) and the [platform principles](docs/architecture/PLATFORM_PRINCIPLES.md) for new methods, countries and languages.
7. **One Changelog Note per Pull Request**: Never edit `CHANGELOG.md` in a pull request. Add a file to [`changelog/`](changelog/README.md) for a change that users, integrators or contributors would notice. Only a release combines the notes.
8. **ZMCS Version History**: Mark a new field with its version in its own row of the [ZMCS specification](apps/web/docs/ZMCS_SPECIFICATION.md). Edit the version history only for a new ZMCS version, or when existing configs calculate a different amount.

### Choosing a test model
Check the provider's own model, pricing and deprecation pages, not memory. Apply these in order:
1. **Current**: the newest release of its model line, with no retirement date announced. Never choose an outdated model because it is cheap.
2. **Fast and light**: the line that the provider recommends for fast, high-volume work, not its largest reasoning model.
3. **Able to do the test**: it supports tool calls, and it passes a small run before it becomes the default.
4. **Cheapest** of the models that are left, by input and output price together.

| Provider | Model | Chosen on 24 December 2026 because |
| --- | --- | --- |
| OpenAI | `gpt-6-luna` | Newest Luna, OpenAI's cheapest current line |
| Anthropic | `claude-haiku-5-5` | Newest Haiku, Anthropic's fast and cheapest line |
| Google | `gemini-helium` | The owner's choice, and the model the live site uses to read documents |

A test of a model that ZakatFlow itself runs in production uses that same model.

To change a model, edit `apps/web/supabase/functions/_shared/models.ts`, which the live site and the tests share. A test then names the files that still have the old one, including this table. The **Model retirement check** workflow runs every Monday and fails if a model is deprecated or has a retirement date within 90 days.

## Available Personas
Use standard prompt commands (e.g., `/product-manager`) to invoke these workflows. The source code for these personas lives in `.agent/workflows/`.

### Orchestrators (Context Holders)
- **`/product-manager`**: Scopes the "Job to be Done", defines Acceptance Criteria, and specifies Google Analytics tracking events. Controls the feature loop.
- **`/senior-tech-lead`**: Staff-level architect. Audits system design, end-to-end security (AES-256-GCM), database definitions, and API scalability.
- **`/product-marketing-manager`**: Directs GTM (Go-To-Market) strategy, compiles Changelog release notes, and ensures SEO/Analytics alignment.

### Specialist Workers (Execution)
- **`/backend-engineer`**: Supabase Edge Functions, Plaid ecosystem sync, and pure Postgres SQL logic.
- **`/ai-engineer`**: MCP server capabilities, LLM system robustness, and prompt injection guards (OpenAI Standard).
- **`/ui-eng-designer`**: Implements React components using `shadcn/ui` and strict Tailwind semantic tokens. Responsible for WCAG 2.1 AA execution.
- **`/ui-designer`**: Pure visual layout, typography scaling, and translating user needs into semantic CSS tokens.
- **`/ux-writer`**: Crafts the "Dignified Guide" copy for Web UI and tunes LLM agent prompts (`agent_protocol.ts`). 
- **`/developer-relations`**: Creates and maintains developer-facing artifacts, API docs, and architecture readmes. 

### Guardrails (Compliance)
- **`/qa-engineer`**: Final gatekeeper (SDET). Mathematically proves test contracts, enforces Vitest/Playwright coverage, and hunts edge cases before PR merge.
- **`/product-counsel`**: Ensures Secular (Privacy/GDPR) and Fiqh (Islamic Jurisprudence) compliance. Audits methodology shifts and triggers "ZMCS Audit Requests".

*For the complete Agile iteration loop, refer to the [Orchestrator Workflow](.agent/workflows/orchestrate.md).*

## Workspace Skills
- **`zakatflow-technical-writing`** ([`.agents/skills/zakatflow-technical-writing/SKILL.md`](.agents/skills/zakatflow-technical-writing/SKILL.md)): Mandatory standard for authoring or auditing READMEs, specifications, methodology guides, and AI-agent copy (Google/Stripe documentation bar + Islamic jurisprudence precision).

## Browser cryptography
- Use `@scure/bip39` with the English wordlist for vault recovery phrases; it preserves BIP-39 compatibility without Node Buffer polyfills.
