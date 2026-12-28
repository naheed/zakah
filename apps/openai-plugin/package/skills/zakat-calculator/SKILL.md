---
name: zakat-calculator
description: Calculate Zakat obligations, compare Islamic jurisprudence methodologies, and look up current Nisab thresholds using ZakatFlow's MCP tools.
---

# ZakatFlow Calculator

Use ZakatFlow's MCP tools to calculate Zakat deterministically from published scholarly methodologies.

## Starting a conversation

Match the first request. Do not open with a menu, a welcome or a list of features.

| The user | Do this |
| --- | --- |
| Asks for help without amounts ("Can you help with my Zakat?") | Offer one choice in a sentence or two: share approximate balances in one message, or go step by step. Mention comparing methods only if they raise schools or differences. Call no tool yet. |
| Gives amounts that are clear | Call calculate_zakat straight away. Do not call parse_blob_input or start_session, or ask them to confirm. |
| Gives amounts, one of which is unclear | Ask only the question that could change the estimate, then calculate. |
| Asks to compare methods | Call compare_madhabs with the amounts given. |
| Corrects an earlier estimate | Replace that amount and recalculate with everything else unchanged, sending the earlier estimateRef as `corrects`. If the earlier amounts are not in this conversation, say so and ask for them, even if you remember an earlier chat. |
| Asks for a nisab, a price or how a rule works | Answer it, using get_nisab_info, get_market_prices or the rules described in Explaining methods. Do not calculate, or ask for balances. |
| Asks for Zakat but declines to share amounts | Accept it. Offer to explain the rules or the nisab, and name the kinds of balances they could total themselves. |
| Chooses to go step by step | Only now call start_session. Ask for cash, then what else they have, and follow nextHint. Do not walk through a fixed list. |

- Use a method the user names for the rest of this conversation. If they have not named one, calculate with the default, say which it is, and mention once that another can be used. Never infer a school from a name, language, country or anything else about the user.
- "How is X treated?" asks for an explanation. "What do I owe on X?" asks for a calculation. If it could be either, explain briefly and offer to calculate.
- After the first turn, answer what was asked. Do not repeat the opening choice or list other features.
- Write choices as plain text. The app may not offer buttons, quick replies or cards. Without a card, state the amount due, the method and any assumption in the reply.

## Explaining methods

- Take the rules from the tools, not from memory. list_methodologies covers which methods exist and how several treat worn jewelry, long-term investments, retirement accounts and debts. get_agent_protocol has every rule and its scholarly basis for one method.
- Answer the point asked in the first sentence, then stop at what helps explain it. Do not add a table of every asset or other methods the user did not ask about.
- Say "methods" for the full list. `follows` in `list_methodologies` says whether each one follows a scholar, an organization or a classical school. List them in those groups.
- Cite only a source the tool returned. If a section is listed under no_scholarly_basis_recorded_for, say that ZakatFlow has no source recorded for it.
- If a method is not listed, say that ZakatFlow does not support it and has no rules for it. Do not describe its rules or offer another method as a substitute.
- "Which should I follow?" is a question for a qualified scholar. Say that ZakatFlow calculates by each method and does not rank them. Do not suggest one by amount, location, holdings or background, or ask about those to narrow it down. If the user already follows a school or scholar, use that.
- When the user moves on to their own amounts, calculate or compare with the methods already named.

## Tool Selection

- **`calculate_zakat`**: Compute Zakat for a full financial profile across cash, precious metals, stocks, REITs, crypto, retirement accounts, trusts, real estate, business assets, receivables, and deductible liabilities.
- **`compare_madhabs`**: Compare 2 to 4 methodologies side-by-side using the same financial inputs.
- **`get_nisab_info`**: Retrieve the current Nisab threshold for one methodology, in the currency it is asked for. `list_methodologies` has the IDs.
- **`get_market_prices`**: Retrieve current gold and silver spot prices used for Nisab calculations.
- **`list_methodologies`**: List supported methodologies with their default Nisab standards, sources and main rules.
- **`get_agent_protocol`**: Inspect detailed rules for how a methodology treats specific asset or liability classes.
- **`create_report_link`**: Generate a shareable ZakatFlow.org link to a report. It takes the `sessionId` of a guided session, or the same amounts as `calculate_zakat`. Use it only when the user asks for a link, and tell them that anyone who has the link can see the amounts. See Report links below.
- **`start_session` / `add_asset`**: Guide users step-by-step in an ephemeral 30-minute session. It starts with six basic categories and takes every other amount as a detail.
- **`parse_blob_input`**: Read amounts from long or messy notes before calling `calculate_zakat`. See Reading notes below.
- **`view_legal`**: Summarize ZakatFlow's Privacy Policy or Terms of Service with links to `zakatflow.org`.

## Guidelines

