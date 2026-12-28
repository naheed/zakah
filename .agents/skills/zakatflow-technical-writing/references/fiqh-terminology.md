# Fiqh Terminology & Methodology Truth Reference

Bundled reference for the `zakatflow-technical-writing` skill. Consult this file before authoring or auditing any Zakat ruling, glossary entry, comparison table, or AI agent prompt.

---

## 1. Canonical Arabic Terms & Transliteration

Introduce the plain-English concept first, then cite the term below. Use consistent diacritics in educational/methodology prose; plain ASCII spellings (`Nisab`, `Hawl`) are acceptable in short UI labels and CLI/API docs.

| Term | Plain-English Concept | Usage Notes |
| :--- | :--- | :--- |
| **Niṣāb** (`Nisab`) | Minimum wealth threshold that triggers Zakat (85g gold or 595g silver; the Hanafi, Tahir Anwar and UK NZF presets use 87.48g or 612.36g). | Capitalize in prose. Never use "tax bracket." |
| **Ḥawl** (`Hawl`) | One complete lunar year (354 days) of holding wealth above Nisab. | Capitalize in prose. Specify lunar (2.5%) vs. solar when discussing rates. The solar rate is 2.577%, except AMJA (2.575%) and Bradford (2.578%). |
| **Milk Tām** | Complete ownership: both legal title (*raqabah*) and practical control (*yad*). | Central principle for retirement accounts, unvested RSUs, and trusts. |
| **Qudrah ʿalā al-Taṣarruf** | Practical ability to access and dispose of wealth freely. | Cited alongside *Milk Tām* for early-withdrawal penalties. |
| **Māl Ḍimār** | Wealth that is legally owned but practically inaccessible or uncertain to recover. | Applies to bad debts, frozen assets, and (under Bradford) traditional retirement accounts under age 59½. |
| **Namāʾ** | Potential for growth or productivity. | Explains why cash, metals, and inventory are zakatable while personal furniture is exempt. |
| **ʿUrūḍ al-Tijārah** | Commercial merchandise / trade goods held with intent to resell for profit. | Assessed at 100% of current market/resale value. |
| **Qunya** | Assets held for personal use (primary home, personal car, clothing). | Exempt from Zakat by scholarly consensus. |
| **Niyyah** | Owner's intent when acquiring or holding an asset. | Determines whether real estate, NFTs, or stocks are personal use, passive investment, or trade goods. |
| **Mudīr** | Active trader who buys and sells continuously (high inventory turnover). | Annual valuation at 100% market value. |
| **Muḥtakir** | Long-term holder / speculator waiting for appreciation or dividends. | Basis for the passive investment proxy (25% or 30%) and the Maliki/Bradford inactive land rules. |
| **Aḥwaṭ** | Precautionary principle — choosing the safer position to ensure the obligation is discharged. | Rationale for Bradford's jewelry inclusion and silver Nisab recommendation. |
| **Anfaʿ li'l-fuqarāʾ** | Most beneficial for the poor. | Principle supporting the lower silver Nisab threshold. |
| **Dayn Qawiyy / Dayn Ḍaʿīf** | Good (collectible) debt vs. bad (doubtful/uncollectible) debt owed *to* you. | Good debt is zakatable annually; bad debt is exempt until recovered (paid once upon recovery in majority/Bradford views). |
| **Dayn al-Mustaghriq** | Overwhelming debt that would erase Zakat liability across all assets. | Context for contemporary limits on deducting 30-year mortgage principal. |
| **Tamlīk** | Transfer of ownership of an asset to an eligible recipient. | Majority reason forgiving a debt does not count as Zakat. |
| **ʿUshr** | 10% agricultural produce rate (5% if irrigated). | Basis for Dr. Al-Qaradawi's 10% rate on net rental income. |
| **Aṣnāf** | The eight Quranic categories of eligible Zakat recipients (Quran 9:60). | Reference only in distribution guidance. |
| **Ikhtilāf** | Valid scholarly difference of opinion among qualified jurists. | Always treat with respect (*adab*); never declare one school "wrong." |

---

## 2. Must-Use vs. Avoid Terminology

| Intent | Must Use | Avoid |
| :--- | :--- | :--- |
| Algorithmic ruleset | **Methodology** | Rules, School (in UI selectors), Formula |
| Wealth eligible for Zakat | **Zakatable** | Taxable, Assessable dues |
| Excluded wealth | **Exempt** | Tax-free, Deductible (reserve *deductible* for liabilities) |
| Authoritative citation | **Scholarly basis** | Religious rule, Fatwa (in casual UI) |
| Removing impermissible income | **Purification** | Tax write-off, Penalty |
| Fulfilling Zakat | **Fulfill your obligation** | Pay your bill, Pay your tax |
| Default preset name | **Sheikh Joe Bradford** (`bradford`) | Balanced (legacy internal key only; never use in new prose) |

---

