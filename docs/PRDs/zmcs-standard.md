# Sub-PRD: Zakat Methodology Configuration Standard (ZMCS)

> **Parent PRD:** [ZakatFlow Canonical Master PRD](ZAKATFLOW_PRD.md)  
> **Product Strategy:** [ZakatFlow Product Strategy](../PRODUCT_STRATEGY.md)  
> **Status:** Shipped (`ZMCS v1.4.0`, full `1.0.x` backward compatibility)  
> **Specification & Architecture:** [ZMCS v1.4.0 Specification](../../apps/web/docs/ZMCS_SPECIFICATION.md) · [ZMCS Architecture](../architecture/ZMCS.md) · [Contributing a Methodology](../../apps/web/docs/CONTRIBUTING_METHODOLOGY.md)

---

## 1. Problem Statement

Traditional Zakat calculators hardcode scholarly rulings inside application code (`if (school === 'hanafi') ...`). That creates three fatal product problems:
1. **Scholars cannot audit the rules:** An Imam or Shariah board member should not need to read TypeScript conditionals to verify whether jewelry is included, how retirement accounts are treated, or which debt rule applies.
2. **Adding a new methodology requires rewriting engine logic:** Regional fatwa councils (for example, UK, Canada, South Africa, Malaysia) or individual scholars cannot publish their methodology without engineering forks.
3. **Rule changes silently break trust:** Without versioned, schema-validated rules and explicit scholarly citations, subtle updates cause unexplained changes in a giver's Zakat obligation.

**ZMCS solves this** by turning Islamic Zakat jurisprudence into a transparent, versioned, human-readable configuration standard (`v1.4.0`) that drives every ZakatFlow calculation across Web and AI assistants.

---

## 2. Who We Are Solving For

- **Scholars, Imams & Shariah Boards (P0):** Need to inspect every rule and citation for a methodology in plain structured form and submit corrections or formal audits without writing code.
- **Institutional & Community Contributors (P1):** Need a clear template, compliance suite, and review workflow to author and verify new methodologies.
- **Givers & Developers (P2):** Need confidence that every number on `zakatflow.org` and in ChatGPT/Claude/Gemini comes from an inspectable, publicly documented configuration.

---

## 3. Goals (Outcomes We Pursue)

1. **100% rule transparency:** Every calculation lever across all 8 official methodologies is publicly inspectable at [`zakatflow.org/methodology/zmcs`](https://zakatflow.org/methodology/zmcs) with its scholarly basis.
2. **Zero-cascading schema evolution:** Add support for newly audited scholarly nuances (such as Bradford's first-access retirement assessment and DeFi liquidity pool exemption in `v1.1.0`) without forcing edits to untouched `1.0.x` presets.
3. **Active Scholar Audit Program:** Enable qualified scholars to review, verify, and attribute official presets directly through the `zmcs-audit` workflow.

---

## 4. Product Principles Enforced

ZMCS directly embodies two **"Even Over" Product Principles** from [Product Strategy](../PRODUCT_STRATEGY.md#4-product-principles-even-over-tie-breakers):

| ZMCS Product Decision | Driving Principle | Trade-Off We Accepted |
| :--- | :--- | :--- |
| **Declarative, versioned JSON configurations instead of hardcoded engine `if/else` branches** | **P1:** Scholarly fidelity *even over* effortless simplicity | Slower upfront schema design and SemVer discipline when adding new fiqh nuances, in exchange for rules scholars can audit directly. |
| **Public Preset Explorer (`/methodology/zmcs`), embedded `scholarly_basis` citations, and downloadable template** | **P2:** Neutral transparency *even over* conversion & optimization framing | Exposes full juristic nuance and scholarly disagreement openly rather than hiding behind one simplified marketing answer. |

---

## 5. Product Requirements

- **R1 — Exhaustive Declarative Coverage:** Every juristic decision point encountered by the calculator — Nisab standard, lunar/solar rates, jewelry, active vs. passive equities, multi-mode retirement (including `first_access_method`), crypto/staking/DeFi LP tokens, real estate (including multi-rate rental income overrides and inactive land banking), business net current assets, trusts, receivables, and granular liability deductions — must be expressed in configuration data.
- **R2 — Dual-Purpose Rules & Citations:** Every major configuration section supports human-readable `description`, `scholarly_basis`, `reference` attribution, and UI `tooltip` fields so user explanations never drift from calculation math.
- **R3 — SemVer Backward Compatibility:** All `1.x` minor releases (`1.0.0`, `1.0.1`, `1.1.0`, `1.2.0`, `1.3.0`, `1.4.0`) must remain strictly backward-compatible — any new lever must be optional with safe defaults so existing official and third-party `1.0.x` configs validate and compute identically without modification.
- **R4 — Public Exploration & Authoring:** Users and scholars can browse every parameter, inspect live preset JSON, download a valid starter template, and follow the contributor guide at `/methodology/zmcs/contributing`.
- **R5 — Automated Compliance Verification:** Every official and contributed preset must pass schema validation, metadata completeness, canonical profile sanity checks, and cross-methodology rulebook tests before merge.

---

## 6. Non-Negotiable Constraints & Quality Bars

- **Zero hardcoded methodology branches in the engine:** Adding a methodology must never require `if (madhab === ...)` logic in calculators.
- **Primary-source verification:** Official presets must align with published primary texts and formal fatwas — never third-party calculator quirks.
- **Calculations, never fatwas:** Presets document published scholarly methodologies (`tier: official | community`) and always defer personal rulings to qualified scholars.

---

## 7. Explicit Non-Goals (What ZMCS Chose NOT to Do)

- **No executable code or scripting languages inside configs:** Scholars must never have to read or write code (or complex ASTs/formulas) to verify a methodology.
- **No inventing new fiqh rulings:** ZMCS encodes established scholarly methodologies with explicit citations; ZakatFlow does not author novel jurisprudence.
- **No breaking changes to existing `1.0.x` configs in minor versions:** Backward compatibility across `1.x` is mandatory.