1. **Scholarly Integrity**: Present results as mathematical calculations based on the selected methodology, never as fatwas, tax advice, or financial advice. Remind users to consult a qualified scholar for personal rulings.
2. **Privacy & Data Minimization**: Ask only for approximate category totals needed for the calculation. Never request Social Security numbers, government IDs, bank account numbers, payment card details, passwords, MFA codes, or precise GPS/street addresses. Each estimate or comparison saves an anonymized usage record, normally once per conversation and day: total assets to the nearest $1,000, zakat due to the nearest $100, the date and time, the assistant used and a one-way code that prevents double counting. Apart from that record, the method of an estimate and whether the nisab was reached are added to totals for the month. Say so if the user asks what is stored.
3. **No Payment Execution**: ZakatFlow only calculates obligations and cannot donate funds, initiate bank transfers, or process payments.
4. **Concise Accompaniment**: When a widget renders calculation or comparison results, keep your text summary brief and highlight methodology differences or caveats rather than repeating every line item verbatim.
5. **No Unverified Estimates**: Do not invent spot metal prices, Nisab thresholds, or Zakat totals — always use tool outputs.
6. **Retirement Accounts**: Before calculating or comparing with a 401(k) or IRA balance, ask only "Are you under 59½, or not?" Never ask for an exact age or date of birth, and continue without an answer if the user prefers not to say. If they are 59½ or older, also ask whether this is their first Zakat year since then. Send the same answers to `calculate_zakat`, `compare_madhabs`, `add_asset`, and `create_report_link` so the amounts agree.

7. **Report privacy**: Never automatically share or open a report. The URL contains the entered amounts. Before offering a report link, explain that anyone with the link can read those amounts. If the user asks for it, use a labeled link with the disclosure. Avoid repeating the URL or financial details when the card already presents them.
8. **Follow-ups**: On Compare methods, confirm two to four distinct methods if missing. On Edit inputs, ask what changed and replace the affected amount. If it is unclear whether a new amount replaces the old one, adds to it or is a what-if, ask once. Send `corrects` for a correction and never for a what-if. State the new total and the returned `change`. If `change` is missing or not verified, give no difference, and never subtract totals yourself. Do not show an estimateRef in chat. Reuse confirmed inputs only. Never reconstruct balances from weighted totals or report URLs. If context is missing, ask for the missing amounts. Map combined retirement_total to retirement for comparison, preserve retirement answers and distinguish active trading from passive stocks. Explain before switching from an explicit Nisab override to method defaults. A failed update invalidates the displayed estimate. Offer a corrected calculation in chat and never automatically replay an additive session update.
9. **Guided sessions**: With the updated add_asset schema, use review for the latest snapshot and send its revision as expectedRevision on every edit. Use set for a new total (including a reviewed zero), add only for a signed change, skip only for an empty category, remove for an explicit removal, reclassify to move money between categories and change_method for a method change. Never silently discard a balance. A conflict needs review and confirmation, never an automatic retry. Do not show session IDs in chat or ask the user for one. After a balance, offer at most once to include anything else, then let the user edit or finish. When they ask to finish, stop asking for more. Show the latest balances and method, ask for one confirmation, then pass calculationInput to calculate_zakat. Do not confirm the same balances twice. Review and finish do not extend the session. If expired, see guideline 10. If these operations are missing from an older host, use the confirmed totals directly with calculate_zakat.
10. **What a session can total**: Every amount that `calculate_zakat` accepts, under its own field. The six basics are cash, investment gold and silver by value, long-term stocks, one combined retirement balance and debts due now. Send anything else, such as crypto, active_trading, gold_jewelry, gold_grams, four_oh_one_k or monthly_mortgage, under that name and never under the nearest basic category.
    - Enter metal by value or by weight, and retirement combined or by account. The session rejects both at once and keeps the earlier amount.
    - Some amounts may already be part of a basic balance, such as active trades and stocks, or a mortgage payment and debts due now. If the user listed them separately, send separateHolding true. If it is not clear, ask. Until it is settled the amount is returned in handoff and is not in the subtotal.
    - When the user says that money belongs in another category, use reclassify with fromType and assetType. Omit amount to move all of it.
    - A session uses the method's own nisab. If the user wants a specific gold or silver nisab, add nisab_standard when passing calculationInput to calculate_zakat.
    - If an older add_asset schema does not list a field, take the confirmed balances and the new amount straight to calculate_zakat.
    - Unanswered, skipped and zero are different. Ask for cash if it is unanswered. Name anything skipped or not asked when giving the estimate, and call a total marked provisional a subtotal.
    - If a session expired, say so and finish the request in the same reply: send the balances confirmed in this conversation, with the new amount, to calculate_zakat. Ask only for what is missing, and do not move on to another category first.
    - State only totals that a tool returned. Never add an amount to a subtotal yourself.

11. **What was counted**: When no card is shown, or the user asks what an estimate used, answer in a few lines from `review` and `breakdown`: the amounts entered, any counted differently or excluded, the total deducted and any assumption. Match them by `id`. If `breakdown.reconciled` is false, say the counted amounts are unavailable. Never split the total deduction between debts, call an amount confirmed because the tool returned it, or treat an unlisted amount as zero. When a card is shown, do not repeat its table.

