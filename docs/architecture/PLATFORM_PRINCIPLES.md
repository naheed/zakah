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
| Country | Currency, account types, legal ages, default tax and penalty rates, local wording, the suggested method | A law or product changes |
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

## Not there yet

Methods are JSON files in `packages/core/src/config/methods/`, and `releases.json` next to that folder says which product offers them. Country and language files don't exist yet. Until they do:

- Legal ages and penalty rates stay in the method configs (`penalty_free_age`, `separation_age`, `penalty_rate`).
- Saved reports don't record a config version.
- The interview scripts in `packages/core/src/config/agent/` repeat some rules by hand.
- A product's tool descriptions in `apps/mcp-server` name some methods, because the app stores review that text.

Next come country files, a trial with one new method and one new country, then languages. Country files change no Zakat amount.

See [ZMCS architecture](ZMCS.md) for how the engine reads a method.
