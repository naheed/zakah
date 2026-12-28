# Architecture: Zakat Methodology Configuration Schema (ZMCS)

## Conceptual Overview
ZMCS is the core calculation engine of ZakatFlow (`@zakatflow/core`). It operates on a **Configuration-Driven Strategy Pattern**. 

Instead of hardcoding fiqh (jurisprudence) rules as function logic, rules are extracted into standard JSON-like TypeScript configurations. This specific architectural choice was made to solve a primary domain problem: **Make it easy for Islamic scholars and domain experts to read, verify, and write config files without needing to know how to code.**

## The Three Layers

1. **User Input (`ZakatFormData`)**: A monolithic superset of all possible questions. It collects the raw financial data regardless of the active methodology.
2. **The Schema (`ZakatMethodologyConfig`)**: The human-readable preset. Contains semantic levers (e.g., `post_threshold_rate: 0.30`) and string documentation (`scholarly_basis`).
3. **The Execution Engine (`calculators/` & `zakatCalculations.ts`)**: The interpreter. It evaluates the raw data against the selected schema's levers.

## Why Configuration-Driven?

If we built a pure, decoupled Strategy Pattern or a JSONLogic AST, scholars would have to write executable code or complex JSON trees to define a methodology.

By keeping the config "dumb" and readable:
```typescript
retirement: {
    zakatability: 'conditional_age',
    post_threshold_rate: 0.30,
    description: 'Exempt until the owner can take it out without a penalty...'
}
```
A scholar can instantly verify that `post_threshold_rate` is `0.30`. The age itself is US law, so it is in the [country file](PLATFORM_PRINCIPLES.md#add-a-country).

### Engine Responsibility
**Rule of Thumb:** The engine must absorb all technical complexity. If a new methodology requires logic that doesn't fit existing levers (e.g., "Current month debt deduction" vs "Annualized 12-month debt deduction"), engineers must update the Engine to support a new semantic lever (`housing: 'current_due'`) rather than forcing scholars to write code.

### No rules in code
A ruling changes in a preset, never in a calculator:

1. **Change the method's file** in `packages/core/src/config/methods/` if a field already expresses the ruling.
2. **Add an optional field** to `schema.ts` if none does. Put its meaning when left out in `RULE_DEFAULTS` (`config/defaults.ts`), so earlier configs calculate the same amounts.
3. **Never** write a rate, an age or a check such as `madhab === 'bradford'` in a calculator, a page or a tool. Read the config.

`configDriven.test.ts` enforces this. It fails if a calculator names a methodology or holds a rate, and if a schema field changes no result without being listed there as documentation only.

## File Structure
- `packages/core/src/config/methods/` - One JSON file for each method, such as `bradford.json`. The file name is the identifier.
- `packages/core/src/config/releases.json` - Which methods each product offers, in order, and the default method.
- `packages/core/src/config/methods.generated.ts` - Written from those two by `scripts/register-methods.mjs` when the core package is built. Don't edit it.
- `packages/core/src/calculators/` - The execution engine that parses the config.
- `packages/core/src/zakatTypes.ts` - Central definitions.

## Schema Levers to Note (ZMCS v1.4.0)
- **Multi-Rate Support (`v1.0.1`)**: Certain assets (like rental income) can be configured to be taxed at distinct rates (e.g., 10%) instead of the global lunar 2.5%, handled by `calculateRateOverrides`.
- **Debt Deductibility**: The `liabilities` config supports granular toggles for annualizing (×12) vs taking only the current month's due (`current_due_only` for Bradford/AMJA), allowing strict compliance with different fatwas.
- **First-Access Retirement & DeFi LP Rules (`v1.1.0`)**: Optional backward-compatible fields `assets.retirement.first_access_method` (`"net_of_tax"`) and `assets.crypto.liquidity_pool_rate` (defaults to `trading_rate` when omitted) allow `1.0.x` presets to remain untouched while modeling Bradford's exact rulings.
- **Fund Types & Service Receivables (`v1.2.0`)**: `assets.retirement.zakatability: 'underlying_assets'` counts a pension by what its fund holds, using `fund_rates` and `unspecified_fund_rate`. Optional `assets.investments.fund_rates` and `assets.business.service_receivables_rate` fall back to the existing investment and receivables rules. Amounts a methodology has no rule for are returned in `unassessedAssets`, never silently dropped.
- **Gold on its own (`v1.4.0`)**: `thresholds.nisab.gold_only_standard` sets the nisab for someone whose only counted wealth is gold. The result says which metal was used in `nisabStandard`.
- **Rules moved out of the calculators (`v1.3.0`)**: The penalty-free age, the age from which Roth earnings are tax-free, the flat tax rate, and the rates for withdrawals, HSAs, dividends, recovered debts, unvested matches and trusts are optional fields. `RULE_DEFAULTS` holds their values when left out.
