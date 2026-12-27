# Metric Dictionary

What each number means, for people and AI agents that query it. Why it works this way: [metrics plan](../METRICS_PLAN.md).

## Before you query

- Use only the views below. They are in the schema `analytics` of the Supabase database.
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

## What the numbers miss

- An estimate counts once a day for each browser session or conversation. One person can be several estimates, so `estimates` is not a number of people.
- Zakat is rounded to $100 for each estimate and converted to US dollars.
- A method is the one used, also when the person never chose and got the default.
- A comparison in chat counts as an estimate, but adds no method.
- Reports kept "On this device only", and people without an account, are not in the feature or retention views.
- Records that a person deleted are gone from those views too, so past months can go down.
- An estimate opened from chat on the website is not counted again.

## Example questions

Estimates by surface this year:

```sql
SELECT month, surface, estimates FROM analytics.v_monthly_north_star
WHERE month >= date_trunc('year', now()) ORDER BY 1, 2;
```

Tools that fail most in the last 30 days:

```sql
SELECT dim_1 AS tool, sum(count) AS calls, round(100.0 * sum(error_count) / sum(count), 1) AS error_percent
FROM analytics.v_daily_usage
WHERE metric_name = 'tool_call' AND event_date > current_date - 30
GROUP BY 1 ORDER BY 3 DESC;
```

ChatGPT compared with Claude, from the report links made in chat:

```sql
SELECT surface, sum(count) AS links_made FROM analytics.v_daily_usage
WHERE metric_name = 'tool_signal' AND dim_1 = 'report_link' AND event_date > current_date - 30
GROUP BY 1;
```

Links that were opened are counted for all assistants together. To compare assistants there, use `utm_source` in Google Analytics.

## Give a dashboard or an agent access

`analytics_reader` can't sign in until it has a password. In the Supabase SQL editor:

```sql
ALTER ROLE analytics_reader LOGIN PASSWORD 'a long random password';
```

Then connect with the user `analytics_reader` and the host and port from **Connect** in Supabase. The role reads these views and nothing else. Its sessions are read-only, and a query stops after 10 seconds. To take the access away, run `ALTER ROLE analytics_reader NOLOGIN`.

## Add a metric

1. Check it against the rules in the [metrics plan](../METRICS_PLAN.md#privacy-rules). If it needs a new kind of information, change the privacy policy in the same pull request.
2. Pass a code from a list to `countLater` (`_shared/usageCounts.ts`). In the chat server, add it to `tool_use.ts` and `_shared/toolUse.ts`.
3. Test what is counted, and that a failure to count changes nothing for the person.
4. Add it to the table above.