## 3. Canonical Methodology Truth Matrix (ZMCS v1.4.0)

Always cross-check against `packages/core/src/config/methods/*.json` if a preset changes. A test compares the first five columns with the presets.

| Preset ID | Name | Default Nisab | Personal Jewelry | Passive Stocks | Equity REITs | Retirement (Traditional) | 529 Plan | Rental Income | Land Banking | DeFi LP Principal | Debt Deduction | Hawl Continuity |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `bradford` | Sheikh Joe Bradford | Silver (595g) | **Zakatable** | 30% proxy | 30% | Exempt <59½; 1st-year net-of-tax; 30% thereafter | On withdrawal | 2.5% net | Once, when sold | **Exempt** (yield and sale zakatable) | This month's payments and living costs | Continuous |
| `amja` | AMJA | **Gold (85g)** | Exempt | Dividends only (`0%` principal) † | Dividends only † | Net accessible | Net accessible | 2.5% net | 100% yearly, also if undecided | Redeemable (100%) † | This month's payments and living costs | Continuous |
| `tahir_anwar` | Imam Tahir Anwar | Silver (612.36g) † | **Zakatable** | 100% market † | 100% † | **Full vested balance** † | Full balance † | 2.5% net | 100% yearly † | Redeemable (100%) † | This month's payments † and living costs | Start & end |
| `qaradawi` | Dr. Yusuf Al-Qaradawi | **Gold (85g)** | Exempt (paying recommended) | 30% proxy † | 30% † | Net accessible † | Net accessible † | **10% net** (`income_rate: 0.10`) | 100% yearly | Redeemable (100%) † | 12 months of loan payments † | Continuous |
| `hanafi` | Hanafi | Silver (612.36g); gold (87.48g) if gold is all the wealth | **Zakatable** | 25% proxy † | 0% (dividends count) † | **Full vested balance** | Full balance † | 2.5% net | 100% yearly | Redeemable (100%) † | 12 months of loan payments | **Start & end only** |
| `shafii` | Shafi'i | **Gold (85g)** | Exempt | 100% market | 100% | **Full vested balance** | Net accessible † | 2.5% net | 100% yearly | Redeemable (100%) † | **No deduction** | **Continuous** |
| `maliki` | Maliki | **Gold (85g)** | Exempt | Once, when sold | Once, when sold | Net accessible † | Net accessible † | 2.5% net | Once, when sold | Redeemable (100%) † | Surplus property first, then 12 months of loan payments † | **Continuous** |
| `hanbali` | Hanbali | Silver (595g) | Exempt | 30% proxy † | 0% (dividends count) † | Net accessible † | Net accessible † | 2.5% net | 100% yearly | Redeemable (100%) † | 12 months of loan payments † | **Continuous** |
| `uk_nzf` | UK, based on NZF's published guidance | Silver (612.36g); gold (87.48g) if gold is all the wealth | **Zakatable** | 25% proxy | 15% † | 15% to 100% by fund type | No ruling found; left out | 2.5% net | 100% yearly | Redeemable (100%) † | 12 months of loan payments without interest, only in hardship | No rule stated |
| `nzf_australia` | Australia, based on NZF Australia's published guidance | Silver (595g) | **Zakatable** | Dividends only (`0%` principal) | Dividends only † | Nothing while it is locked, then the full balance † | No ruling found; left out | 2.5% net | 100% yearly | Redeemable (100%) † | This month's payments, not HECS or living costs to come † | No rule stated |

† All or part of the rule is ZakatFlow's reading. Look for `our_reading` in the preset, and say so wherever you state the rule.

These questions are open. Don't present the current answer as settled:

- How much of a long loan the Maliki school deducts ([#364](https://github.com/naheed/zakah/issues/364)).
- Which of its answers on long-term shares AMJA stands by ([#365](https://github.com/naheed/zakah/issues/365)).
- Imam Tahir Anwar's rule for payments on a long loan, and for gold on its own ([#366](https://github.com/naheed/zakah/issues/366)).

---

## 4. Citation Standards

- **AAOIFI Equity Zakat**: Cite **AAOIFI Shari'ah Standard No. 35 (*Zakah*)** (never Standard No. 9).
- **AAOIFI Corporate/Business Accounting**: Cite **AAOIFI Financial Accounting Standard (FAS) 39** (supersedes FAS 9, 2021).
- **Sheikh Joe Bradford**: Cite *Simple Zakat Guide* (3rd Ed., March 2022; `https://simplezakatguide.com/`) with page numbers where applicable (e.g., p. 64 for inactive land, pp. 75–76 for DeFi LP tokens, pp. 96–99 for debt deduction, pp. 63 & 79–82 for bad debt recovery).
- **AMJA Retirement**: Cite **AMJA fatwas 82475 and 82216**.
- **Dr. Yusuf Al-Qaradawi**: Cite *Fiqh al-Zakah* (1973, 2 vols.).
