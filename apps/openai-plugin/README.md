# ZakatFlow OpenAI Plugin Package

Portable Agent Plugins package for submitting ZakatFlow (`https://mcp.zakatflow.org/mcp`) to the ChatGPT & Codex universal plugin directory.

## Structure

```text
apps/openai-plugin/
├── README.md
├── REVIEW_MATERIALS.md
├── scripts/
│   └── build-zip.mjs          # Zero-dependency validator + ZIP builder
└── package/                   # ZIP root contents
    ├── plugin.json            # Portable Agent Plugins manifest + com.openai interface
    ├── mcp.json               # Streamable HTTP MCP endpoint (auth.type: "none")
    ├── assets/
    │   ├── logo.png           # 1024x1024 square PNG
    │   └── composer-icon.png  # 512x512 square PNG
    └── skills/
        └── zakat-calculator/
            └── SKILL.md       # Companion skill instructions
```

## Validate & Build the Submission ZIP

From the repository root:

```bash
# Validate only (used in tests/CI)
node apps/openai-plugin/scripts/build-zip.mjs --validate-only

# Validate and build apps/openai-plugin/dist/zakatflow-openai-plugin.zip
node apps/openai-plugin/scripts/build-zip.mjs
```

`dist/` is gitignored — do not commit the generated ZIP.

## Submission Portal Steps (Manual)

1. Complete individual or business identity verification in the OpenAI Platform Dashboard (use a project with **global data residency**).
2. Open **Plugins → Upload new or existing plugin** and upload `apps/openai-plugin/dist/zakatflow-openai-plugin.zip`.
3. Under **MCPs → zakatflow → Connect**, copy the generated domain-verification token.
4. Set `OPENAI_APPS_CHALLENGE_TOKEN` on the Cloud Run service `zakah-git` (`europe-west1`) and click **Verify Domain** in the portal (`GET https://mcp.zakatflow.org/.well-known/openai-apps-challenge`).
5. Click **Scan Tools** and verify all 11 tools, annotations, `outputSchema`, widget UI resource, and tightened CSP import cleanly.
6. Copy the test cases, annotation justifications, release notes, and video walkthrough URL from [REVIEW_MATERIALS.md](./REVIEW_MATERIALS.md) into **Review details**.
7. Complete policy attestations and select **Submit for review**.
