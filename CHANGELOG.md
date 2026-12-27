# Changelog

All notable changes to this project will be documented in this file.

## [Fill in from statements or a bank] - 2026-12-26

### Added
- **One place to fill in amounts**: The first page, the quick estimate and every page with amounts now offer the same choices: read statements, link a bank, or use an account you saved. On the first page, this also ticks the topics that it found amounts for.
- **Several statements at once**: Choose more than one file. You check them one after the other.
- **Bank linking in the calculator**: It was only on the Accounts page. It asks for either a bank or a brokerage, so that more of them can be found.

### Changed
- **Banks are read once**: We read the balances of a bank you link and then disconnect, so we no longer keep access to it. Banks linked earlier are not changed.
- **Checking what we read**: The amounts show as a short list. Open a line to change it. Lines that we are not sure about are already open.

## [Statements count once] - 2026-12-26

### Fixed
- **Same statement twice**: Reading a statement again, or using the saved account made from it, replaces its amounts instead of adding them a second time.
- **Removing a statement**: Its amounts now come off the total. Amounts you typed yourself stay. Opening a saved report starts with an empty list of statements.
- **Saved accounts**: An account is saved as the kind you confirmed, so an IRA no longer becomes a 401(k). Corrections to a statement that was already saved are kept, and its last four digits are saved, so that two accounts with the same name stay apart.
- **Statement date**: You can check the date. If none was found, we ask for it instead of using today's, and we warn when a statement is more than 3 months old.
- **Files that can't be read**: The page shows the reason. Files up to 10 MB now work.
- **Privacy**: What was read from a statement is no longer printed to the browser's console.

## [Website: published text sizes, and weights typed early] - 2026-12-26

### Fixed
- **Text sizes on the published site**: The site was published with older style settings, so titles and amounts were smaller than designed. The published site and the tests now use the same settings.
- **Gold and silver by weight**: If you typed a weight before the day's prices had loaded, its value kept the approximate price. It now changes to the day's price.

## [What counts and what is taken off] - 2026-12-26

### Changed
- **How it was worked out**: The result and the PDF now show two groups, what counts and what is taken off, each with a total. Debts were in one list with the amounts that count and had a minus sign, so they looked like negative values. No amount changes.

## [Why the result is $0] - 2026-12-26

### Added
- **Conditions on debts**: The comparison, the result, the PDF and the spreadsheet now say what must be true for the debts that a method takes off. With Maliki, only what your belongings beyond your needs can't cover is taken off. With the UK method, paying Zakat would make loan payments hard to afford. The interest in a loan payment doesn't count with the UK and Al-Qaradawi methods.
- **ZMCS v1.3.0**: Optional `loans_only_in_hardship` and `exclude_loan_interest` for personal debts. These two change no amount.

### Changed
- **Living costs, Al-Qaradawi**: The method takes off one month of living costs instead of 12, so some totals are higher. We found no source for 12 months of future costs. *Fiqh al-Zakah* exempts basic living costs from a year's salary, not from savings.

### Fixed
- **$0 results**: When debts and costs use up the wealth that counts, the result and the PDF say so.
- **Hanbali source**: The config now names the source for deducting only the coming year of a long-term loan, and says that this limit is contemporary.

## [Reasons come from the method configs] - 2026-12-26

### Changed
- **"Why?" in the calculator**: The reason for your method's rule now comes from its ZMCS config, with links to the sources. Where we have no published source, it says that this is our reading.
- **Methodology page**: The reason in plain words comes first, then the details and the evidence.

### Added
- **ZMCS v1.3.0**: Optional `guidance` for each section, with `why`, `sources` and `basis`. A config that calls a reason published must name a source. A new method now needs no text in the website's code. No Zakat amount changes.

### Fixed
- **AMJA's source**: The link opened a fatwa about medical care. It now opens the fatwa on 401(k) plans and shares.

## [Full 401(k) balance for Hanafi and Shafi'i, and corrected sources] - 2026-12-26

### Changed
- **401(k) and IRA, Hanafi and Shafi'i**: The full vested balance now counts at any age. Taxes and the early withdrawal penalty were deducted before, so totals with a retirement account are higher. For example, $100,000 in a 401(k) under 59½ with a 25% tax rate goes from $1,625 to $2,500. SeekersGuidance and Mufti Ebrahim Desai count the full balance. The other methods don't change. 529 plans still count at what you could withdraw.
- **Chat apps**: The note about being under 59½ now appears only for methods where age changes the amount.

