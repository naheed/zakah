# Contributing a New Zakat Methodology

## Overview

The **Zakat Methodology Configuration Standard (ZMCS)** allows ZakatFlow to support diverse fiqh opinions through a data-driven configuration system. Rather than hardcoding scholarly rulings, each methodology is defined as a JSON-compatible TypeScript configuration validated against a Zod schema.

This guide details the steps to add a new methodology — whether a specific Madhab view, a scholar's opinion, or an institutional standard.

> Full schema reference: [ZMCS_SPECIFICATION.md](ZMCS_SPECIFICATION.md)

---

## The "Gold Standard" Contribution Process

### 1. Define the Configuration

Create a JSON file in `packages/core/src/config/methods/`, such as `my_method.json`. The name of the file is the identifier of the method: lowercase letters, digits and `_`.

- **Base Config**: Start from a copy of an existing method, such as `hanafi.json` or `amja.json`
- **Metadata**: Define the `meta` section with a unique ID, descriptive name, author, ZMCS version, tier, and source attribution (`reference`)
- **Kind**: Set `meta.follows` to `scholar`, `organization` or `school`. The lists of methods are grouped by it. Use `school` only for the general position of a classical school, not for one scholar who belongs to it
- **Rules**: Configure `thresholds`, `assets`, and `liabilities` sections according to scholarly references
- **Documentation**: Every section must include `description` and `scholarly_basis` strings citing authoritative sources
- **Reasons**: Add `guidance` with the reason for each rule in plain words, and its sources. The calculator shows it under "Why?". Don't write text for a methodology in the website's code
- **Notes**: Put further sources, limits and open questions for maintainers in `meta.notes`. JSON has no comments, and no product shows the notes

This is the start of a file. A complete one has every field that the [specification](ZMCS_SPECIFICATION.md) requires.

```json
{
  "meta": {
    "id": "my-method",
    "name": "My Method",
    "version": "1.0.0",
    "zmcs_version": "1.4.0",
    "author": "Scholar or institution",
    "description": "The main positions, in a sentence or two.",
    "follows": "scholar",
    "ui_label": "My Method",
    "ui_summary": "What sets this method apart, in one line.",
    "tier": "community",
    "reference": {
      "authority": "Scholar or institution",
      "url": "https://example.com/fatwa"
    },
    "notes": [
      "assets.crypto: the scholar has not ruled on liquidity pools."
    ]
  }
}
```

### 2. Put It on a Release List

`packages/core/src/config/releases.json` says which methods each product offers, and in which order. Add the identifier of your method to `website`:

```json
{
  "default": "bradford",
  "website": ["bradford", "hanafi", "my_method"],
  "chat_apps": ["bradford", "hanafi"]
}
```

A method that is on no list is tested but not offered, so a draft can be merged before it is reviewed. Add a method to `chat_apps` only when the app stores have the new tool descriptions.

Then build the core package, and commit `methods.generated.ts`, which the build writes:

```bash
npm run build --workspace=packages/core
```

### 3. Verify Compliance

We use a **Compliance Test Suite** to ensure all methodologies meet the system's standards. Run the tests:

```bash
npm --workspace=apps/web run test -- src/lib/__tests__/zmcs_compliance.test.ts
```

This validates:
- **Schema Validation**: Config passes the Zod schema (`methodFiles.test.ts` in the core package also finds misspelled fields)
- **Metadata Completeness**: Required fields are populated, ZMCS `1.x` version is declared
- **Calculation Sanity**: Zakat > $0 for the canonical "Super Ahmed" test profile
- **Documentation Completeness**: `description` and `scholarly_basis` fields are present in key sections
- **No Engine Crashes**: The calculator runs without errors

### 4. Add the Expected Amounts

`packages/core/src/__tests__/methodologyRulebook.ts` is an answer key, written by hand from the scholar's rulings and not from the config. Add the default nisab, the nisab weights and the shares that your method counts. The tests fail until it covers the new method, and then check every amount on the form against it. A method with the tier `official` also needs the Zakat of the example family in `apps/web/src/lib/__tests__/caseStudyData.test.ts`.

### 5. Update Documentation

