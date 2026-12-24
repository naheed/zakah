# ZakatFlow Shared Roadmap

Last reviewed: 2026-12-23. Source: [naheed/zakah](https://github.com/naheed/zakah/issues), read using Naheed's GitHub API connection. This is a reviewed snapshot, not automatic synchronization. GitHub issue state remains authoritative; proposed priorities below are not assigned deadlines.

## Current repair

- [x] Repair browser-native BIP-39 setup and compatible key recovery; commit setup only after phrase/key wrapping succeeds; show retry feedback. Root build and 36 focused tests passed. Browser verified device-only setup, history reload, assets, donations, and account sign-in redirect. History reads both vault and legacy session formats; no existing records were rewritten during verification. Signed-in Cloud setup and real historical records were not exercised.

## Catch-up checks

- [x] Review latest default-branch commits and all open issues: 3 issues and 3 pull requests after PR #101 merged during this review.
- [x] Confirm merged PR #103 is present locally: Streamable HTTP MCP deployment, shared metal prices, methodology-specific nisab, and opt-in calculation logging.
- [x] Confirm GitHub commit `2490e91` reached this project, including the TypeScript configuration correction and preview tooling dependencies.
- [x] Catch dependency merge `f426c58` (PR #101) and refresh installed dependencies; missing PDF package files were restored.
- [x] Verify root rebuild and full preview reload. Declared `jay-peg` and `restructure` in root/web manifests because existing Vite aliases require root-level package resolution. Root build passed; 15 focused nisab/MCP tests passed; landing page reload showed no uncaught page errors.

## Prioritized open work

| Priority | GitHub item | Current status | Next acceptance gate / dependency |
| --- | --- | --- | --- |
| P1 | [PR #104: Nisab fallback, refresh and daily cron](https://github.com/naheed/zakah/pull/104) | Merged as `78b4058`; function deployed from verified latest main `db3c4bb` on 2026-12-23 | Forced daily invocation returned HTTP 200, `success: true`, `processed: 1`; the 2026-12-23 USD gold/silver row and fetch timestamp were independently confirmed in Lovable Cloud. Root build passed. Automatic daily scheduling and scheduled-run history were not checked in this deployment request. |
| P1 | [Issue #24: ChatGPT app](https://github.com/naheed/zakah/issues/24) | Open; Cloud Run deployment reported in the owner's latest comment, not independently verified here | Verify retirement/REIT input mappings and report-link parity; connect the built widget rather than placeholder HTML; authenticate caller identity before enabling privileged gateway operations; cap session lifetime and size; verify end-to-end persistence and complete submission metadata. |
| P2 | [PR #101: Grouped dependency updates](https://github.com/naheed/zakah/pull/101) | Merged during this review; root build, 15 focused tests and preview reload passed | Separate MCP/widget build and full-suite regression coverage are not established by this catch-up check, especially for major UUID/Vitest changes. |
| P2 | [PR #102: Gemini model update](https://github.com/naheed/zakah/pull/102) | Open, unmerged | Verify the proposed model identifier is actually supported by the configured providers; run document extraction and agent evaluations before merge. PR claims about availability/pricing have not been independently verified. |
| P2 | [PR #100: LangSmith update](https://github.com/naheed/zakah/pull/100) | Open, unmerged | Verify evaluation tooling compatibility and installation before merge. |
| P3 | [Issue #10: Immutable frozen reports](https://github.com/naheed/zakah/issues/10) | Open; acceptance criteria not audited against current implementation | Audit saved-report behavior, then scope encrypted immutable snapshots, historical report listing and reproducible PDF downloads. Requires privacy review and any necessary Cloud migrations. |
| P3 | [Issue #8: UK/Canada support](https://github.com/naheed/zakah/issues/8) | Open; acceptance criteria not audited against current implementation | Audit currency handling and regional accounts; define GBP/CAD calculation/report parity, regional retirement mappings and methodology review. |

## Tracking rules

- Keep GitHub issue/PR numbers with each roadmap item; distinguish merged code, deployed services, reported progress and verified behavior.
- Review issue comments before marking old checkboxes complete; issue #24 still describes legacy SSE and direct service-role access, while newer work and its comment describe Streamable HTTP and a restricted gateway approach.
- Do not close issues, merge pull requests, deploy functions or enable privileged MCP writes merely because code exists.
- Update this snapshot when reviewing GitHub together; no continuous polling or background issue synchronization is configured.