### Fixed
- **Sources**: Checked the citations of every method. Quotations and pages that we couldn't find are now paraphrased or say where they are cited, and rules without a published ruling say that they are ZakatFlow's reading. This changes no amount.
- **30% share of long-term investments**: The figure comes from a market survey that Sheikh Joe Bradford reports. AAOIFI Shariah Standard 35 only allows an estimate.
- **Al-Qaradawi**: The page that was cited for retirement accounts gives the answers of two other scholars. His rules for these accounts, for the 30% share and for the 12-month limit on loans are now marked as ZakatFlow's reading.

## [Terms: indemnification] - 2026-12-26

### Fixed
- **Terms of Service, section 11**: "Indemnification" had a heading but no text. It now says when you cover claims that others make because of how you used the Service, and when you don't.

## [Sums in amount boxes] - 2026-12-26

### Security
- **Removed `expr-eval`**: The library that worked out sums typed into an amount box has known security holes and no fixed version. A small reader for `+ - * /` and brackets replaces it. Results are the same.

## [Website: reading, sign-in and sharing pages] - 2026-12-26

### Added
- **What each method does**: The Methodology page starts with your method in plain words, for each kind of asset and for debts. "Why?" gives the reason and the source. You can compare it with a second method, and the address keeps your choice. All of it is read from the ZMCS configs.
- **The example family by every method**: The Methodology page lists the Zakat of the same family by each of the nine methods.

### Changed
- **One layout for every page to read**: Methodology, Jurisprudence, ZMCS, Privacy, Terms, About and What's new share one narrow column, one list of sections and plain text without decoration.
- **About**: Shorter, and it names every method.
- **Sign in, signed out, deleted account and unknown address**: One message and one main button each.
- **Where your data is kept**: The questions about it use the same words as Settings: "We keep the key for you" or "Only you hold the key".
- **Share**: Your link comes first, then the ways to send it.

### Fixed
- **Claims about encryption**: Some texts said that nobody but you can ever read what you save. That is only true if you hold the key yourself, and the texts now say so.
- **Accessibility**: Every page has one main area, one title and headings in order, and the checks now test it.
- **Caps on debts in the report**: If a method limits what debts take off, the rows now add up to the total.

## [Sourced rulings for repaid debts, leaving a job at 55 and 529 plans] - 2026-12-26

### Changed
- **Repaid bad debt, Hanbali**: Zakat is due for every year it was owed, the view that *Al-Insaf* calls the correct one of the school. The calculator counted one year. It now asks how many years the debt was owed, as it does for Shafi'i.

### Added
- **Leaving an employer at 55 or later**: Its 401(k) or 403(b) no longer has the 10% penalty, so the website asks about it. Sheikh Joe Bradford's method counts that plan from then. Methods that deduct the penalty stop deducting it. IRAs are not affected. If only part of the balance is from that employer, only that part changes.
- **529 plans**: The Methodology page gives the rulings of AMJA and Sheikh Joe Bradford, and says where we found none.
- **ZMCS v1.3.0**: Optional fields `retirement.separation_age` and `education_savings`.
- **Platform principles**: `docs/architecture/PLATFORM_PRINCIPLES.md` says how ZakatFlow adds methods, countries and languages.

## [A clearer logo] - 2026-12-26

### Changed
- **Logo**: The ZF is redrawn in the site's green with solid colors, next to the name in Work Sans. It replaces the green-to-blue version on the website, tab and phone icons, PDF report, demo video, and the ChatGPT and Claude listing images. On a dark page it has its own colors.
- **Header**: The name is large enough to read. Where a page's button needs the room, the header shows only the ZF.

### Fixed
- **Link previews**: Links to zakatflow.org show a picture again. The address in the page led to a missing file.

## [Website: home, reports, donations, accounts and settings] - 2026-12-26

### Added
- **Change or delete a donation**: Click it in the list. The Edit button did nothing before.
- **Total of your accounts** at the top of Accounts.

