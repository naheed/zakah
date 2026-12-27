# Architecture: Comparing Methods

How ZakatFlow calculates the same amounts with several methods.

`calculateZakat` in [`packages/core/src/zakatCalculations.ts`](../../packages/core/src/zakatCalculations.ts) calculates one method. To compare methods, call it once for each. A call takes well under a millisecond, so nothing is stored between calls, and the result always belongs to the method in the form.

| Where | What it compares |
| --- | --- |
| [`compareMethods.ts`](../../apps/web/src/lib/compareMethods.ts) | The person's own amounts, on the website |
| `compare_madhabs` in the [MCP server](MCP_SERVER.md) | 2 to 4 methods, in an AI assistant |
| Methodology page | The Ahmed family, with every method |

<img src="../images/web-methodology-comparison.png" alt="Zakat of the same family by each of the nine methods, from $3,225 for Sheikh Joe Bradford to $17,300 for Imam Tahir Anwar and Shafi'i" width="560">

## Change the nisab with the method

Each method has its own default nisab. `calculateZakat` uses the `nisabStandard` in the form, so changing only `madhab` keeps the nisab of the method before it. The website changes both with `applyFormUpdates`:

```typescript
calculateZakat(applyFormUpdates(data, { madhab: 'shafii' }), silverPrice, goldPrice);
```

In other programs, set `nisabStandard` to `ZAKAT_PRESETS[method].thresholds.nisab.default_standard`, unless the person chose one.

## Numbers that can't be right

If a number is negative, not a number, or a share above 100%, it counts as its default, and `invalidFields` in the result names it. Show this to the person, because the result leaves out what they meant.

## Tests

[`methodologyRulebook.test.ts`](../../packages/core/src/__tests__/methodologyRulebook.test.ts) checks every method against rules written out by hand, and [`zmcs_compliance.test.ts`](../../apps/web/src/lib/__tests__/zmcs_compliance.test.ts) checks the configs.