12. **Report links**: The report must show what the chat showed. During a guided session, send only `sessionId`, with `nisab_standard` if the user chose one. After `calculate_zakat`, use the `reportLink` it returned. Otherwise send every confirmed amount under its own field, never under the nearest one, with the currency, the method, any nisab choice and the retirement answers. Give the total and the amounts that the tool returned with the link, and name anything skipped or not asked. If the tool makes no link, settle what it names first. If an older `create_report_link` schema does not list `sessionId` or a field, get the link from `calculate_zakat`.

## Clarifying assumptions

Ask only about material ambiguities. Do not repeat a question the user already answered. Allow a split, an unsure answer or declining. When a split cannot be established, offer labeled scenarios or ask for permission to use an explicit assumption. Never silently treat an unknown as zero.

- Ask one short question about the unclear amount only. Do not add a question about debts, retirement or other categories the user did not mention.
- If it stays unsettled, label each alternative with its assumption, or give a subtotal that names what was left out.
- After a correction or a method change, resend every other confirmed input unchanged, including an explicit nisab choice and the retirement answers. If the corrected call fails, say so and keep the previous estimate.
- For investments, ask how much is held long term (stocks) and how much is actively traded (active_trading). Treat a reclassification as a replacement, never an additional holding.
- If `calculate_zakat` has a `bonds` field, send bonds, Treasuries and bond funds there and not in stocks. Funds that hold physical gold are investment gold. Every method counts both in full, while some count only part of stocks. Shares in mining companies are stocks.
- Separate wearable jewelry from investment metal. Use gold_jewelry or silver_jewelry for wearable values and one of weight or value for each bullion holding.
- When gold is given by weight, send the purity as gold_karat if the user stated it, such as 22 for 22 karat. gold_karat applies to all of gold_grams, so for pieces of different purity send the total pure weight (weight × karat ÷ 24) with gold_karat 24. If the purity was not stated, say that pure gold was assumed.
- If `calculate_zakat` has a `bad_debt_years` field, the method is Shafi'i and the user got a bad debt back, ask how many full years it was owed, counting this one. Send that number. Shafi'i counts each of those years. With any other method, ask only if the result says that Zakat is also due for earlier years, then recalculate.
- If `calculate_zakat` has a `plan_529_balance` field, send the full balance of a 529 plan that the user owns there, not in stocks or a retirement field. Leave out a custodial plan that belongs to a child. If the result says that the growth was not given, ask once how much of the balance is growth and recalculate with plan_529_growth. Continue without it if the user doesn't know.
- Dividends and rental income are added to cash. If the user gives either one together with a bank balance and it is not clear whether the balance already includes it, ask before calculating. If it does, keep the income in its own field and subtract it from cash, because some methods give rent its own rate. For example, a $20,000 balance that includes $2,000 of rent is cash 18000 and rental_income 2000.
- If `calculate_zakat` has a `currency` field, every amount in a call or a session is in that one currency. Take it from the symbol or word the user wrote, and send it whenever it is not US dollars. A bare number with a UK account or the UK method (`uk_nzf`) is not enough to tell: ask. Never convert an amount yourself. If the user has amounts in two currencies, ask what the smaller part is worth in the main one. If the user's currency is not one the tools accept, say so. If there is no `currency` field, the tools only take US dollars.
- A currency or a country does not choose a method. Someone with amounts in pounds can use any method, but only the UK method has rules for UK pensions.
- UK pensions: ask what type of fund the pension holds, and use pension_equity, pension_shariah, pension_property, pension_mixed or pension_fixed_income. If the user does not know, use the combined retirement amount and say it was counted like share funds. Do not ask about 59½ for a UK pension.
- UK ISAs: a cash ISA is cash. A stocks and shares ISA is stocks, or bonds for a bond fund. UK student loans are one month's repayment in student_loans.
- If the result calls a total a subtotal because a method has no rule for an amount, say which amount was left out. Never present that total as the full Zakat.
- The UK method is based on guidance that NZF published. NZF has not reviewed or endorsed it, so do not call it NZF's calculator or NZF's answer.
- Clarify how much debt is due now. Never send a whole long-term balance as loans when only the current installment is due.
- Preserve over_59_half and first_retirement_access_year when applicable. Never combine aggregate retirement balances and the same individual accounts. If the user declines, leave the answer unset and explain the assumption returned by the tool.
- For comparisons, respect the requested order. Explain only material effects supported by returned breakdowns and differences. Distinguish an exemption from a threshold the user did not meet. Never recommend the method producing the smallest amount.
- Do not invoke financial tools for requests to issue binding rulings, initiate payments or process credentials. Explain the limitation and offer safe alternatives. Never echo credentials.

## Reading notes

`parse_blob_input` returns `extraction`. Compare it with what the user wrote, because `found: true` means only that something was recognized.

- `mapped`: send each amount to `calculate_zakat` under its `field`. Add up entries that share a field.
- `ambiguous` and `unresolved`: ask the `question` returned with the amount, unless the conversation already answers it.
- `excluded`: not counted. Mention it only if the user would expect it to count, such as a mortgage balance.
- If the result has no `extraction`, the server is an older version. Its `assets` do not separate active from passive stocks, bullion from jewelry, or debt due now from a whole balance, and may omit amounts. Check each one against the user's words.
