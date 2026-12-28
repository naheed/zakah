# Metric Dictionary

What each number means, for people and AI agents that query it. Why it works this way: [metrics plan](../METRICS_PLAN.md).

## Before you query

- Open [zakatflow.org/metrics](https://zakatflow.org/metrics), or [ask for the views](#give-a-person-or-an-agent-access) with a key. Use only the views below.
- Days and months are in UTC.
- **`_at_least` means steps of 5.** 10 stands for 10 to 14. A missing row can mean fewer than 5, so say "fewer than 5 or none", never "none". Don't subtract such numbers from each other.
- Chat counts start with the first chat server release that has them, and the other counts when the functions are deployed. Older days are missing, not zero.
- The website and the chat server send counts without a secret, so a person could send false ones. Check a sudden jump before you act on it.
- Never try to work out who a number is about, and never join a view with other data to do so.

## Views

| View | One row per | What it says |
| --- | --- | --- |
| `v_monthly_north_star` | Month and surface | `estimates` is the North Star. `estimates_with_zakat_due` and `zakat_due_usd` are empty below 5 estimates. |
| `v_daily_calculations_by_surface` | Day and surface | `estimates` |
| `v_monthly_estimate_choices` | Month, surface, `choice` and `value` | `choice` is `method`, `country` or `nisab` (`reached`, `not_reached`). They can't be combined, such as Hanafi in the UK. |
| `v_daily_usage` | Day, surface, `metric_name`, `dim_1` and `dim_2` | `count`, `error_count` and `average_ms`. The metrics are below. |
| `v_encrypted_report_links_daily` | Day, action and status | Requests to open or turn off a report link |
| `v_monthly_feature_adoption` | Month and feature | `reports_saved`, `reports_shared`, `donations_logged`, `zakat_date_set` |
| `v_annual_hawl_retention` | Year | Accounts that saved a report, and how many also did the year before |
| `v_storage_and_encryption_modes` | Storage mode | Accounts now. `cloud` and `managed`: we keep the key. `sovereign`: only the person has it. `local`: this device. |
| `v_monthly_invites` | Month | People who calculated after opening an invite |
| `v_nisab_freshness` | Currency of the price row | Day of the newest gold and silver prices, and `days_stale` |
| `v_health` | `problem` | `is_now`: whether it needs someone today. The problems are [below](#problems). |

A surface is `web`, `chatgpt`, `claude` or `mcp` (another assistant). Tool counts also have `gemini` and `cursor`.

### Metrics in `v_daily_usage`

| `metric_name` | `dim_1` | `dim_2` | Counted when |
| --- | --- | --- | --- |
| `tool_call` | The tool | `ok`, `error`, `validation_error` | An assistant gets the answer of a tool. `error` includes answers that ask for a correction, such as amounts that contradict each other. |
| `tool_signal` | `correction`, `possible_overlap`, `stale_revision`, `session_ready`, `report_link`, `no_report_link`, `fallback_prices` | The tool | The answer has it. `session_ready` is a step-by-step calculation that can be finished. |
| `rate_limited` | | | A request was over the limit per minute |
| `document_read` | The type of account, `donation_receipt`, or `statement` if it was not read | `ok`, `limit`, `google_busy`, `google_error`, `unreadable`, `error` | A document passed the first checks. `limit` is not an error. |
| `document_tokens` | `under_2k`, `from_2k_to_10k`, `from_10k_to_50k`, `over_50k` | | Google says how long the request was, which sets the cost |
| `report_link` | `today`, `open`, `turn_off` | `ok`, `open`, `off`, `expired`, `damaged`, `error` | A link is opened or turned off. `today` is the chat server asking for the key of the day. |
| `bank_link` | `linked`, `failed`, `left_open` | | A bank is linked. `left_open` is a connection that could not be ended yet. |
| `bank_disconnect` | `ended`, `failed` | | "Delete all data" ends a connection |

### Problems

`v_health` looks at today and yesterday. The metrics page shows a problem at the top, and the **Metrics check** workflow asks every 6 hours and fails if there is one, so that GitHub sends an email.

| `problem` | When | Look at |
| --- | --- | --- |
| `old_prices` | The newest gold and silver prices are more than a day old, or missing | The **Daily Nisab Price Refresh** workflow |
| `fallback_prices` | A chat answer used the prices in the code | `old_prices`, and whether the chat server reaches the database |
| `chat_errors` | More than 25% of at least 40 tool calls failed | `tool_call`, by tool |
| `unread_documents` | More than 8% of at least 25 documents were not read | `document_read`, by `dim_2` |
| `report_link_errors` | More than 5% of report link requests failed, and at least 3 | `report_link`, by `dim_1` |

The limits are first guesses, except the 8%, which is from the plan. Change them in a migration when there are a few weeks of numbers.

## What the numbers miss

- An estimate counts once a day for each browser session or conversation. One person can be several estimates, so `estimates` is not a number of people.
- Zakat is rounded to $100 for each estimate and converted to US dollars.
- A method is the one used, also when the person never chose and got the default.
- A comparison in chat counts as an estimate, but adds no method.
- Reports kept "On this device only", and people without an account, are not in the feature or retention views.
- Records that a person deleted are gone from those views too, so past months can go down.
- An estimate opened from chat on the website is not counted again.

## Example questions

Each answer is a list of rows, which `jq` or an agent can add up. Set `METRICS_KEY` first.

```bash
metrics() {
  curl -fsS https://pcwdpsoheoiiavkeyeyx.supabase.co/functions/v1/metrics \
    -H "Content-Type: application/json" -H "x-metrics-key: $METRICS_KEY" -d "{\"view\":\"$1\",\"since\":\"$2\"}"
}
```

Estimates by surface this year:

```bash
metrics v_monthly_north_star 2026-01-01 | jq '.[] | group_by(.surface) | map({surface: .[0].surface, estimates: map(.estimates) | add})'
```

Tools that fail most:

```bash
metrics v_daily_usage 2026-12-01 | jq '.[] | map(select(.metric_name == "tool_call")) | group_by(.dim_1)
  | map({tool: .[0].dim_1, calls: map(.count) | add, failed: map(.error_count) | add}) | sort_by(-.failed / .calls)'
```

ChatGPT compared with Claude, from the report links made in chat:

```bash
metrics v_daily_usage 2026-12-01 | jq '.[] | map(select(.metric_name == "tool_signal" and .dim_1 == "report_link"))
  | group_by(.surface) | map({surface: .[0].surface, links_made: map(.count) | add})'
```

Links that were opened are counted for all assistants together. To compare assistants there, use `utm_source` in Google Analytics.

## Give a person or an agent access

The Edge Function `metrics` reads the views and nothing else, and accepts no SQL. Its settings are secrets in Lovable Cloud:

- **A person:** Add their Google address to `METRICS_ADMINS`, separated by commas. They sign in with Google and open [zakatflow.org/metrics](https://zakatflow.org/metrics).
- **An agent, or the Metrics check:** Set `METRICS_KEY` to the output of `openssl rand -hex 32`. Save the same key as the repository secret `METRICS_KEY` on GitHub, and give it to the agent as an environment variable. To take the access away, change the key.

Send `{"view": "v_health"}` for one view, or leave it out for all of them. `since` is the first day, and 30 days ago if it is missing.

The role `analytics_reader` can read the same views with SQL, but it can't sign in, and tools outside Lovable Cloud [can't connect](https://supabase.com/docs/guides/troubleshooting/cant-access-supabase-project-lovable-cloud) to its database. It is there for a database that allows it.

## Add a metric

1. Check it against the rules in the [metrics plan](../METRICS_PLAN.md#privacy-rules). If it needs a new kind of information, change the privacy policy in the same pull request.
2. Pass a code from a list to `countLater` (`_shared/usageCounts.ts`). In the chat server, add it to `tool_use.ts` and `_shared/toolUse.ts`.
3. Test what is counted, and that a failure to count changes nothing for the person.
4. Add it to the table above, and to the [metrics page](../../apps/web/src/pages/Metrics.tsx) if a person should see it.
