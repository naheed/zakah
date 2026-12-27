# Metrics Plan

> **Status:** Version 4, December 27, 2026. Tracked in [#356](https://github.com/naheed/zakah/issues/356).

What we measure, how, and what we decided not to measure. What each number means is in the [metric dictionary](analytics/METRIC_DICTIONARY.md).

## Goal

Answer product questions, such as which assistant people use, where they stop and what fails, for a person with a dashboard or an AI agent. Do it with totals, not with a history of what people did. That follows [principle P3](PRODUCT_STRATEGY.md#p3-data-minimization--anonymous-entry-even-over-rich-personalization): data minimization, even over funnel analytics.

## How it works

| Question | Counted by | Kept in |
| --- | --- | --- |
| How many estimates, and where | `track-zakat-calculation` | `public.zakat_anonymous_events`, as before |
| Which methods and countries, and how many reach the nisab | `track-zakat-calculation` | `analytics.daily_counters`, per month |
| Do statements, report links and bank connections work | The Edge Function that does the work | `analytics.daily_counters`, per day |
| Which chat tools are used, and do they work | `apps/mcp-server/src/tool_use.ts`, through `count-tool-use` | `analytics.daily_counters`, per day |
| Where people stop on the website | The browser | Google Analytics |
| Features that accounts use | Nothing new. Views count records we already have | Views in `analytics` |

People and agents read only the views in `analytics`, through the Edge Function `metrics`. People see them on [zakatflow.org/metrics](https://zakatflow.org/metrics). A workflow asks every 6 hours whether something is wrong.

## Privacy rules

The database, the functions or a test enforces each of these.

1. **Totals only.** A counter has no person, session, IP address, amount or time of day.
2. **Codes only.** A label is on a list in the code. Anything else is counted as `other` or left out, and the database refuses text, addresses and numbers.
3. **A method stands alone.** A school of thought can reveal religious belief. It is counted per month, apart from the country and the nisab, and never saved with an estimate, logged or sent to Google Analytics.
4. **Steps of 5.** Views show choices about an estimate, and anything from accounts, in steps of 5. A change then never shows one person.
5. **Never the point of a report link.** With the link, it opens the report.
6. **Say so first.** The [privacy policy](../apps/web/src/content/privacy.ts) (section 3.3) and `COUNTING_NOTICE` change with the code.
7. **Counting never gets in the way.** A failure is logged and the person gets their answer.

## What changed from version 3

| Version 3 | Now | Why |
| --- | --- | --- |
| Add `methodology`, `country` and `is_above_nisab` to `zakat_anonymous_events` | Three separate monthly totals | The table holds a session code, rounded wealth and the exact time. A method beside those is sensitive data about one person, even without a name. |
| Log one line per chat tool call, with the method, and send it through Cloud Logging and Pub/Sub | Totals in memory, sent once a minute and when the server stops | Those logs also hold the IP address and time of each request. The line would connect a person to a method, and be the raw history that decision 1 rules out. It also needs no new Google Cloud services. |
| `updated_at` on the counters | Left out | On a quiet day it would match a count to the usage record made at the same moment. |
| `analytics_reader` reads `daily_counters` | It reads only the views | The steps of 5 would otherwise be easy to go around. |
| Call `analytics.increment_counter` | Call `public.increment_counters` | The database API exposes only `public`. The function accepts a list, so a batch is added completely or not at all. |
| Use `clientInfo` from `initialize` to name the assistant | Use the request's `User-Agent` | The server keeps no connection between requests, so a tool call doesn't carry it. Connecting the two would mean following a session. |
| Count which methods are compared | Left out | Nobody chose them, and no decision depends on it. |
| `v_classification_feedback_summary` | Left out | Nothing writes to that table. |
| Metabase on Cloud Run | A page on the website, for the accounts in `METRICS_ADMINS` | Tools outside Lovable Cloud can't connect to its database. Metabase would need a second database with a copy of the totals. |
| Agents connect to Postgres | Agents ask the Edge Function `metrics` with a key | The same reason. A key also can't be used to send SQL. |
| Alerts from Metabase | A GitHub workflow that reads `v_health` | A server that is scaled to zero sends no alerts. |
| Weekly summary for the founder | Left out | The page has the same numbers. An agent with the key can send one. |
| 95th percentile per tool | The average per tool | Totals can't give a percentile. Cloud Run shows it for the whole server. |

## Not measured

- What one person did, over time or across devices
- Which amounts or kinds of assets people enter
- Which bank, and the words in a document or a conversation