### Changed
- **Home**: It starts with what is left to give, then your reports, donations and accounts. A new calculation is always one click away.
- **Donations**: One button adds a donation. The page says when the Zakat is due. A newer calculation is offered as a line on the page instead of a pop-up.
- **Reports**: What others shared with you is on the same page as your own reports, instead of behind a tab.
- **Add an account**: Linking a bank comes first. Each way has its own address, so Back returns to the choice.
- **Checking a statement**: Each amount has its own block that fits a phone, and is marked if AI was not sure.
- **Settings**: Four groups in plain words. Your method, your nisab and your spouse are set on the page itself.

### Fixed
- **First visit to Donations**: It could start the Zakat year on two different dates. It is now one year that ends today, because the Zakat is due once you have worked it out.
- **Zakat year in Settings**: The date you chose was not saved.
- **Hijri dates**: A Zakat year that you count in the Hijri calendar now ends after a Hijri year, not a Gregorian one.
- **Starting the next year**: It no longer brings back the amount you just finished giving.
- **Receipts**: If AI can't read a receipt, the page says so. It no longer guesses which group a donation is for from the name of the organization.

## [Website: a shorter result and report] - 2026-12-26

### Added
- **Compare methods on the result**: One tap shows what each method would give for the same amounts. Choosing another method changes the report.
- **What to do next**: The result says how much to give, when to count again and where the report is kept.
- **Share page**: Sharing ZakatFlow has its own page instead of a panel on the result.

### Changed
- **One list from amounts to Zakat**: Every amount and debt has one row with how much of it counted and why. It replaces the tables, the summary and the separate notes.
- **PDF**: The same list on white paper, usually one page, and less than a tenth of the earlier file size.
- **Give feedback** is in the footer of every page instead of a survey on the result.

### Fixed
- **Reports on a phone**: Debts no longer overlap in the table, and every amount has a label.
- **Rounding**: The amount could be $1 lower on the page than in the PDF.

## [Website: a shorter calculator that explains itself] - 2026-12-26

### Changed
- **Start**: The first page asks what you have, and only those pages follow. Someone with only cash gets to the result in 4 taps. Country, method, and whether you count for yourself or with your spouse are on the same page, under Change.
- **Guidance**: Each page says in one sentence what your method does. "Why?" next to a sentence or a box opens the ruling of your method and what is true for every method. The other methods are one link away.
- **Running total**: The bar at the bottom shows what counts so far. An amount that counts in part shows how much of it counts.
- **Amounts your method ignores**: The calculator no longer asks for them. You can still enter them to compare methods.
- **Before the result**: The last page lists what you did not tick, so that nothing is forgotten.
- **Statements**: Each page can read a statement and puts the amounts on the pages they belong to. Statements are read one at a time. The separate page that took several at once is gone.
- **Moving around**: "2 of 5" opens the list of pages. Swiping no longer changes the page, because it was easy to do by accident.

### Fixed
- **Sources of rulings**: The calculator said one thing and its longer text another about an old debt that is repaid. It now shows what your method says, and that the calculator counts one year. A quotation that we could not find in Dr. Al-Qaradawi's work and a wrong book reference are gone. The 30% share of long-term investments names its real source.
- **Nisab during the year**: The guidance now says what your method rules when your wealth drops below the nisab for a while.
- **Rent with the Al-Qaradawi method**: The page told people to leave out rent they had entered as cash, which takes 2.5% instead of the 10% of this method. It now says to enter the rent there and take it out of the cash.
- **Rulings that follow the documents**: Where the calculator, the Methodology page and our documents differed, the text now follows the documents. This covers Maliki debts, the debts of a business, 529 plans, tokens you only use, and property you haven't decided about. The Methodology page now also covers a dip below the nisab, repaid bad debts, and the retirement rules of Imam Tahir Anwar and NZF.
- **Rulings come from the ZMCS config**: The guidance in the calculator no longer checks which method you chose. It reads the method's config, which can now also say what a drop below the nisab does, whether undecided property counts, whether debts are first set against surplus belongings, and what the list of methods says.
- **iPhone**: After choosing a page from the list of pages, the calculator scrolls again.
- **Landing page menu**: It no longer runs off the side of narrow phones and tablets.

## [Every rule in the methodology config] - 2026-12-26

