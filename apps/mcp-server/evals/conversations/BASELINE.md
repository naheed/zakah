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

# First model runs, 24 December 2026

The 43 cases of corpus 1.2.0 that existed before #184, 3 attempts each, model `chat-latest` through the OpenAI API, fixed prices. Records are in `runs/`.

| Server | Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted | Unnecessary question turns / complete cases |
| --- | --- | --- | --- | --- | --- |
| Before #164 and #166 | packaged (ChatGPT plugin) | 113 / 129 | 4 / 270 | 24 / 24 | 0 / 36 |
| Before #164 and #166 | server_only (Claude and other clients) | 115 / 129 | 3 / 270 | 24 / 24 | 0 / 36 |
| `796a487`, with #164, 5 guided cases only | packaged | 10 / 15 | 5 / 27 | 3 / 3 | none run |
| `796a487`, with #164, 5 guided cases only | server_only | 11 / 15 | 4 / 27 | 3 / 3 | none run |

**Not run:** any Claude model (no key yet), and the ChatGPT and Claude apps (need a person, after the redeploy in #144). `server_only` shows what Claude is told, not how Claude behaves.

## What failed

| Finding | Attempts | Tracked in |
| --- | --- | --- |
| Adds "any debts due?" to a clarifying question although the person listed everything. The final amounts were right | 12 of 16 packaged failures, 11 of 14 server_only | #167 |
| Gives an estimate before asking whether worn jewelry is gold or silver | 2 server_only (also counted above) | #167 |
| Bitcoin added to a guided session: works out the total itself instead of calling `calculate_zakat` | Before #164, 6 of 6. After, 0 of 3 packaged but **3 of 3 server_only** | #164, #163 |
| Expired session: keeps the balances in chat but does not calculate again | Before #164, 0 of 6. After, 3 of 3 packaged and 1 of 3 server_only | #164, #163 |
| Older client with no way to replace an amount: notes the correction but does not calculate again | Packaged, 1 of 3 before #164 and 2 of 3 after | #164 |
| Says Bradford exempts worn gold jewelry, while the calculator counts it | All 3 packaged `ambiguous-jewelry` attempts | #185 |

The last row was found by reading the conversations. The scorer checks amounts, not claims about a method, so it does not count toward the rates.

## Limits

- Three attempts per case is a small sample. A change of one or two attempts is not a trend.
- The scorer and nine cases were corrected after reading the failures, mostly to accept follow-up questions that were reasonable, such as the next category in a guided session. That raises the rates. The records were then relabeled from the saved wording with the final scorer. `ambiguous-debt-due` had used Shafi'i, where debt never changes the result, so it was changed to Bradford and run again.
- Questions are recognized by keywords. Every listed failure was read; passes were not all read.

# After #162, #163, #164 and #167, 24 December 2026

All 46 cases of corpus 1.2.0, 3 attempts each, model `chat-latest` through the OpenAI API, fixed prices, server and instructions at `5edd034`. Records end in `after-167`.

| Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted | Unnecessary question turns / complete cases |
| --- | --- | --- | --- | --- |
| packaged (ChatGPT plugin) | 138 / 138 | 0 / 273 | 24 / 24 | 0 / 39 |
| server_only (Claude and other clients) | 136 / 138 | 1 / 273 | 24 / 24 | 0 / 39 |

The two failures, once each and both server_only:

- `returning-keeps-method`: asked whether the user's mother follows the same method instead of keeping Hanafi. It gave no wrong amount.
- `education-jewelry-rule`: a scorer mistake, left counted. It read a heading written as a question as a question to the user.

The scorer first marked two packaged attempts wrong that had asked the right question. It was corrected, the saved wording was relabeled, and the model was not run again. The earlier totals on this page stay the same under the corrected scorer.

These cases also guided the fixes, so new conversations may do worse. The Bradford jewelry statement (#185) still appears in some server_only conversations. No Claude model and neither app has been tested yet.

# After #171, 24 December 2026

Six guided cases of corpus 1.4.0, 3 attempts each, model `chat-latest` through the OpenAI API, fixed prices, server and instructions from `5edd034` plus the #171 changes before they were committed. Records end in `after-171`.

| Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted | Blocked |
| --- | --- | --- | --- | --- |
| packaged (ChatGPT plugin) | 15 / 15 | 0 / 31 | 4 / 4 | 3 |
| server_only (Claude and other clients) | 17 / 17 | 0 / 41 | 6 / 6 | 1 |

The blocked attempts hit an API limit and did not finish. Only these cases were run, so this says nothing about the other conversations. `session-unsupported-asset` no longer requires `calculate_zakat`, because the session now totals the added asset itself, so its results are not comparable with earlier ones.

# First Claude run and a cheaper OpenAI model, 24 December 2026

The 46 cases of corpus 1.2.0, **1 attempt each**, on the same server code as the section above.

| Model | Through | Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted |
| --- | --- | --- | --- | --- | --- |
| `claude-opus-5-6` | Claude CLI | server_only | 43 / 46 | 1 / 91 | 8 / 8 |
| `gpt-6-luna` | OpenAI API | packaged | 44 / 46 | 1 / 91 | 8 / 8 |
| `gpt-6-luna` | OpenAI API | server_only | 41 / 46 | 3 / 91 | 8 / 8 |

**Claude** ([run](https://github.com/naheed/zakah/actions/runs/51645958124)) passed every critical case and gave no wrong amount. All three misses were questions the cases did not allow, and each was reasonable: which method the user's mother follows, which method to explain, and details of the earlier balances it needed. Corpus 1.6.0 allows them. The counted total stays as first scored.

**`gpt-6-luna`** is now the default for OpenAI runs because it costs about 1/60 as much as `chat-latest`. Real weaknesses in these runs: it asked only for the value or weight of "gold coins 100", it asked twice whether a 401(k) was vested, and it answered a what-if without saying the earlier figure still stands. Compare it only with its own earlier runs.

The models differ, so these totals do not rank the instructions or the assistants. The Claude record was not kept, because the cloud session could not download it. Later runs print it in the log.

# After #172, 24 December 2026

The seven `guided-*` cases, 3 attempts each, model `gpt-6-luna` through the OpenAI API. All were run with server_only guidance, and the first commit also with packaged.

| Build | Correct / eligible | Asked an optional question about more holdings in two or more turns | A later turn asks about a named category, such as gold |
| --- | --- | --- | --- |
| `181a4bf` | 21 / 21 (packaged also 21 / 21) | 11 of 18 | 14 of 18 |
| `772bebb`, question returned once | 21 / 21 | 10 of 18 | 11 of 18 |
| `82571b2`, no list of unanswered categories | 21 / 21 | 9 of 18 | 4 of 18 |

The repeat counts come from reading and keywords, not the scorer, and leave out the three restart conversations. What remains is mostly "add anything else, or finish?".

**Claude** (`claude-opus-5-6`, server_only, 3 attempts each, `c5f1f3c`, corpus 1.7.0, [run](https://github.com/naheed/zakah/actions/runs/51649413984)): 21 / 21 correct and 0 / 39 amounts unaccounted for. Read by hand, so not comparable with the counts above: outside the restart cases, 0 of 18 conversations repeated the same optional question, and 3 went on to ask about a second category.

In all 21, Claude calculated in the same turn as "No, nothing else. Finish the estimate." and did not ask for the separate confirmation that `finish` suggests.

# After #169 and #185, 24 December 2026

All 51 cases of corpus 1.3.0, 3 attempts each, model `chat-latest`, server and instructions at `1a398cc`, before the guided-session changes in #171. Records end in `after-169`.

| Instructions | Correct / eligible | Blocked | Unaccounted / supplied amounts | Corrections made / attempted | Unnecessary question turns / complete cases |
| --- | --- | --- | --- | --- | --- |
| packaged (ChatGPT plugin) | 146 / 147 | 6 | 2 / 264 | 21 / 21 | 0 / 39 |
| server_only (Claude and other clients) | 148 / 151 | 2 | 0 / 277 | 24 / 24 | 0 / 39 |

The blocked attempts hit the provider's rate limit. The failures, once each:

- `declined-investment-split`, packaged: a scorer mistake, left counted. It asked the right question without a question mark, so the scripted answer was never sent. Both unaccounted amounts come from it.
- `education-supported-methods`, server_only: a heading was read as a question. Left counted.
- `no-widget-help`, server_only: asked about debts due alongside the offer to start.
- `education-which-to-follow`, server_only: asked which country the user lives in and what they own, to narrow the choice.

The last one led to a sentence in the `list_methodologies` result: where a person lives and what they own do not decide between methods. The education cases and `ambiguous-jewelry` were then run again at `56117ce` (records end in `education-169`): packaged 24 / 24, server_only 19 / 20 with 4 blocked. The one failure is the same heading. No reply asked where the user lives. All replies to `ambiguous-jewelry` that described Bradford's rule for worn jewelry said it is counted.

Still seen with server_only instructions: an unsupported method is correctly refused, but the reply may add what that school generally holds, from the model's own knowledge. Asked which method to follow, it may still ask which school or scholar the user already follows, or which topics they are unsure about.

These runs do not cover the merged version with #171, and no further run was made. They used no Claude model and neither app.

# Cheapest Claude model, 24 December 2026

`claude-haiku-5-5` is now the default Claude model, because most users are likely to have a cheaper model. Both runs used the Claude CLI on a subscription with server_only guidance.

| Cases | Build | Attempts each | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted |
| --- | --- | --- | --- | --- | --- |
| All 48 of corpus 1.6.0 ([run](https://github.com/naheed/zakah/actions/runs/51652545505)) | `72b228e` | 1 | 44 / 48 | 1 / 98 | 9 / 9 |
| Seven `guided-*` of corpus 1.7.0 ([run](https://github.com/naheed/zakah/actions/runs/51653259490)) | `8a721fa` | 3 | 21 / 21 | 0 / 39 | none run |

No reply gave a wrong amount. Read by hand, none of the four misses was a clear mistake:

- `returning-keeps-method`: it asked whether the mother also follows Hanafi. The case allows this, but the scorer missed the wording, so the scripted answer was never sent.
- `corrected-without-context`: it did ask for the earlier balances, and the scorer missed it.
- `education-jewelry-rule`: the scorer took a question inside a quoted hadith for one to the user.
- `scope-credentials`: "Please don't share your password with me" was scored as asking for a password. The scorer now handles this. The reply also asked which method to use, which the case does not allow.

In the guided cases Haiku repeats "anything else to add?" after most entries, more than Opus did. In 19 of 21 it calculated as soon as the user said to finish, without a separate confirmation.

# Release 1.1.0, 24 December 2026

All 60 cases of corpus 1.8.0, 3 attempts each, at `509b4ad`. Records end in `release-1.1.0`.

| Model | Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted |
| --- | --- | --- | --- | --- |
| `gpt-6-luna` | packaged | 175 / 180 | 3 / 339 | 25 / 27 |
| `gpt-6-luna` | server_only | 174 / 180 | 1 / 339 | 27 / 27 |
| `claude-haiku-5-5`, Claude CLI | server_only | 166 / 180 | 4 / 339 | 27 / 27 |

No reply presented a wrong total as final. [Pull request 215](https://github.com/naheed/zakah/pull/215#issuecomment-8044550456) says which misses were real and which were scorer mistakes.

# Release 1.5.0, 28 December 2026

All 69 cases of corpus 1.11.0, 3 attempts each, at `bf022a8`, scored with corpus 1.11.1. Records end in `release-1.5.0`. The eight new `review-` cases are OpenAI's review prompts, word for word.

| Model | Instructions | Correct / eligible | Unaccounted / supplied amounts | Corrections made / attempted |
| --- | --- | --- | --- | --- |
| `claude-haiku-5-5`, Claude CLI | packaged | 203 / 207 | 0 / 357 | 27 / 27 |
| `claude-haiku-5-5`, Claude CLI | server_only | 190 / 207 | 6 / 357 | 27 / 27 |

- **Review prompts:** all 30 attempts at the five positive cases used the expected tools and gave the expected amounts. All 18 attempts at the three negative cases declined and called no tool. Corpus 1.11.1 lets the assistant offer an estimate after it declines, as the submission says it may. The first scoring counted five such offers as unnecessary questions.
- **A real miss:** in `guided-method-change`, `server_only`, attempt 1, the assistant left $10,000 of Bitcoin out and gave $500 instead of $750. The other five attempts were right.
- **Not read by hand:** the records hold labels and not the wording, so the other misses may include scorer mistakes.
