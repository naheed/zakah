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

1. Verify your individual or business identity in the OpenAI Platform organization settings. You must be an organization owner or have **Apps Management Write**.
2. Open [platform.openai.com/plugins](https://platform.openai.com/plugins), select **Upload new or existing plugin**, choose the verified developer identity, and upload `apps/openai-plugin/dist/zakatflow-openai-plugin.zip`. The listing, test cases, and release notes are imported from `package/plugin.json`.
3. Under **MCPs → zakatflow**, copy the domain-verification token and set it on Cloud Run. Later deploys keep it.

   ```bash
   gcloud run services update zakah-git --project zakatflow-app --region europe-west1 \
       --update-env-vars OPENAI_APPS_CHALLENGE_TOKEN=PASTE_TOKEN_HERE
   ```

   Check that `https://mcp.zakatflow.org/.well-known/openai-apps-challenge` returns the token, then select **Verify Domain**.
4. Run the tool scan and check that all 11 tools import with their annotations. Paste the justifications from [REVIEW_MATERIALS.md](./REVIEW_MATERIALS.md).
5. In **Review information**, add the demo recording URL (shot list in [REVIEW_MATERIALS.md](./REVIEW_MATERIALS.md)).
6. Complete the policy attestations and select **Submit for review**. After approval, select **Publish plugin**.
