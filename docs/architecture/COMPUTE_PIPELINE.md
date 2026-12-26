# Architecture: Compute-All Pipeline

Technical reference for ZakatFlow's single-pass multi-methodology execution pipeline in `@zakatflow/core`.

---

## 1. Conceptual Overview

ZakatFlow evaluates calculations through a **"Compute-All, Filter at Presentation"** pipeline (`calculateAllMethodologies`) located in [`packages/core/src/zakatCalculations.ts`](../../packages/core/src/zakatCalculations.ts).

Previously, callers computed only a single `ZakatCalculationResult` for the currently selected `Madhab`. If UI state was reset or a selector component drifted from the form state, the engine could display a mismatched methodology. Computing every official preset deterministically in a single pass decouples calculation truth from UI selection state.

---

## 2. The Compute-All Interface

```typescript
export interface AllMethodologyResults {
  /** Results keyed by methodology identifier (e.g., 'bradford', 'tahir_anwar') */
  results: Record<string, ZakatCalculationResult>;
  /** The methodology IDs that were computed, in registry order */
  methodologies: string[];
  /** Wall-clock compute time in milliseconds, useful for benchmarking */
  computeTimeMs: number;
}
```

### Execution Flow
1. **Single-Pass Evaluation:** Iterates over all 9 registered ZMCS presets (`ZAKAT_PRESETS`) and executes `calculateZakat()` against the same normalized `ZakatFormData` and daily metal prices (`O(M)` across `M = 9` presets, completing in `< 5ms`).
2. **Zero Code Duplication:** Both `apps/web` and `apps/mcp-server` import `@zakatflow/core` directly — no duplicated calculator modules exist in downstream apps.
3. **Presentation Filtering:** The UI plucks `results[activeMadhab]` for single-methodology views or reads multiple keys simultaneously for side-by-side comparisons (Methodology Explorer, Ahmed Family case study, and MCP `compare_madhabs`).

```typescript
const { results } = calculateAllMethodologies(formData, silverPrice, goldPrice);
const activeCalculations = results[formData.madhab];
```

The Methodology page works out the Ahmed Family case study with every methodology:

<img src="../images/web-methodology-comparison.png" alt="Zakat of the same family by each of the nine methods, from $3,225 for Sheikh Joe Bradford to $16,475 for Hanafi and $17,300 for Imam Tahir Anwar and Shafi'i" width="560">

---

## 3. Architectural Benefits

- **Instant Methodology Switching:** Toggling between Bradford, Hanafi, Shafi'i, AMJA, or Al-Qaradawi updates the UI with zero recalculation latency.
- **Side-by-Side Comparison Native:** Powers both the web Methodology Explorer and MCP `compare_madhabs` from the exact same deterministic matrix.
- **Rulebook Parity Verification:** Tested end-to-end by [`packages/core/src/__tests__/methodologyRulebook.test.ts`](../../packages/core/src/__tests__/methodologyRulebook.test.ts) and [`apps/web/src/lib/__tests__/zmcs_compliance.test.ts`](../../apps/web/src/lib/__tests__/zmcs_compliance.test.ts).