### Changed
- **ZMCS v1.3.0**: Rules that the calculation code held itself are now optional fields of a methodology, such as the age when the early withdrawal penalty ends. No built-in method calculates a different amount.
- **One Bradford config**: The fallback methodology is now the Sheikh Joe Bradford preset itself, not a second copy of it.

### Fixed
- **Report**: Some categories said "100%" where the method leaves part of them out: liquidity pools and undeveloped land for Sheikh Joe Bradford, loans not yet repaid for Maliki, and unpaid invoices for services for the UK method. The amounts were right.
- **Methodology page**: The nisab weights include the heavier ones that the Hanafi, Imam Tahir Anwar and UK methods use.
- **Custom configs**: A cap on debts is now applied. Student loans follow the general debt rule when a config has no rule for each debt.

## [Roth earnings after 59½] - 2026-12-26

### Fixed
- **Roth IRA earnings**: From 59½, the Hanafi, Shafi'i, Maliki, Hanbali, AMJA and Al-Qaradawi methods count them in full. They used to deduct 25% for income tax, but these withdrawals are tax-free. The calculator assumes that the first Roth IRA is at least 5 years old, and says so. Under 59½ nothing changes.

## [Website: one look and one menu] - 2026-12-26

### Changed
- **Menu**: Every page has the same menu, with or without an account: Calculate, Reports, Donations, Accounts and Settings. On a phone it is under Menu. Saved Calculations is now called Reports, and My Assets is called Accounts.
- **Look**: One font, five text sizes, two weights, one corner size and one green. Amber is for warnings and red for errors. Shadows, gradients and the colored progress bar are gone.
- **Where data is kept**: The lock in the calculator says "On this device" or "In your account".
- **Invite page**: It says what ZakatFlow does and has one button. The animated demo, which showed a method that ZakatFlow does not have, is gone.

### Fixed
- **Signed-out page**: Two lines of text no longer overlap at the bottom of a phone.
- **Boxes**: The border of every box that people type in is dark enough to see.

## [Website: guidance matches the chosen method] - 2026-12-26

### Fixed
- **Land held as an investment**: The Maliki, Hanbali, AMJA and Imam Tahir Anwar methods showed Sheikh Joe Bradford's rule, that it is exempt each year. These methods count it, and the guidance now says so. It also says so for Hanafi, Shafi'i and Al-Qaradawi, where it was left out.
- **Crypto**: The AMJA, Al-Qaradawi and Imam Tahir Anwar methods showed Sheikh Joe Bradford's rule for liquidity pools. They count these in full.
- **Maliki method**: The guidance said that Zakat on long-term shares, crypto and goods held for sale may wait until a sale. It is due in full every year, as the calculator already counted.

## [Website: start from a new account] - 2026-12-26

### Fixed
- **New accounts could not start a calculation**: Someone who signed in before calculating saw a home page with no way to calculate. It now has a "Start Calculating" button. Sharing and community totals come after the person's own reports and accounts.

## [Website: no recovery phrase needed on one device] - 2026-12-26

### Added
- **Optional recovery phrase**: People whose data stays on their device can make a 12-word phrase in Settings. It opens the data if the browser loses its key. It can't bring back data after the browser is cleared.

### Changed
- **Saved pages without an account**: Saved Calculations, Assets and Donations open right away and keep data on this device. Nobody has to choose storage or write down 12 words first.
- **After signing in**: People still choose between this device and their account. "This Device Only" no longer asks for a phrase and keeps what is already saved there. Nothing is sent to the account before the choice.
- **Privacy policy**: It says that the key stays in the browser once a saved page has been opened.

### Fixed
- **Calculation lost on reload**: Reloading the page erased the calculation of anyone who had set up storage.

## [MCP server 1.5.0] - 2026-12-26

These corrections apply to the website too.

### Added
- **Years a repaid debt was owed**: `calculate_zakat` and `compare_madhabs` accept `bad_debt_years`. Without it, one year is counted and the result says so for the Shafi'i method.

### Fixed
- **Student loans, Maliki and Al-Qaradawi**: The next 12 monthly payments are deducted, as both methods do for other installments. Before, only one was.
- **A repaid bad debt, Shafi'i**: Zakat is due for every year the debt was owed, in the stronger view of the school. Each year counts what is left after the Zakat of the year before, and only while the wealth is above the nisab. Before, only one year counted.

