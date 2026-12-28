# ZakatFlow for Claude

ZakatFlow calculates zakat inside a Claude conversation. Tell Claude what you own and owe, and it returns the amount due under the methodology you follow, with a breakdown you can check.

ZakatFlow provides calculations, not fatwas, and it is not financial, tax or legal advice. Please consult a qualified scholar for a personal ruling.

## Connect

You don't need a ZakatFlow account, and there is nothing to sign in to.

1. Open [ZakatFlow in Claude's directory](https://claude.ai/plugins/id/plugin_01VoPx3G3EB7cL4zMTcpqvmY?via=directory).
2. Connect it.
3. In a chat, turn on ZakatFlow from **+ > Connectors**.

If the page doesn't open, go to [**Customize > Connectors**](https://claude.ai/customize/connectors) and add a custom connector with this URL instead: `https://mcp.zakatflow.org/mcp`. It is the same server. If you already added it this way, you don't need to change anything.

ZakatFlow is an independent project. A directory listing is not an endorsement by Anthropic.

On Team and Enterprise plans, an Owner adds the connector for the organization first.

### Claude Code

```bash
claude mcp add --transport http --scope user zakatflow https://mcp.zakatflow.org/mcp
```

Run `/mcp` in Claude Code to check that it is connected. Claude Code shows results as text instead of cards.

### Claude API

Use the [MCP connector](https://platform.claude.com/docs/en/agents-and-tools/mcp-connector). ZakatFlow needs no token of its own.

```bash
curl https://api.anthropic.com/v1/messages \
  -H "x-api-key: $ANTHROPIC_API_KEY" \
  -H "anthropic-version: 2023-06-01" \
  -H "anthropic-beta: mcp-client-2025-11-20" \
  -H "content-type: application/json" \
  -d '{
    "model": "claude-sonnet-5-6",
    "max_tokens": 1024,
    "messages": [{
      "role": "user",
      "content": "Calculate my zakat on $25,000 cash and $40,000 in long-term index funds using the Hanafi method."
    }],
    "mcp_servers": [{
      "type": "url",
      "url": "https://mcp.zakatflow.org/mcp",
      "name": "zakatflow"
    }],
    "tools": [{
      "type": "mcp_toolset",
      "mcp_server_name": "zakatflow"
    }]
  }'
```

## Try it

- Calculate my zakat on $25,000 cash, $40,000 in long-term stocks and $3,000 in credit card debt due now using the Bradford methodology.
- Compare my zakat across Hanafi, Shafi'i and Bradford for $15,000 cash, $50,000 in long-term index funds and $5,000 in gold jewelry I wear.
- What is the nisab today for Hanafi and Shafi'i?
- How does the Maliki school treat jewelry and debts?
- Calculate my zakat in pounds on £20,000 cash and £10,000 in long-term shares using the UK method.
- Start a step-by-step zakat session. I have $20,000 in cash and $10,000 in gold coins.

## What you get back

Claude answers with a card. Select **Review inputs** to see each amount you gave and how much of it counted.

<img src="images/review-inputs.png" alt="Estimate card with Review inputs open: $25,000 cash counted in full, $12,000 of $40,000 in passive stocks counted, and $3,000 of debts deducted" width="480">

A comparison shows each methodology's amount and why they differ.

<img src="images/comparison.png" alt="Comparison card with $812.50 for Hanafi, $1,625.00 for Shafi'i and $875.00 for Bradford, followed by the reasons the estimates differ" width="480">

The amounts are examples. Metal prices change daily, so your nisab will differ. If your Claude app doesn't show cards, you get the same figures as text.

## What it can do

| Tool | What it does | Changes anything? |
| --- | --- | --- |
| `calculate_zakat` | Calculates zakat across cash, metals, investments, retirement accounts, real estate, business assets and debts. After a correction, also shows the earlier total, the difference and what changed | Adds an [anonymized usage record](#your-data) |
| `compare_madhabs` | Runs the same figures through 2 to 4 methodologies side by side | Adds an [anonymized usage record](#your-data) |
| `get_nisab_info` | Gives the nisab threshold for a methodology, in dollars or pounds | No |
| `get_market_prices` | Gives the gold and silver prices used for the nisab, with their date | No |
| `list_methodologies` | Lists the supported methodologies with their sources and their rules for worn jewelry, long-term investments, retirement accounts and debts | No |
| `get_agent_protocol` | Gives a methodology's rules for each asset and debt type, with the scholarly basis where one is recorded | No |
| `parse_blob_input` | Picks amounts in dollars or pounds out of notes you paste. Check them before you calculate | No |
| `create_report_link` | Creates a link to the full report on zakatflow.org | No |
| `view_legal` | Summarizes the privacy policy or terms | No |
| `start_session` | Starts a temporary step-by-step calculation | Creates a session that expires 30 minutes after the last change |
| `add_asset` | Adds, corrects, reclassifies, removes or skips an amount in that calculation, or finishes it | Updates the temporary session |

ZakatFlow can't move money, make donations or connect to your bank.

### Methodologies

ZakatFlow has nine methods:

- **Classical schools**: Hanafi, Shafi'i, Maliki and Hanbali
- **Scholars**: Sheikh Joe Bradford (the default), Dr. Yusuf Al-Qaradawi and Imam Tahir Anwar
- **Organizations**: AMJA, and a UK method that ZakatFlow wrote from guidance published by the National Zakat Foundation (NZF). NZF has not reviewed or endorsed it.

Each one uses its own nisab standard, gold or silver, unless you ask for the other. The rules are published at [zakatflow.org/methodology](https://zakatflow.org/methodology).

## Your data

- The amounts you give Claude are sent to ZakatFlow's server, processed in memory and discarded after the response. Step-by-step sessions stay in server memory and expire 30 minutes after the last change.
- When Claude makes an estimate or comparison, ZakatFlow saves an anonymized record for its usage statistics. The record holds your total assets rounded to the nearest $1,000, your Zakat due rounded to the nearest $100, the date and time, the fact that it came from Claude, and a one-way code that prevents double counting. It doesn't hold your exact amounts, your name or your conversation.
- The same estimate is counted once a day. If you change your amounts and calculate again, that can be counted as a new estimate.
- A saved record can't be traced back to you, so ZakatFlow can't look it up or remove it.
- A report link contains your figures, and anyone who has the link can see them, so share it with care. ZakatFlow doesn't store the report from the chat.
- Links are encrypted and open for 90 days. To stop one earlier, open it and choose **Turn off the link**.
- A report that you open on zakatflow.org stays in your browser, encrypted. It is added to your ZakatFlow account only if you save it.
- Don't enter account numbers, passwords or government IDs. ZakatFlow never needs them.

See the full [privacy policy](https://zakatflow.org/privacy) and [terms](https://zakatflow.org/terms).

## Troubleshooting

| What you see | What to do |
| --- | --- |
| Prices are marked out of date | The daily price update hasn't run. Check current gold and silver prices before relying on the nisab. |
| "Session not found" | The session expired. Claude can reuse the balances you already confirmed in the chat, or you can start a new one. |
| "Provisional subtotal" | Some categories are not answered or were skipped, or an amount may already be part of another balance. Answer the open question or ask Claude for the full estimate. |
| "This report link has expired" | Links open for 90 days. Ask Claude for a new one. |
| "This report link doesn't work" | It is an older link, or part of it is missing. Ask Claude for a new one, or open it from the card. |
| "Too many requests" | Wait a minute and try again. |
| An amount is rejected | Amounts must be zero or more, in US dollars or pounds, with one currency for each estimate. Enter debts as positive numbers. |
| Claude asks a question before it calculates | Some amounts are treated differently depending on the details. Say whether stocks are long-term or actively traded, whether gold is jewelry you wear or coins and bars, and which debts are due now. |
| Claude doesn't use ZakatFlow | Check that it is turned on in **+ > Connectors**, or ask for it by name. |

## Support

Email [privacy@vora.dev](mailto:privacy@vora.dev) or [open an issue](https://github.com/naheed/zakah/issues). Report security problems as described in [SECURITY.md](../SECURITY.md). Leave your own financial figures out of public issues.
