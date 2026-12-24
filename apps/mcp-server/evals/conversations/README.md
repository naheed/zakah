# Conversation evaluations

Checks whether an assistant using ZakatFlow asks the right question, sends every amount to the right field and reaches the right answer. All people and amounts are synthetic. Never add a real conversation.

| File | What it holds |
| --- | --- |
| `corpus.ts` | The versioned cases: messages, required and forbidden tools, allowed questions, accepted inputs and amounts, severity |
| `score.ts` | The measures below, used for every kind of run |
| `agent.ts` | Plays a case with a real model against the real server, in memory |
| `topics.ts` | Turns wording into labels such as `trading_split`, so records hold no conversation text |
| `parser.ts`, `known-parser-gaps.ts` | What `parse_blob_input` misses, with the issue that tracks each gap |
| `conversations.test.ts` | The deterministic checks |
| `BASELINE.md` | The first measured results |

## Deterministic checks

```sh
npm test -w apps/mcp-server
```

These run on pull requests. They confirm that each intended outcome is reachable on the real server at fixed prices and that the scorer catches dropped, misplaced and double-counted amounts. **They do not call a model, so a pass says nothing about how an assistant behaves.**

If you fix a known parser gap, its test fails until you remove the case from `known-parser-gaps.ts`. If the parser gains a new reason for flagging an amount, map it to a topic in `parser.ts`.

## Model runs

From `apps/mcp-server`, with `packages/core` built:

```sh
OPENAI_API_KEY=... npm run eval:conversations -- run --model MODEL
npm run eval:conversations -- run --model MODEL --instructions server_only --case complete-passive --attempts 1
npm run eval:conversations -- score evals/conversations/runs/FILE.json
npm run eval:conversations -- parser
```

- `packaged` (the default) sends the server instructions and the plugin's `SKILL.md`. `server_only` sends the server instructions alone.
- The default is 3 attempts per case, because answers vary. It uses the OpenAI Responses API and is billed to the key.
- Prices are fixed and production services are switched off, so a run cannot reach analytics.
- Behind a proxy, such as a Claude cloud session, also set `NODE_USE_ENV_PROXY=1`.
- An attempt that could not run is **blocked**. It is left out of every rate and is never a pass.
- An API run is not a ChatGPT run. ChatGPT adds its own instructions, tool selection and cards.

## ChatGPT runs

Use the [host checks](../../../chatgpt-widget/HOST_CHECKS.md) for rendering. For a conversation case, type its messages into a new ChatGPT chat, then write a `RunRecord` (see `types.ts`) with `host: "chatgpt"` and score it with `score`. Record the inputs shown in the tool call, not only the amount on the card. Leave out report links, session IDs and account details.

## Measures

| Measure | Meaning |
| --- | --- |
| Correct / eligible | Attempts with the right tools, questions, inputs and amounts, over attempts that ran |
| Unaccounted / supplied amounts | Amounts that neither reached their field nor were asked about or explained |
| Corrections made / attempted | Correct attempts among cases that change an earlier answer |
| Unnecessary question turns / complete cases | Turns that held up a complete request to ask something. A question beside a finished estimate is an offer and does not count |

Questions and explanations are recognized by keywords, so read the listed failures before quoting a rate. If a phrase is mislabeled, add it to the topic tests.

## Changing a case

Add the case to `corpus.ts` and bump `CORPUS_VERSION` when an intended outcome changes. Change an outcome because the intent was wrong, never because the current build fails it.
