# ZakatFlow

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL%20v3-blue.svg)](LICENSE)
[![Website](https://img.shields.io/badge/Web-zakatflow.org-047652.svg)](https://zakatflow.org)
[![MCP server](https://img.shields.io/badge/MCP-mcp.zakatflow.org-047652.svg)](https://mcp.zakatflow.org)
[![ZMCS](https://img.shields.io/badge/ZMCS-v1.4.0-blue.svg)](apps/web/docs/ZMCS_SPECIFICATION.md)

ZakatFlow is a free, open-source Zakat calculator. You choose the scholar, organization or school that you follow, and enter what you own and owe. ZakatFlow shows how much Zakat is due and how each amount was counted.

It supports the methodologies below. The website has US, UK and Australian accounts, and AI assistants have US and UK accounts. You can use it on [zakatflow.org](https://zakatflow.org), or in an AI assistant such as Claude.

> ZakatFlow gives you calculations based on published scholarship, not fatwas, and not tax or legal advice. Please ask a qualified scholar about your own situation.

<img src="docs/images/web-report.png" alt="Report on the website: $3,225 of Zakat is due by Sheikh Joe Bradford's method, followed by a list of how much of each amount counts" width="640">

*The report of an example family. [Open the sample report (PDF)](apps/web/public/samples/sample-zakat-report.pdf).*

## Contents

- [Use it on the web](#use-it-on-the-web)
- [Use it in an AI assistant](#use-it-in-an-ai-assistant)
- [The methodologies](#the-methodologies)
- [Privacy](#privacy)
- [Run it on your computer](#run-it-on-your-computer)
- [Contribute](#contribute)
- [Documentation](#documentation)

## Use it on the web

Open [zakatflow.org](https://zakatflow.org). You don't need an account.

| 1. Tick what you have | 2. Enter your amounts | 3. See what is due, and why |
| :--- | :--- | :--- |
| ![A list of what people own, with cash, investments, retirement accounts, and gold and silver ticked](docs/images/web-choose.png) | ![The page for investments. Of $150,000 in long-term shares, $45,000 counts](docs/images/web-amounts.png) | ![The report on a phone: $3,225 of Zakat is due, with how each amount was counted](docs/images/web-report-phone.png) |

You can also:

- **Save time.** Enter a few totals for a quick estimate, upload a statement, or link a bank through Plaid.
- **Include what you own.** Cash, shares and funds, retirement accounts and pensions, 529 plans, gold and silver, crypto, property, business assets, trusts, and money owed to you.
- **See the reasons.** "Why?" explains each rule and links to its sources. If no published source settles a rule, it says that the rule is our reading.
- **Keep a record.** Download the report as a PDF or a CSV file, compare it with other methodologies, and track what you have given.

## Use it in an AI assistant

ZakatFlow has a free, public [MCP](https://modelcontextprotocol.io) server. The assistant reads your message, and ZakatFlow does the calculation, so the result matches the website. You don't need a ZakatFlow account.

| Assistant | How to connect |
| :--- | :--- |
| **Claude** | Open [ZakatFlow in Claude's directory](https://claude.ai/plugins/id/plugin_01VoPx3G3EB7cL4zMTcpqvmY?via=directory) and connect it. The [Claude guide](docs/claude-connector.md) has the steps, also for Claude Code and the API. |
| **ChatGPT** | Add `https://mcp.zakatflow.org/mcp` as a [custom MCP server](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). |
| **Gemini CLI, Cursor and other MCP clients** | Add `https://mcp.zakatflow.org/mcp` as a remote server (Streamable HTTP). |

Then ask in your own words:

- "Calculate my Zakat on $25,000 cash, $40,000 in index funds and $3,000 in credit card debt, using the Bradford methodology."
- "Compare Hanafi, Shafi'i and Bradford for $15,000 cash, $50,000 in ETFs and $5,000 in gold jewelry that I wear."
- "What is the nisab today in pounds, by the UK methodology?"
- "Start a step-by-step Zakat session."

Claude and ChatGPT show the result as a card. Other clients show the same amounts as text.

| One estimate | Several methodologies |
| :--- | :--- |
| ![Estimate card showing $850.00 due under Sheikh Joe Bradford, with $12,000 of $40,000 in passive stocks counted](docs/images/estimate.png) | ![Comparison card showing $812.50 for Hanafi, $1,625.00 for Shafi'i and $875.00 for Bradford, with the reasons they differ](docs/images/comparison.png) |

*Example amounts, not real balances.*

The server has 11 tools. The [MCP server guide](apps/mcp-server/README.md) describes them, and explains how to run the server yourself.

## The methodologies

Some methodologies follow one scholar, some follow an organization, and some follow the general position of a classical school. The [Methodology page](https://zakatflow.org/methodology) shows the rules of each one, with their reasons and sources, and the four questions on which they differ most.

| Methodology | Preset ID | Default Nisab | Personal Jewelry | Passive Stocks | Traditional Retirement | Debt Approach | Follows |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Sheikh Joe Bradford** *(Default)* | `bradford` | Silver (595g) | Zakatable | 30% proxy | Exempt <59½; 1st-year net-of-tax; 30% thereafter | Current due only | Scholar |
| **AMJA** *(from its fatwas and [2019 recommendations](https://www.amjaonline.org/declaration-articles/recommendations-of-the-16-th-annual-imams-conference-on-contemporary-financial-issues-real-estate-and-retirement-accounts))* | `amja` | Gold (85g) | Exempt | Dividends only (`0%`) † | Net accessible | Current due only | Organization |
| **Imam Tahir Anwar** | `tahir_anwar` | Silver (612.36g) † | Zakatable | 100% market † | Full vested balance † | This month's payments † | Scholar |
| **Dr. Yusuf Al-Qaradawi** | `qaradawi` | Gold (85g) | Exempt *(paying recommended)* | 30% proxy † *(10% on net rental income)* | Net accessible † | 12 months of loan payments † | Scholar |
| **Hanafi** | `hanafi` | Silver (612.36g) ‡ | Zakatable | 25% proxy † | Full vested balance | 12 months of loan payments | School |
| **Shafi'i** | `shafii` | Gold (85g) | Exempt | 100% market | Full vested balance | No deduction | School |
| **Maliki** | `maliki` | Gold (85g) | Exempt | Once, when sold | Net accessible † | 12 months of loan payments † | School |
| **Hanbali** | `hanbali` | Silver (595g) | Exempt | 30% proxy † | Net accessible † | 12 months of loan payments † | School |
| **UK, based on NZF's published guidance** | `uk_nzf` | Silver (612.36g) ‡ | Zakatable | 25% proxy | Share of the fund: 15% to 100% by fund type | 12 months of loan payments, only in hardship | Organization |
| **Australia, based on NZF Australia's published guidance** *(website only)* | `nzf_australia` | Silver (595g) | Zakatable | Dividends only (`0%`) | Nothing while it is locked, then the full balance † | Current due only | Organization |

† All or part of this rule is ZakatFlow's reading, not a published ruling of that scholar, organization or school.

‡ If gold is all the wealth that you have, the gold Nisab (87.48g) applies.

The table covers the main differences. Bonds and funds that hold gold count in full in every methodology. Real estate funds (REITs) and 529 plans can have rules of their own, which the Methodology page shows.

**No scholar or organization has checked its own methodology here yet.** The UK methodology is ZakatFlow's reading of [NZF's published guidance](https://nzf.org.uk/zakat-calculator/). NZF has not reviewed or endorsed it. The Australian methodology is ZakatFlow's reading of [NZF Australia's published guidance](https://www.nzf.org.au/), which NZF Australia has not reviewed or endorsed either. If you are a scholar, or represent an Islamic body, please [help us check the rules](apps/web/docs/CONTRIBUTING_METHODOLOGY.md#scholar-audit-process).

### Rules are data, not code

Each methodology is one JSON file in [`packages/core/src/config/methods/`](packages/core/src/config/methods/). The files follow an open format, the [Zakat Methodology Configuration Standard (ZMCS)](apps/web/docs/ZMCS_SPECIFICATION.md). A scholar can read a file and check it without knowing how to program, and a new methodology needs no change to the calculator.

## Privacy

- **On the website:** The calculation happens in your browser. What you save is encrypted there first, with AES-256-GCM.
- **In your account:** This is for reports, accounts, bank data and donations. We keep the key for you, so they open on any device. In Settings, you can choose to hold the key yourself, with a 12-word recovery phrase.
- **Uploaded statements:** Google Gemini reads the file. We don't keep it. Google keeps it for 55 days to detect misuse.
- **In an AI assistant:** The server calculates in memory and doesn't save your exact amounts. For each estimate or comparison, it saves an anonymized usage record with rounded totals. A step-by-step session ends 30 minutes after the last change.
- **Report links from an assistant:** The link holds your amounts, encrypted. Anyone who has it can open the report for 90 days, or until someone turns it off.

The [privacy policy](https://zakatflow.org/privacy) has the details. To report a security problem, see [SECURITY.md](SECURITY.md).

## Run it on your computer

You need Node.js 22.12 or later.

```bash
git clone https://github.com/naheed/zakah.git
cd zakah
npm install
npm run build --workspace=packages/core   # the calculator, which the other packages use
npm run dev                               # the website
```

Signing in, statement reading and bank links need a Supabase project of your own. See [Getting started](CONTRIBUTING.md#getting-started).

To run the MCP server at `http://localhost:3001/mcp`, with its cards:

```bash
npm run build --workspace=apps/chatgpt-widget
npm run dev --workspace=apps/mcp-server
```

Before you open a pull request, run the tests and the production build from the root of the repository:

```bash
npm test
npm run build
```

### What is in the repository

| Folder | Contents |
| :--- | :--- |
| [`packages/core`](packages/core) | The calculator, the methodologies and the country files |
| [`apps/web`](apps/web) | The website, with its database and Edge Functions in `apps/web/supabase` |
| [`apps/mcp-server`](apps/mcp-server) | The MCP server for AI assistants, and tests of conversations with them |
| [`apps/chatgpt-widget`](apps/chatgpt-widget) | The cards that Claude and ChatGPT show |
| [`apps/openai-plugin`](apps/openai-plugin) | The package for ChatGPT's plugin directory |
| [`docs`](docs) | Product and architecture documents |
| [`.agents`](.agents) | Writing skill and logs for AI agents that work on this repository |

The website is built from the root of the repository with `npm run build`. The MCP server is deployed from the `production` branch, as described in [Releasing the MCP server](docs/architecture/MCP_RELEASES.md).

## Contribute

Everyone can help. You don't need to write code.

- **Something is wrong or confusing:** [Open an issue](https://github.com/naheed/zakah/issues). A clear description is enough.
- **You know fiqh:** Check a methodology against its sources, or propose a new one. Start with [Contributing a methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md), or write to [naheed@vora.dev](mailto:naheed@vora.dev).
- **You write code or documentation:** Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Documentation

**Rules and scholarship**

- [ZMCS specification](apps/web/docs/ZMCS_SPECIFICATION.md): every field of a methodology file
- [Zakat jurisprudence](apps/web/docs/ZAKAT_JURISPRUDENCE.md): the scholarship behind the rules, and the questions still open
- [Contributing a methodology](apps/web/docs/CONTRIBUTING_METHODOLOGY.md): how to add and check one

**Product**

- [Product strategy](docs/PRODUCT_STRATEGY.md): who ZakatFlow is for, its principles, and what it won't do
- [Product requirements](docs/PRDs/ZAKATFLOW_PRD.md): the overview, with links to the website, AI assistants, ZMCS and evaluation

**Architecture**

- [System design](apps/web/docs/architecture/system-design.md) and [engineering design](apps/web/docs/ENGINEERING_DESIGN.md): how the parts fit together
- [Platform principles](docs/architecture/PLATFORM_PRINCIPLES.md): how to add a methodology or a country without changing code
- [ZMCS](docs/architecture/ZMCS.md), [comparing methods](docs/architecture/COMPUTE_PIPELINE.md) and [reports and exports](docs/architecture/PRESENTATION_DATA.md)
- [MCP server](docs/architecture/MCP_SERVER.md), [chat cards](docs/architecture/CHATGPT_APPS_SDK.md) and [step-by-step sessions](docs/architecture/GUIDED_SESSIONS.md)
- [Security and data privacy](apps/web/docs/SECURITY.md) and [encryption of saved data](apps/web/docs/PLAID_USER_KEY_ENCRYPTION.md)
- [Metrics plan](docs/METRICS_PLAN.md) and [metric dictionary](docs/analytics/METRIC_DICTIONARY.md)

**For AI agents and writers**

- [CONTEXT.md](CONTEXT.md), [AGENTS.md](AGENTS.md) and the [writing skill](.agents/skills/zakatflow-technical-writing/SKILL.md)

What changed is in the [changelog](CHANGELOG.md).

## License

ZakatFlow is licensed under the [GNU Affero General Public License v3.0](LICENSE). You can use, change and share it. If you run a changed version as a service, you must share its source code under the same license.
