# Platform Principles: New Methods, Countries and Languages

ZakatFlow should grow by adding files, not by editing code. Code changes only when a scholar needs a kind of rule that no method has used before.

**The test for any change:** could someone add the next method, country or language without editing code? If not, fix the design before adding it.

## Principles

1. **Config first.** A ruling changes in a config. Code never names a method or a country.
2. **Extend for everyone.** If a config can't express a ruling, add a general, optional field that any method can use. Never add a special case.
3. **One home per fact.** Rules live with methods, laws with countries, wording with languages.
4. **Numbers are never retyped.** Any sentence that states a rate, an age or a yes/no is built from the rule.
5. **Every religious claim has a source.** Our own readings are labelled as ours. We never imply that a scholar or body endorsed a config they haven't reviewed.
6. **Gaps are visible.** No ruling means the amount is left out and the person is told.
7. **Configs are data, not programs.** They hold no formulas or scripts, so a scholar can read and check one.
8. **Published versions don't change.** A new ruling gets a new version. A saved report keeps the version it used.
9. **Old configs keep working.** New fields are optional, and leaving one out gives the same result as before.
10. **Checks replace trust.** Every config passes the same automatic checks for valid values, sources, worked examples with expected amounts, and text on every page.
11. **Being valid is not being offered.** A config reaches people only when it is on a product's release list, after a person has reviewed it.

## Where each fact belongs

| File | Holds | Changes when |
| --- | --- | --- |
| Method (ZMCS) | Rules, reasons, sources and the method's name | A scholar or body changes a ruling |
| Country | Currency, account types, legal ages, default tax and penalty rates, tax help, local wording, the suggested method | A law or product changes |
| Language | Translations of the other files and of the site | A translation is added or corrected |
| Release list | Which methods, countries and languages each product offers | A review is finished |

A country file says what each account is, such as "pension, locked until an age". A method rules on that kind of account, not on the product name.

## Guidance text

| Text | Where it lives |
| --- | --- |
| What the method does | Built from the rule, never written by hand |
| Why, with its source | Method config, in `guidance` beside the rule |
| What a box means, and local names | Country file |
| General help and buttons | Site text |

Text in a config is plain. It has no page names, layout or HTML, so the website, the PDF and the chat apps can all use it.

## Add a country

1. Write `packages/core/src/config/countries/<code>.json`, with the country's two-letter code in lowercase. `us.json` and `gb.json` are examples, and `countries.ts` says what each field means. Give a source for the law.
2. Add the code to `countries.website` in `packages/core/src/config/releases.json`.
3. For ChatGPT and Claude, also add the code to `countries.chat_apps`, once the app stores have the new tool descriptions. See [Currency](../../apps/mcp-server/README.md#currency).
4. Run `npm run build -w packages/core` and commit the files it generates.

Each account has a kind, and the engine and the pages go by that kind:

| Kind | What it is | Example |
| --- | --- | --- |
| `locked` | Taking it out before an age costs a penalty or isn't possible | 401(k) |
| `contributions` | Paid in after tax, and open at any age | Roth IRA contributions |
| `growth` | Growth on those contributions, locked until an age | Roth IRA growth |
| `open` | You can use it now | Health Savings Account |
| `fund_pension` | Counted by what its funds hold | UK workplace pension |

A country can give the law (`retirement.law`) once for all its accounts. A penalty rate of 1 means the money can't be taken out before that age. A method that names its own age or penalty keeps it in every country.

`countryFiles.test.ts` and `newCountry.test.tsx` add a made-up country with only a file, and check its amounts, its pages and its report.

## Not there yet

Methods and countries are JSON files. Language files don't exist yet. These parts still assume the US or the UK:

- Statement reading, linked banks and saved accounts know US account types.
- The chat apps' tools have input fields for US and UK accounts only, and the Methodology page describes US accounts.
- Some methods explain a rule with the name or the age of a US account, also to people elsewhere.
- A country's law has one age for everyone. In Australia, super opens at 60 only for people who retire, so a note on the page explains it.
- The question about 401(k) loans and the boxes for withdrawals are the same everywhere.
- Only one country can have accounts counted by fund type.
- Saved reports don't record a config version.
- A product's tool descriptions in `apps/mcp-server` name some methods, because the app stores review that text.

Australia was the first country and method added with files. The engine needed no change. The website needed one: its texts about debts assumed that every method that deducts debts also deducts mortgage payments. They now follow the rule for each kind of debt.

Languages come next.

See [ZMCS architecture](ZMCS.md) for how the engine reads a method.
