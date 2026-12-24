# Conversation evaluations

Checks whether an assistant using ZakatFlow asks the right question, sends every amount to the right field and reaches the right answer. All people and amounts are synthetic. Never add a real conversation.

| File | What it holds |
| --- | --- |
| `corpus.ts` | The versioned cases: messages, required and forbidden tools, allowed questions, accepted inputs and amounts, severity |
| `score.ts` | The measures below, used for every kind of run |
| `agent.ts` | Plays a case with a real model against the real server, in memory |
| `models.ts` | Connects a run to OpenAI or Claude. Everything else is the same for both |
| `claude-cli.ts` | Connects a run to Claude through the Claude Code command line |
| `topics.ts` | Turns wording into labels such as `trading_split`, so records hold no conversation text |
| `parser.ts`, `known-parser-gaps.ts` | What `parse_blob_input` misses, with the issue that tracks each gap |
| `conversations.test.ts` | The deterministic checks |
| `BASELINE.md` | Measured results, by date |
| `runs/` | The records behind those results |

## Deterministic checks

```sh
npm test -w apps/mcp-server
```

These run on pull requests. They confirm that each intended outcome is reachable on the real server at fixed prices and that the scorer catches dropped, misplaced and double-counted amounts. **They do not call a model, so a pass says nothing about how an assistant behaves.**

If you fix a known parser gap, its test fails until you remove the case from `known-parser-gaps.ts`. If the parser gains a new reason for flagging an amount, map it to a topic in `parser.ts`.

## Model runs

From `apps/mcp-server`, with `packages/core` built:

```sh
OPENAI_API_KEY=... npm run eval:conversations -- run
ANTHROPIC_API_KEY=... npm run eval:conversations -- run --model claude-haiku-5-5 --instructions server_only
npm run eval:conversations -- run --claude-cli --instructions server_only
npm run eval:conversations -- run --model MODEL --case complete-passive --attempts 1 --show-text
npm run eval:conversations -- run --model MODEL --resume evals/conversations/runs/FILE.json
npm run eval:conversations -- score evals/conversations/runs/FILE.json
npm run eval:conversations -- parser
```

- `packaged` (the default) sends the server instructions and the plugin's `SKILL.md`, which is what the ChatGPT plugin gets. `server_only` sends the server instructions alone, which is what a Claude connector or any other MCP client gets. Run both: **a rule that only works in `packaged` does not reach Claude.**
- The defaults follow the [test model rubric](../../../../AGENTS.md#choosing-a-test-model): `gpt-6-luna`, or `claude-haiku-5-5` with `--claude-cli`. On `gpt-6-luna`, one attempt at every case costs about 5 cents for both instruction modes together. The model behind ChatGPT, `chat-latest`, costs about 60 times as much, so use a more expensive model only when a decision depends on it, and say why in the results. **Do not compare totals across models:** a smaller model fails more.
- After a change, run only the cases it affects, with `--case`.
- The default is 3 attempts per case, because answers vary. Runs are billed to the key, and the command prints the tokens used.
- `--parallel` sets how many attempts run at once (default 4). Lower it if the provider limits the rate.
- `--resume` keeps the finished attempts in a record and runs only the blocked ones.
- Prices are fixed and production services are switched off, so a run cannot reach analytics.
- Behind a proxy, such as a Claude cloud session, also set `NODE_USE_ENV_PROXY=1`.
- `--show-text` prints the conversations, to check why a case failed. The wording is never saved in the record.
- An attempt that could not run is **blocked**. It is left out of every rate and is never a pass.
- An API run is not a ChatGPT or Claude app run. Those add their own instructions, tool selection and cards.

### Claude without an API key

`--claude-cli` runs the conversations through the Claude Code command line, using the subscription it is signed in to. It ignores `ANTHROPIC_API_KEY`, so nothing is billed to a key. The runs count toward the plan's usage limits.

Claude Code gets the same instructions and ZakatFlow tools, with its own tools, settings and skills turned off. It carries out the tool calls itself and can add a little context of its own, so these records say `claude_cli` and should not be mixed with `api` ones. It is not signed in inside a Claude cloud session, so run it on your own computer or from GitHub.

### From GitHub

The **Conversation evaluations** workflow runs the same command and keeps the record as an artifact and in the log. Start it by hand from the Actions tab, and use `cases` to keep it small. It needs one repository secret:

| Secret | Used for |
| --- | --- |
| `CLAUDE_CODE_OAUTH_TOKEN` | Claude on a subscription. Run `claude setup-token` on your own computer to make it |
| `ANTHROPIC_API_KEY` | Claude with API billing. Set `claude_access` to `api_key` |
| `OPENAI_API_KEY` | OpenAI models |

## ChatGPT and Claude app runs

Use the [host checks](../../../chatgpt-widget/HOST_CHECKS.md) for rendering. For a conversation case, type its messages into a new chat, then write a `RunRecord` (see `types.ts`) with the matching `host` and score it with `score`. Record the inputs shown in the tool call, not only the amount on the card. Leave out report links, session IDs and account details.

## Measures

| Measure | Meaning |
| --- | --- |
| Correct / eligible | Attempts with the right tools, questions, inputs and amounts, over attempts that ran |
| Unaccounted / supplied amounts | Amounts that neither reached their field nor were asked about or explained |
| Corrections made / attempted | Correct attempts among cases that change an earlier answer |
| Unnecessary question turns / complete cases | Turns that held up a complete request to ask something. A question beside a finished estimate is an offer and does not count |

A person who is asked something the case does not cover replies that there is nothing to add, so one extra question does not hide a wrong amount.

Questions and explanations are recognized by keywords, and explanations generously, so read the listed failures before quoting a rate. If a phrase is mislabeled, add it to the topic tests.

## Changing a case

Add the case to `corpus.ts` and bump `CORPUS_VERSION` when an intended outcome changes. Change an outcome because the intent was wrong, never because the current build fails it.
