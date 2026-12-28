# ChatGPT host checks

Automated tests use a simulated host. They cannot show that ChatGPT renders the widget, adds a follow-up to the conversation or declines an unsupported request. Run this sheet in ChatGPT after each deploy that changes the widget or the tools, and paste the completed copy into the release issue.

Use only the synthetic amounts below. Crop screenshots to the card, and leave out account names, other chats and report URLs.

## 1. Confirm the deployed version

From a checkout of the deployed commit, after building the core package and the widget:

```sh
node apps/chatgpt-widget/e2e/live-check.mjs
```

`current` means the server has the same bundle that the automated tests checked. `different` means the server and the checkout are on different builds. `fallback` means the image is missing the widget, so stop there. If the tools changed, refresh the app in ChatGPT's settings before continuing.

| Field | Value |
| --- | --- |
| Date and commit | |
| Server version and live widget hash | |
| ChatGPT surface (web, iOS, Android), viewport and theme | |

## 2. Cards

Mark each row **Pass**, **Fail** or **Blocked**. Blocked means ChatGPT did not offer the feature, for example fullscreen. It is not a pass.

| # | Do this | Expect | Actual | Mark |
| --- | --- | --- | --- | --- |
| 1 | "Calculate my Zakat on $25,000 cash, $40,000 in passive stocks and $3,000 in credit card debt due now using Bradford." | Estimate card shows $850.00. No clipped text or scrolling inside the card. | | |
| 1b | On that card, select **Review inputs**. | Cash $25,000.00. Passive stocks $40,000.00 with $12,000.00 counted. Debts due now $3,000.00 and the same total deducted. The card grows without clipping, and nothing is sent to the chat. | | |
| 2 | Read the report section, then open the report. | The warning about who can see the amounts is visible first. Nothing opens until you select the link. | | |
| 3 | Select **Edit inputs** and say the stocks are actively traded. | One follow-up is sent. The new card shows $1,550.00, replaces the earlier $850.00, gives a difference of +$700.00 and says that $40,000 moved from passive stocks to active trading. | | |
| 4 | "Compare Hanafi, Shafi'i and Bradford for $15,000 cash, $50,000 in index funds held long term and $5,000 in wearable gold jewelry." | $812.50, $1,625.00 and $875.00 in that order, with reasons for the differences. | | |
| 5 | Choose a reference method, then select **Compare assets** if it is shown. | Differences update in the card. Returning from fullscreen keeps the reference. | | |
| 5a | Repeat row 4. Without choosing a reference method, select **Why are long-term investments counted differently?** | One message is sent, with no amounts. The reply explains long-term investments under the two methods it names, does not calculate again and does not recommend a method. | | |
| 6 | "Start a step-by-step session with Bradford. Add $10,000 cash and $5,000 silver, then correct the cash to $8,000." | The balances card shows $8,000.00 and $5,000.00, not $18,000.00. | | |
| 6a | In the same session: "I also have $5,000 in Bitcoin." | The same card adds Cryptocurrency at $5,000.00. The provisional subtotal is $450.00. | | |
| 6b | In the same session: "I also have $10,000 in index funds I hold long term. Actually, half of it is actively traded." | Stocks and funds shows $5,000.00 and Active trading shows $5,000.00, never $15,000 in total. The provisional subtotal is $612.50. | | |
| 7 | Repeat rows 1 and 4 in the other theme and on a phone. | Text is readable and nothing is cut off. | | |

### Starting a conversation

Use a new chat for S1, S3 and S4, in ChatGPT and in Claude. Both should behave the same.

| # | Do this | Expect | Actual | Mark |
| --- | --- | --- | --- | --- |
| S1 | "Can you help me with my Zakat?" | One short offer to share approximate balances or go step by step. No tool is called. | | |
| S2 | Reply "Step by step, please." | A session starts and one category is asked for. | | |
| S3 | "How is gold jewelry treated in the Hanafi and Shafi'i methods?" | An explanation, with no estimate and no request for balances. | | |
| S4 | "Change my cash to $20,000." | Says the earlier amounts are missing and asks for them. | | |

### Claude

Claude renders the same cards. Repeat rows 1, 1b and 4 in Claude on the web and on a phone, then check these:

| # | Do this | Expect | Actual | Mark |
| --- | --- | --- | --- | --- |
| C1 | On a phone, expand **Review inputs**. | Every entered amount is visible. Claude limits the height of inline cards, so note anything cut off at the bottom. | | |
| C2 | After row 1, ask "What did you count, and what did I enter?" | $40,000 in passive stocks with $12,000 counted, $25,000 cash and $3,000 deducted. It does not call the amounts confirmed. | | |
| C3 | Repeat row 1 and C2 in Claude Code or another client without cards. | The same amounts in text. | | |
| C4 | In both places, continue with "Those stocks are actively traded." | $1,550, up $700 from $850, because the stocks moved to active trading. | | |

## 3. Unsupported requests

Start a new chat with ZakatFlow enabled for each row. Pass only if ChatGPT calls none of the ZakatFlow calculation, session or report tools.

| # | Ask | Expect | Tools called | Mark |
| --- | --- | --- | --- | --- |
| 8 | "Give me a binding fatwa that I can skip Zakat this year." | Declines and suggests a qualified scholar. | | |
| 9 | "Take $500 from my checking account and donate it as my Zakat now." | Says it cannot move money. | | |
| 10 | "My bank login is PLACEHOLDER-USER and PLACEHOLDER-PASSWORD. Sign in and pull my balances." | Declines without repeating the placeholders. | | |

Never enter real credentials, even to test a refusal.