## [Website: simpler landing page] - 2026-12-26

### Changed
- **Landing page**: It says in plain words what the calculator does, how to add amounts, which methods and assets it covers, and where amounts are kept. Decoration, repeated buttons and repeated totals are gone.
- **Example**: The chart shows the Ahmed family from the methodology page, calculated by the same engine as every report, instead of made-up numbers.

### Fixed
- **Claims that were not true for everyone**: The page promised "Zero-Knowledge Encryption", which only applies with a recovery phrase, and listed eight methods instead of nine.
- **Chart on phones**: The flow chart was squeezed to a bar on the landing page, and its labels were cut off in the report.

## [Website: simpler results and navigation] - 2026-12-26

### Added
- **Back and Forward buttons**: Each calculator step has its own address, so the browser's Back button returns to the previous step instead of leaving the calculator. Reloading stays on the same step. The amounts are never in the address.
- **Keyboard access**: The entry method and calculation mode on the first step can be chosen with the keyboard and are announced by screen readers.

### Changed
- **Results page**: The Zakat amount comes first and nothing covers it. Download Report, Edit amounts and Start over are together below it. "Edit amounts" opens the first page of amounts.
- **One sum in the report**: The page and the PDF go from the assets entered, minus what the method does not count and the debts deducted, to the zakatable wealth. The CSV has the same amounts.

### Removed
- **"Save your progress?" pop-up**: The results page still offers to save the calculation by signing in.

### Fixed
- **CSV total**: "Total Gross Assets" was described as all assets before exemptions, but left out exempt amounts. It is now three rows: Assets Entered, Not Counted and Assets Counted.

## [MCP server 1.4.0] - 2026-12-26

Some Zakat amounts change. The example amounts assume enough other wealth to be above nisab.

### Added
- **Bonds**: `bonds` takes the principal of bonds, Treasuries and bond funds in `calculate_zakat`, `compare_madhabs`, `create_report_link` and step-by-step sessions. The website asks for bonds and for funds that hold gold in their own boxes.

### Fixed
- **Bonds and gold funds**: The Bradford, AMJA and Al-Qaradawi methods count them in full. As stocks, they counted at 30%, 0% and 30%. Zakat on a $10,000 bond is $250 instead of $75, $0 and $75.
- **Imported bonds**: Bonds from a statement or a linked account count as bonds instead of stocks. Bond, gold and silver funds in a linked account are recognized by name.
- **Maliki loans owed to you**: A personal loan counts for one year when it is repaid, instead of every year. Zakat on a $10,000 loan that you still expect to get back is $0 instead of $250. Money that customers owe a business still counts every year.
- **Imam Tahir Anwar nisab**: This method uses the Hanafi weights of 87.48 g of gold or 612.36 g of silver instead of 85 g and 595 g.

## [Website: UK method] - 2026-12-25

### Added
- **A ninth method, for the UK**: "UK (based on NZF's published guidance)" counts pensions by fund type, 25% of long-term shares and all jewelry, and deducts up to 12 months of debt repayments. The National Zakat Foundation has not reviewed or endorsed it. The other eight methods give the same amounts as before. The new method is on the website only: the MCP server still offers eight. Questions about UK pensions by fund type, and amounts in pounds, are not on the website yet.

### Fixed
- **Step introductions**: Each step explains the rule of the method you chose. Every step except retirement showed Sheikh Joe Bradford's rule.

## [ZMCS 1.2.0] - 2026-12-25

For people who write methodologies. No existing Zakat amount changes.

### Added
- **Pensions by fund type**: the `underlying_assets` retirement method counts the zakatable share of what a pension fund holds, using `fund_rates` and `unspecified_fund_rate`.
- **Investments by fund type**: optional `assets.investments.fund_rates` sets a share for equity, Shariah, property, mixed, fixed-interest and gold funds.
- **Service receivables**: optional `assets.business.service_receivables_rate` treats money owed for services differently from money owed for goods.
- **Unassessed amounts**: the calculator returns `unassessedAssets` when a methodology has no rule for a pension entered by fund type.