- Add your methodology to the cross-methodology comparison tables in [ZMCS_SPECIFICATION.md](ZMCS_SPECIFICATION.md)
- Add a row to the tables in the [README](../../../README.md) and the [writing guide](../../../.agents/skills/zakatflow-technical-writing/references/fiqh-terminology.md), and update the methodology count in the README. A test compares both tables with the presets
- Give each section of the config a `guidance` with the reason and the sources. If no source settles all or part of a rule, say so in `our_reading`. The website's Methodology page shows it to readers, so you don't edit that page
- If introducing a novel ruling or concept, add scholarly context to [ZAKAT_JURISPRUDENCE.md](ZAKAT_JURISPRUDENCE.md)

---

## Scholar Audit Process

ZakatFlow presets are authored based on published scholarly sources, but they carry greater authority when reviewed and certified by the relevant scholar or institution. We are actively seeking contributors to facilitate this process.

### How to Submit a Preset for Audit

1. **Open a GitHub issue** titled "ZMCS Audit Request: [Methodology Name]"
2. **Include in the issue:**
   - The preset file path (e.g., `packages/core/src/config/methods/hanafi.json`)
   - The scholar or institution you are submitting for review
   - Relevant fatwa URLs, publication references, or contact information
3. **Tag the issue** with the `zmcs-audit` label
4. The maintainer will coordinate outreach to the scholar or institution

### Upon Verification

When a scholar or institution endorses or publishes a primary ruling for a preset, the `meta.reference` and `meta.tier` fields are populated:

```typescript
tier: 'official',
reference: {
  authority: 'Scholar Name or Institution',
  date: '2026-MM-DD',
  url: 'https://link-to-endorsement-or-fatwa',
}
```

The preset's status in the verification table below is updated to "Verified."

---

## Preset Verification Status

| Preset Key | Scholar / Institution | Verification Status | Reference Authority |
|:---|:---|:---|:---|
| `bradford` | Sheikh Joe Bradford | Awaiting scholarly audit (aligned with *Simple Zakat Guide*, 3rd Ed.) | Sheikh Joe Bradford |
| `amja` | Assembly of Muslim Jurists of America | Awaiting audit | AMJA |
| `tahir_anwar` | Imam Tahir Anwar (Hanafi) | Awaiting audit | Imam Tahir Anwar |
| `qaradawi` | Dr. Yusuf Al-Qaradawi | Awaiting audit | Dr. Yusuf Al-Qaradawi |
| `hanafi` | Hanafi | Awaiting audit | Hanafi fiqh, with ZakatFlow's readings |
| `shafii` | Shafi'i | Awaiting audit | Shafi'i fiqh, with ZakatFlow's readings |
| `maliki` | Maliki | Awaiting audit | Maliki fiqh, with ZakatFlow's readings |
| `hanbali` | Hanbali | Awaiting audit | Hanbali fiqh, with ZakatFlow's readings |
| `uk_nzf` | National Zakat Foundation (UK) | Awaiting audit. NZF has not reviewed or endorsed it | NZF's published guidance, with ZakatFlow's readings |

If you are a scholar, student of knowledge, or representative of an Islamic body and would like to audit a preset, please contact [naheed@vora.dev](mailto:naheed@vora.dev) or open an issue on [GitHub](https://github.com/naheed/zakah/issues).

---

## Existing Presets for Reference

| Preset Key | File | Scholar/School |
| :--- | :--- | :--- |
| `bradford` | `packages/core/src/config/methods/bradford.json` | Sheikh Joe Bradford |
| `amja` | `packages/core/src/config/methods/amja.json` | Assembly of Muslim Jurists of America |
| `tahir_anwar` | `packages/core/src/config/methods/tahir_anwar.json` | Imam Tahir Anwar (Hanafi) |
| `qaradawi` | `packages/core/src/config/methods/qaradawi.json` | Dr. Yusuf Al-Qaradawi (Fiqh al-Zakah) |
| `hanafi` | `packages/core/src/config/methods/hanafi.json` | Hanafi |
| `shafii` | `packages/core/src/config/methods/shafii.json` | Shafi'i |
| `maliki` | `packages/core/src/config/methods/maliki.json` | Maliki |
| `hanbali` | `packages/core/src/config/methods/hanbali.json` | Hanbali |
| `uk_nzf` | `packages/core/src/config/methods/uk_nzf.json` | UK, based on NZF's published guidance (website only) |

Study these presets to understand how different scholarly positions map to ZMCS fields.
