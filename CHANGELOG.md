# Changelog

All notable changes to this project will be documented in this file.

## [0.33.0] - 2026-12-24

### Added
- **ZMCS v1.1.0 Specification**: Backward-compatible optional schema fields `assets.retirement.first_access_method` (`"net_of_tax"`) and `assets.crypto.liquidity_pool_rate` (defaults to `trading_rate` when omitted, preserving zero cascading impact on all `1.0.0` presets).
- **MCP Production Launch**: Live Streamable HTTP MCP server (`mcp.zakatflow.org`) with Claude & ChatGPT integration and OpenAI Portable Agent Plugin support.
- **Gemini Helium Document Extraction**: Upgraded statement and receipt extraction pipeline to Google Gemini Helium.

### Changed
- **Sheikh Joe Bradford Methodology Audit (*Simple Zakat Guide*, 3rd Ed.)**:
  - Liabilities aligned to `current_due_only` (1 month mortgage/living/student loan + immediately due debts)
  - Inactive real estate / `land_banking` exempt annually (`zakatable: false, rate: 0.0`; paid once upon sale)
  - DeFi liquidity pool principal exempt while held (`liquidity_pool_rate: 0.0`; yield received & sale proceeds zakatable)
  - Retirement over 59½: one-time net-of-tax assessment on first penalty-free access, 30% proxy in later years
  - Updated AAOIFI citations to Standard No. 35, clarified HSA cash vs. invested guidance and FSA/HRA exclusion, and linked `simplezakatguide.com`
- **Documentation Sync**: Updated website pages (`/methodology`, `/methodology/zmcs`, `/methodology/zmcs/contributing`, `/jurisprudence`, `/about`, `/changelog`), wizard copy, and GitHub markdown docs to match ZMCS `v1.1.0` and audited presets.

### Fixed
- **Nisab & Report Parity**: Daily metal price refresh, methodology-aware Nisab defaults, recovered bad-debt inclusion, full report deep-links, and engine-backed Ahmed Family case study calculations.

## [0.32.0] - 2026-02-17

### Added
- **Documentation Overhaul**: Comprehensive contributor guide with three contribution tracks (Web UI, MCP/AI Agents, ZMCS Methodology Presets)
- **Style Guide**: Code, content, and documentation standards for human and AI contributors
- **ZMCS Contributor Call**: Active solicitation for scholars and Islamic bodies to audit and verify methodology presets

### Changed
- **ZMCS Version Normalization**: All ZMCS references normalized from internal v2.0 to public v1.0.0 (multi-rate support as v1.0.1) for first public release
- **README**: Expanded as the primary Getting Started guide with three contribution tracks
- **CONTRIBUTING.md**: Complete rewrite with style guides, code standards, and contribution workflows
- **Technical Documentation**: Audit and update of all docs across web and MCP packages

## [0.31.0] - 2026-02-16

### Added
- **Model Context Protocol (MCP)**: Connect ZakatFlow to ChatGPT/Claude for context-aware answers about strict Zakat rulings and portfolio analysis.
- **Open Source**: Repository is now public under AGPL-3.0 license.
- **Deep Link Reports**: Generate base64-encoded report links via MCP tools to quickly share or save calculation states.

### Changed
- **Waitlist Removed**: Application is now fully open for public use.

## [0.30.0] - 2026-02-16

### Added
- **Real-Time Methodology Engine**: Runs actual Zakat logic in the browser for immediate feedback.
- **Interactive Comparison Tool**: Compare "Theory" vs "Practice" (e.g., Ahmed Case Study).
- **Case Studies**: Standardized profiles to demonstrate rule differences across Madhabs.

### Changed
- **Methodology Explorer**: Enhanced UI with dynamic calculation visualization.

## [0.29.0] - 2026-02-15

### Added
- **Financial Statement Hero**: Realistic report card design for landing page.
- **Phosphor Icons**: Complete migration for unified visual language.
- **Scroll UX**: Consistent navigation cues.

### Changed
- **Footer**: Simplified scholarly citations.
- **Privacy Badges**: Clearer session encryption status.

## [0.28.0] - 2026-02-15

### Added
- **AGPL-3.0 License**: Codebase is fully open source.
- **Two-Tier Encryption**: Managed vs Sovereign key management options.
- **Plaid Encryption**: Bank tokens encrypted with user-derived keys.

### Fixed
- **Upload Classification**: Improved AI mapping for statements.
- **Bank Sync**: Better category detection for Plaid accounts.