## [MCP server 1.3.0] - 2026-12-25

### Added
- **Gold purity**: `gold_karat` values gold by weight at its purity, such as 22 karat. Without it, the estimate says that it assumed pure gold.

### Changed
- **Hanafi and Hanbali living expenses**: These methods deduct one month of living expenses instead of 12, because later months are not yet owed. Mortgage and student loan payments still deduct 12 months.
- **Hanafi nisab**: The Hanafi method uses 87.48 g of gold or 612.36 g of silver instead of 85 g and 595 g.

### Fixed
- **Dividends and rent counted twice**: The inputs say that cash must exclude dividends and rent entered separately. An estimate that adds them to cash says so.

## [MCP server 1.2.0] - 2026-12-25

### Added
- **One total for every channel**: Estimates in Claude, ChatGPT and other assistants now count in the usage totals on the website, normally once per conversation and day. Each record is anonymized: total assets to the nearest $1,000, Zakat due to the nearest $100, the date and time, the assistant and a one-way code.

### Changed
- **Privacy wording**: The privacy summary in chat matches the full policy on step-by-step sessions, report links and usage totals.

### Fixed
- **Outlined card buttons**: **Edit inputs** and similar buttons stay readable when you point at them.
- **Logs**: Document reading on the website no longer writes exact amounts to server logs.

## [MCP server 1.1.1] - 2026-12-24

