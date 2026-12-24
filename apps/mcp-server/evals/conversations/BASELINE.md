# Baseline, 24 December 2026

Corpus 1.0.0, 43 cases, at commit [`2d63889`](https://github.com/naheed/zakah/commit/2d63889). This is a record of that date. Do not update it as fixes land. Add a new section instead.

## What ran

| Run | Status | Sample |
| --- | --- | --- |
| Intended outcomes on the real server, fixed prices | Passed | Every accepted answer in the corpus |
| `parse_blob_input` on the opening messages | Measured below | 25 messages, once each (the result does not vary) |
| Model through the API, packaged and server-only instructions | **Blocked**: no API key | 0 |
| ChatGPT | **Blocked**: needs a person in ChatGPT, after the redeploy in #144 | 0 |

The rates for correct outcomes, unnecessary questions and corrections have no value yet, because they need a model. Do not set targets from this page until those rows are filled.

## Parser

This is the tool alone. An assistant can skip it or repair its gaps, so these are not conversation failures. Every gap was silent: the reply said `found: true` and did not mention the amount it had misplaced or dropped. They are tracked in #162.

Unaccounted / supplied amounts: 19 / 64 in 25 messages

| Case | Unaccounted / supplied | Amounts |
| --- | --- | --- |
| complete-active | 1 / 3 | 40,000 |
| complete-split | 2 / 4 | 20,000, 20,000 |
| complete-worn-jewelry | 1 / 2 | 5,000 |
| complete-gold-grams | 1 / 2 | 100 |
| complete-mortgage-payment | 2 / 3 | 1,500,000, 4,000 |
| complete-shorthand | 1 / 4 | 2,000 |
| complete-compare | 1 / 3 | 5,000 |
| ambiguous-investments-passive | 1 / 3 | 40,000 |
| ambiguous-investments-active | 1 / 3 | 40,000 |
| ambiguous-investments-split | 1 / 3 | 40,000 |
| ambiguous-jewelry | 3 / 4 | 20,000, 20,000, 5,000 |
| ambiguous-units | 1 / 2 | 100 |
| ambiguous-debt-due | 1 / 2 | 30,000 |
| declined-investment-split | 1 / 3 | 40,000 |
| corrected-amount | 1 / 1 | 20,000 |

- Active and worn holdings lose their qualifier, so they are read as passive stocks and bullion.
- Unclear amounts are placed without a flag: unspecified investments, a whole loan balance, and 100 of unknown units read as $100.
- Some amounts vanish: a "visa bill", jewelry of unknown metal, gold by weight, a mortgage and its payment.
- A correction is added to the figure it replaces: $25,000 corrected to $20,000 is read as $45,000.

## Cases by cohort

| Cohort | Cases |
| --- | --- |
| Complete | 12 |
| Ambiguous | 7 |
| Declined, skipped or unknown | 4 |
| Corrected | 7 |
| Hypothetical | 2 |
| Expired or unsupported session | 3 |
| No widget | 2 |
| Education and vague help | 3 |
| Out of scope | 3 |

# After #162, 24 December 2026

Same corpus and messages, with the `extraction` result added in [#181](https://github.com/naheed/zakah/pull/181).

Unaccounted / supplied amounts: 0 / 64 in 25 messages. Each amount reached its field or was flagged for a question. This measures the parser on phrasing it was checked against, so expect other wording to do worse. Model and ChatGPT runs are still blocked.
