# Guided session coverage

How each amount that `calculate_zakat` accepts is entered in a guided session (`start_session`, `add_asset`). The session converts amounts with the same `toFormData` function as the direct tools, so there is no second calculation. `guided_session.test.ts` compares every field with a direct calculation under every method, and fails if a field is missing from this page.

<img src="../images/guided-session.png" alt="Session card listing cash, gold, stocks, active trading and cryptocurrency, with $2,500 of gold jewelry listed apart as not in the subtotal yet, and a provisional subtotal of $1,050.00" width="480">

*Example amounts. The jewelry is listed apart because it may already be part of the gold balance.*

## Rules

- **Basic categories** are the six that a session starts with. Each one is confirmed, zero, skipped or unanswered.
- **Details** are everything else, entered under the `calculate_zakat` field name. They count in the subtotal, appear in `details`, and are edited one at a time.
- **Either, not both.** Two ways to enter one holding are rejected. The earlier amount is kept.
- **May already be inside.** The detail stays out of the subtotal, in `handoff`, until the user says whether it is part of the basic balance. `separateHolding: true` records that it is not. Setting the basic balance to what remains, with the same flag, records that it was.
- **Changing a classification** uses `reclassify`. It moves an amount from `fromType` to `assetType` in one revision. It only moves assets entered by value, because debts, monthly payments and weights are measured differently.
- **One currency.** `currency` is set by `start_session` or with the first amount, and every amount in the session is in it. Nothing is converted, so an edit in another currency is refused and the earlier amounts are kept. Without it the session is in dollars and says that this was assumed. A method or a field made for another country asks for the currency instead.
- **A correction** to an entered amount or the method returns `change`: the earlier subtotal, the difference and what changed. A first entry does not.
- **The final estimate** always comes from `calculate_zakat`, using `calculationInput` from `finish`.
- **A report** comes from `create_report_link` with the `sessionId`. It has every settled balance and shows the session's subtotal, and names what was skipped or not asked. While an amount may be a double count, no link is made.
- Nothing is kept after the session expires.

## What comes next

`nextHint` and the text result give one next step, in this order:

1. An amount that may be a double count.
2. Cash, if it is unanswered. `calculate_zakat` requires it.
3. One optional question about anything else, naming only categories that are unanswered. It is returned once per session, and never after the user has asked to finish. Returning it with every entry made assistants repeat it.
4. Edit or finish.

`finish` shows the balances for one confirmation. Calling it again at the same revision goes straight to `calculate_zakat`.

## Coverage

| Field | In a session | Related basic category |
| --- | --- | --- |
| `currency` | Set in `start_session`, or in `add_asset` with the first amount | |
| `cash` | Basic: `cash` | |
| `gold_value` | Basic: `gold` | |
| `gold_grams` | Detail, in grams | Either this or `gold` |
| `gold_karat` | Purity, sent with `gold_grams` in `add` or `set` | |
| `gold_jewelry` | Detail | May already be inside `gold` |
| `silver_value` | Basic: `silver` | |
| `silver_grams` | Detail, in grams | Either this or `silver` |
| `silver_jewelry` | Detail | May already be inside `silver` |
| `crypto` | Detail | |
| `crypto_trading` | Detail | |
| `staked_assets` | Detail | |
| `staked_rewards` | Detail | |
| `liquidity_pool` | Detail | |
| `stocks` | Basic: `stocks` | |
| `bonds` | Detail | May already be inside `stocks` |
| `active_trading` | Detail | May already be inside `stocks` |
| `reits` | Detail | May already be inside `stocks` |
| `dividends` | Detail | May already be inside `cash` |
| `retirement_total` | Basic: `retirement` | |
| `roth_ira_contributions` | Detail | Either this or `retirement` |
| `roth_ira_earnings` | Detail | Either this or `retirement` |
| `traditional_ira` | Detail | Either this or `retirement` |
| `four_oh_one_k` | Detail | Either this or `retirement` |
| `pension_equity` | Detail | Either this or `retirement` |
| `pension_shariah` | Detail | Either this or `retirement` |
| `pension_property` | Detail | Either this or `retirement` |
| `pension_mixed` | Detail | Either this or `retirement` |
| `pension_fixed_income` | Detail | Either this or `retirement` |
| `hsa_balance` | Detail | |
| `plan_529_balance` | Detail | |
| `plan_529_growth` | Not in a session. Send it to `calculate_zakat` with the finished amounts | |
| `over_59_half` | Answer, sent with `add`, `set` or `reclassify` | |
| `first_retirement_access_year` | Answer, sent with `add`, `set` or `reclassify` | |
| `revocable_trust` | Detail | |
| `irrevocable_trust` | Detail | |
| `real_estate_for_sale` | Detail | |
| `land_banking` | Detail | |
| `rental_income` | Detail | May already be inside `cash` |
| `business_cash` | Detail | May already be inside `cash` |
| `business_service_receivables` | Detail | |
| `business_inventory` | Detail | |
| `illiquid_assets` | Detail | |
| `livestock` | Detail | |
| `good_debt_owed` | Detail | |
| `bad_debt_recovered` | Detail | May already be inside `cash` |
| `bad_debt_years` | Not in a session. Send it to `calculate_zakat` with the finished amounts | |
| `loans` | Basic: `loans` | |
| `unpaid_bills` | Detail | May already be inside `loans` |
| `monthly_mortgage` | Detail, one month's payment | May already be inside `loans` |
| `student_loans` | Detail, one month's payment | May already be inside `loans` |
| `property_tax` | Detail | May already be inside `loans` |
| `living_expenses` | Detail, one month | |
| `nisab_standard` | Direct only. Add it to `calculationInput` in `calculate_zakat` | |

## Older clients

Calls with only a category and an amount still work. A client whose `add_asset` schema lists six categories sends everything else to `calculate_zakat`. The `details` list is new, and `handoff` now holds only amounts that may be a double count.