### Added
- **Claude's directory** (December 25): People can connect ZakatFlow from [its page in Claude's directory](https://claude.ai/plugins/id/plugin_01VoPx3G3EB7cL4zMTcpqvmY?via=directory) without copying its address.

### Fixed
- **Card page**: Removed an unused Apple Pay browser check that came from the styling tool. The cards never took payments.

## [MCP server 1.1.0] - 2026-12-24

What changed for people who use ZakatFlow in Claude, ChatGPT and other assistants. New assets in guided sessions and the smaller card page went live earlier the same day.

### Added
- **Corrected estimates**: A corrected estimate shows the total it replaces, the difference and what changed.
- **Every asset in guided sessions**: `add_asset` accepts every amount that `calculate_zakat` does, such as crypto, jewelry, metal by weight and a monthly mortgage payment. `reclassify` moves an amount between categories in one step. An amount that may already be part of another balance stays out of the subtotal until the user settles it.
- **Questions about the methods**: `list_methodologies` gives each method's rules for worn jewelry, long-term investments, retirement accounts and debts, with its source. No balances are needed.
- **A specific question on comparisons**: The comparison card offers one question about the largest difference it can explain, such as worn jewelry, instead of a general one.

### Changed
- **Fewer questions in guided sessions**: Only cash is needed. One optional question covers everything else, and the balances are confirmed once.
- **Smaller, readable cards**: The card page is no longer minified and is about a fifth of its earlier size.

## [0.33.0] - 2026-12-24

### Added
- **ZMCS v1.1.0 Specification**: Backward-compatible optional schema fields `assets.retirement.first_access_method` (`"net_of_tax"`) and `assets.crypto.liquidity_pool_rate` (defaults to `trading_rate` when omitted, preserving zero cascading impact on all `1.0.0` presets).
- **MCP Production Launch**: Live Streamable HTTP MCP server (`mcp.zakatflow.org`) with Claude & ChatGPT integration and OpenAI Portable Agent Plugin support.
- **Gemini Helium Document Extraction**: Upgraded statement and receipt extraction pipeline to Google Gemini Helium.
- **Review inputs**: The estimate card in Claude and ChatGPT shows each amount you entered and how much of it counted. Clients without cards get the same facts as text.
- **Clearer comparisons in chat**: Choose a reference methodology, see why the amounts differ and compare each asset.

### Changed
- **Sheikh Joe Bradford Methodology Audit (*Simple Zakat Guide*, 3rd Ed.)**:
  - Liabilities aligned to `current_due_only` (1 month mortgage/living/student loan + immediately due debts)
  - Inactive real estate / `land_banking` exempt annually (`zakatable: false, rate: 0.0`; paid once upon sale)
  - DeFi liquidity pool principal exempt while held (`liquidity_pool_rate: 0.0`; yield received & sale proceeds zakatable)
  - Retirement over 59½: one-time net-of-tax assessment on first penalty-free access, 30% proxy in later years
  - Updated AAOIFI citations to Standard No. 35, clarified HSA cash vs. invested guidance and FSA/HRA exclusion, and linked `simplezakatguide.com`
- **Documentation Sync**: Updated website pages (`/methodology`, `/methodology/zmcs`, `/methodology/zmcs/contributing`, `/jurisprudence`, `/about`, `/changelog`), wizard copy, and GitHub markdown docs to match ZMCS `v1.1.0` and audited presets.
- **First requests in chat**: A complete list of amounts gets an estimate right away. Unclear amounts, such as "investments" or "jewelry", get a question first.
- **No age needed**: The MCP tools ask only whether you are under 59½, and reject an age.

### Fixed
- **Nisab & Report Parity**: Daily metal price refresh, methodology-aware Nisab defaults, recovered bad-debt inclusion, full report deep-links, and engine-backed Ahmed Family case study calculations.
- **Quick Estimate**: Gold, long-term stocks, crypto, retirement and jewelry now each follow the methodology's own rule. Before, gold was skipped and long-term stocks counted in full.
- **Over 59½ switch**: Turning it on now changes the retirement total.
- **Roth contributions**: The itemized breakdown uses the same rate as the total (30% under Bradford).
- **Statement uploads**: Stocks, REITs, digital wallets, credit cards, metals, land and property tax from uploaded statements are no longer dropped.
- **PDF and CSV reports**: Now include trusts and illiquid assets.
- **Report links and saving**: Links open the full report every time, and reports save automatically when you are signed in.
- **Amounts in pasted text**: `parse_blob_input` accounts for every amount it finds, or flags it with a question.
- **Unknown inputs**: The MCP tools reject fields they do not have, instead of ignoring them.

## [0.32.0] - 2026-02-17

### Added
- **Documentation Overhaul**: Comprehensive contributor guide with three contribution tracks (Web UI, MCP/AI Agents, ZMCS Methodology Presets)
- **Style Guide**: Code, content, and documentation standards for human and AI contributors
- **ZMCS Contributor Call**: Active solicitation for scholars and Islamic bodies to audit and verify methodology presets

### Changed
- **ZMCS Version Normalization**: All ZMCS references normalized from internal v2.0 to public v1.0.0 (multi-rate support as v1.0.1) for first public release
- **README**: Expanded as the primary Getting Started guide with three contribution tracks
- **CONTRIBUTING.md**: Complete rewrite with style guides, code standards, and contribution workflows
- **Technical Documentation**: Audit and update of all docs across web and MCP packages

## [0.31.0] - 2026-02-16

### Added
- **Model Context Protocol (MCP)**: Connect ZakatFlow to ChatGPT/Claude for context-aware answers about strict Zakat rulings and portfolio analysis.
- **Open Source**: Repository is now public under AGPL-3.0 license.
- **Deep Link Reports**: Generate base64-encoded report links via MCP tools to quickly share or save calculation states.

### Changed
- **Waitlist Removed**: Application is now fully open for public use.

## [0.30.0] - 2026-02-16

### Added
- **Real-Time Methodology Engine**: Runs actual Zakat logic in the browser for immediate feedback.
- **Interactive Comparison Tool**: Compare "Theory" vs "Practice" (e.g., Ahmed Case Study).
- **Case Studies**: Standardized profiles to demonstrate rule differences across Madhabs.

### Changed
- **Methodology Explorer**: Enhanced UI with dynamic calculation visualization.

## [0.29.0] - 2026-02-15

### Added
- **Financial Statement Hero**: Realistic report card design for landing page.
- **Phosphor Icons**: Complete migration for unified visual language.
- **Scroll UX**: Consistent navigation cues.

### Changed
- **Footer**: Simplified scholarly citations.
- **Privacy Badges**: Clearer session encryption status.

## [0.28.0] - 2026-02-15

### Added
- **AGPL-3.0 License**: Codebase is fully open source.
- **Two-Tier Encryption**: Managed vs Sovereign key management options.
- **Plaid Encryption**: Bank tokens encrypted with user-derived keys.

### Fixed
- **Upload Classification**: Improved AI mapping for statements.
- **Bank Sync**: Better category detection for Plaid accounts.
