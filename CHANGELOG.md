# Changelog

All notable changes to this project will be documented in this file.

## [The same prices in the chat and in its report] - 2026-12-28

### Changed
- **Reports from ChatGPT and Claude**: A report opened from a link uses the gold and silver prices of the chat, so it shows the same nisab and Zakat on a later day. You can change it to today's prices.
- **MCP server 1.7.0**: Results give the exact time that the prices were read. `start_session` returns a short privacy notice to show before the first question.

### Fixed
- **Privacy policy**: The summary now says that a report from a link is saved only when you choose to. Section numbers and references match.

## [You choose whether to save a report from a link] - 2026-12-28

### Changed
- **Reports from ChatGPT and Claude**: A report opened from a link is no longer saved to your account or to Reports by itself, because the link can be someone else's. Choose **Save report** to keep it.

## [Ranges in pounds] - 2026-12-28

### Fixed
- **Pasted notes in ChatGPT and Claude**: "Between £10k and £15k in savings" was read as two balances, £25,000 in all. The tools now ask which amount to use, as they do for "$10k to $15k". The same goes for ranges written with "pounds" or "dollars" after each number.

## [529 plans from statements and linked banks] - 2026-12-28

### Fixed
- **529 plans**: The calculator now fills in the 529 box when you upload the statement of a 529 plan or link its account. It used to count the balance as ordinary investments. If you saved a 529 plan before, upload its statement or link the account again, and check that the balance is in the 529 box.

## [The UK method and pounds in the chat apps] - 2026-12-28

### Added
- **UK method in ChatGPT and Claude**: The chat apps can calculate with the UK method, which is based on NZF's published guidance. It takes pensions by type of fund, ISAs, monthly student loan repayments and money owed to a business for services.
- **`currency`**: The chat tools take amounts in dollars or pounds, and use gold and silver prices in the same currency for the nisab. The cards and the report show that currency. Nothing is converted.

### Changed
- **No silent dollars**: An answer says when dollars were assumed. With the UK method or a UK pension, the tools ask for the currency instead of assuming it.
- **Amounts a method has no rule for**: The result names them and calls the total a subtotal.
- **Notes in pounds**: Reading pasted notes understands pounds, ISAs and workplace pensions, and "2 pounds of gold" is not read as money.

## [Scholars and schools in the chat apps] - 2026-12-28

### Added
- **`follows` in `list_methodologies`**: Says whether each method follows a scholar, an organization or a classical school, so an assistant can list them in those groups. No amount changes.

## [Current Hanafi amount in the Claude demo video] - 2026-12-28

### Fixed
- **Claude demo video**: The comparison showed $1,750 for Hanafi. It now shows $1,000, the amount that the chat server has returned for the same balances since version 1.5.0.

## [Methods by whose rulings they follow] - 2026-12-28

### Added
- **Scholars, organizations and classical schools**: The website lists the methods in three groups, so you can tell a scholar's own rulings from the general position of a school such as Hanafi or Shafi'i. No amount changes.
- **`meta.follows` in ZMCS**: An optional field that says whether a config follows a `scholar`, an `organization` or a `school`. The groups come from it.

### Fixed
- **Old counts**: The engineering design document still listed eight methods and left out the UK one.

## [Methodology pages] - 2026-12-28

### Added
- **Comparison of the methods**: The Methodology page now shows what each method says about the nisab, long-term shares, real estate funds, retirement accounts, 529 plans, land, crypto and debts. The text comes from the rules that the calculator uses, so the two can't differ.
- **Our reading**: Each section says which part of a rule no published source settles, and for which methods. You can also open all the reasons and sources of a method at once.
- **Hanbali rulings**: The Jurisprudence page has a section on the Hanbali school.

### Changed
- **Methodology and Jurisprudence pages**: Shorter text in plain words, with the sources added this month. The Jurisprudence page says which questions still wait for a scholar.

### Fixed
- **Old rulings**: The Methodology page gave some rules as they were before the last updates of the methods. The README, the jurisprudence document and the ZMCS specification did too, and left out the UK method in places.

## [Reports that match the chat] - 2026-12-28

### Fixed
- **Report links from ChatGPT and Claude**: `create_report_link` takes every amount that an estimate takes, such as jewelry, crypto and a mortgage payment, and a chosen nisab. It used to take only the basic balances, so a shared report could show a different total from the chat.

### Added
- **Reports from a step-by-step session**: `create_report_link` takes a `sessionId` and reads the balances and the method from the session. It makes no link while an amount might be counted twice.
- **What a report includes**: The reply gives the total and the amounts in the report. For a session it also names what was skipped or not asked.

## [Clearer step-by-step tool in ChatGPT and Claude] - 2026-12-28

### Fixed
- **Step-by-step tool**: Its description now says everything it can do, and names the two details that only the main calculation accepts.

## [Gold and silver in the quick estimate] - 2026-12-28

### Fixed
- **Quick estimate**: Gold and silver now have separate boxes. They shared one box and all of it was counted as gold, so people with silver could get the higher gold nisab under methods that use it for people who own only gold. For example, $3,000 of silver under Hanafi showed nothing due instead of $75.

## [Linked accounts in another currency] - 2026-12-28

### Fixed
- **Linking a bank**: An account in another currency was added as if it were in the currency of the calculation. It is now left out, and the page says so. It is still saved in its own currency.

## [529 college savings plans] - 2026-12-28

### Added
- **529 plans on the website**: The retirement page has a box for the balance of 529 plans that you own. Methods that count what you could withdraw also ask how much of it is growth, and take tax and the 10% penalty off that part only.
- **529 plans in the chat apps**: `calculate_zakat` and `compare_madhabs` accept the optional `plan_529_balance` and `plan_529_growth`, and guided sessions accept `plan_529_balance`. The result says how the plan was counted. `parse_blob_input` recognizes a 529 plan, and no longer reads "529" as an amount.
- **ZMCS 1.4.0**: `education_savings` is now calculated, and can hold `guidance`. A country file holds the name of its plan and the penalty on the growth. Results without a 529 balance don't change.

### Changed
- **529 plans by method**: $40,000 with $10,000 of growth counts as $40,000 for Hanafi and Imam Tahir Anwar, as $36,500 for AMJA, Maliki, Hanbali, Shafi'i and Dr. Al-Qaradawi, and as nothing for Sheikh Joe Bradford until it is withdrawn. If the growth is unknown, the full balance counts instead of $36,500.
- **529 plans, Hanafi and Imam Tahir Anwar**: The text now says that counting the full balance is ZakatFlow's reading. The Hanafi fatwa says that the plan must be included, and not how much of it.

### Fixed
- **529 plans, UK (NZF guidance)**: The method used NZF's guidance on UK Child Trust Funds for 529 plans. We found no NZF guidance on 529 plans, so a balance is now left out and the result is marked as a subtotal.

## [What Google Analytics gets] - 2026-12-27

### Changed
- **Privacy policy**: It now names Google Analytics, and says what it measures and what it never gets.
- **Plaid**: Its script loads only when you link a bank, not on every page.

### Security
- **Google Analytics**: The website no longer sends your school of thought or method, your nisab standard, your calendar or a range for your Zakat. It also leaves them out of the page addresses and titles that Google sees.
- **Scripts**: The website's security policy no longer lets a script run text as code (`unsafe-eval`).

## [Method rules checked against more sources] - 2026-12-27

These changes can change your Zakat if you use one of these methods. Each one has a second source, and "Why?" in the calculator links to it.

### Changed
- **Hanafi**: Shares, funds and REITs that you keep long term now count at 25% instead of in full. Shares you trade still count in full, and so do bonds and gold funds.
- **Maliki**: Shares, funds, REITs and land that you keep for their price to rise no longer count every year. They count once, when you sell them. Bonds and gold funds still count in full.
- **Hanbali**: One month of living expenses is no longer taken off.
- **AMJA**: The nisab is now 85 grams of gold instead of 595 grams of silver, so it is higher. For a solar year, the rate is 2.575%.
- **Sheikh Joe Bradford**: For a solar year, the rate is 2.578%, the figure he publishes. Only the payment that is due now is taken off for a long loan, as before. He confirmed that rule in March 2026.

### Added
- **Our own readings**: The calculator, the website and the assistant tools now say which part of a rule is ZakatFlow's own reading and not a published ruling. The descriptions of the methods say so too.
- **ZMCS 1.4.0**: The `upon_sale` treatment for long-term shares, the `full` rule for education savings, and an optional `our_reading` note. Older configs work without a change.

### Fixed
- **Sources**: Corrected citations that didn't support their rule, or named the wrong page or author.

### Removed
- **Old agent scripts**: The unused scripts in `packages/core/src/config/agent`, some of which disagreed with the methods.

## [Line-by-line scholarly audit across all 9 methodologies] - 2026-12-27

These changes complete a full line-by-line scholarly audit of all nine built-in ZMCS methodology configs against primary Arabic classical texts, international fiqh academies (OIC IIFA, AAOIFI, Kuwait Zakat House), and contemporary national Shariah bodies globally (Saudi ZATCA & Permanent Committee, UAE Awqaf, Egypt Dar al-Ifta, Jordan General Iftaa' Department, Darul Uloom Deoband, Darul Iftaa Mahmudiyyah, Indonesia MUI/BAZNAS, Malaysia WP/Selangor, Singapore MUIS, UK NZF, AMJA, and North American scholars).

### Changed
- **Hanbali (`1.4.0`)**: Long-term investment shares now use the `underlying_assets` treatment with a 30% proxy (down from 100% market value) and rental Equity REITs/property funds are exempt on building principal (0%, with dividends counted as cash), aligned with contemporary Saudi/Hanbali consensus (Saudi ZATCA Individual Zakat Guide §3.6 & §3.8, Ibn ʿUthaymīn *Majmūʿ al-Fatāwā* 18/199, Permanent Committee 9/341, Dr. al-Ghufailī *Nawāzil al-Zakāh*, IslamQA #69912 & #338679, OIC IIFA Res. 28). Aligned `student_loans` config token with the 12-month rule, upgraded nisab, crypto, real estate, and retirement guidance to verified contemporary Hanbali sources, and replaced dead journal links.
- **Hanafi (`1.5.0`)**: Rental Equity REITs and rental property funds are now exempt on building principal (0%, dividends counted as cash), future living expenses are no longer deducted, and parent-owned 529 college savings plans now follow Darul Iftaa Chicago Fatwa #1452 (`full`, while custodial child-owned accounts remain exempt until puberty). Fixed misattributed Deoband fatwa #49269 (replaced with *Radd al-Muḥtār* 2/262 and Mufti Ebrahim Desai), dead SeekersGuidance 401(k) URL, and `student_loans` token consistency, and upgraded nisab, crypto, real estate, business, and trusts guidance to verified Hanafi sources.
- **UK NZF (`1.2.0`)**: Rental Equity REITs and property funds now count at 15%, NZF's figure for property funds in a pension (previously 25%). Using it outside a pension is ZakatFlow's reading. Added `education_savings` guidance for UK Child Trust Funds and Junior ISAs, and cited NZF's published Bare Trusts guidance.
- **Shafi'i (`1.3.0`)**: Upgraded nisab, crypto (Malaysia WP 134th Meeting, Selangor, Indonesia MUI 2021), long-term shares (Malaysia WP 94th Meeting, Selangor LZS, Singapore MUIS, while disclosing Middle Eastern Shafi'i underlying-assets rulings from Jordan #3279 and Egypt Dar al-Ifta), retirement (OIC IIFA Res. 143, Jordan #3253/#3320, Malaysia WP, Singapore MUIS, Egypt Dar al-Ifta #9025 — clarifying that users should leave out locked mandatory pensions they cannot access or direct because the preset counts 100% of entered retirement balances), and real estate to published primary sources, replacing dead links.
- **Maliki (`1.4.0`)**: Future living expenses are no longer deducted (*Ḥāshiyat al-Dasūqī* 1/482). Fixed misattributed classical citation (`Al-Kāfī` 1/298 was about minerals, replaced with *Al-Muwaṭṭaʾ* 17/20 and *Al-Kharashī* 2/196), repaired Dar al-Ifta slug URL, and upgraded nisab, retirement (OIC IIFA Res. 143, UAE Awqaf), and real estate sources.
- **Al-Qaradawi (`1.3.1`)**: Future living expenses are no longer deducted from year-end savings. Corrected *Fiqh al-Zakāh* volume and pagination citations (Vol. 1 vs Vol. 2 and Arabic vs Monzer Kahf English editions), replaced dead PDF mirrors with `monzer.kahf.com`, and upgraded gold nisab, retirement, business, and debts owed to you to Dr. Al-Qaradawi's published rulings in *Fiqh al-Zakāh*.
- **AMJA (`1.3.1`)**: Upgraded business (#79182, #21663), debts owed (#79335), and trusts (#22149, #3374) from "our reading" to published AMJA fatwas, linked the 2022 Imams' Conference on crypto (its Zakat stays our reading), and completed the Treasury bonds fatwa #77687 URL slug.
- **Sheikh Joe Bradford (`1.3.3`)**: Added `year_rule: "continuous"` based on published Hawl guidance, aligned `taxes` token with `current_due`, cited his March 2024 newsletter for trust-control principles, and replaced dead `joebradford.net` and unindexed Substack links with live canonical URLs.
- **Imam Tahir Anwar (`1.2.1`)**: Fixed Arabic transliteration typo (`ālāt al-ḥirfa`) and upgraded business and debts-owed guidance to his published lecture (`All Things Zakat`).

## [Gold on its own, and numbers that can't be right] - 2026-12-27

### Changed
- **Hanafi and NZF**: If gold is all you have, the gold nisab of 87.48 grams now applies. Funds that hold gold count as gold here. With any cash or other wealth, the silver nisab applies, as before. Someone with 50 grams of gold and nothing else no longer owes Zakat by these methods. Imam Tahir Anwar's method stays the same, because we found no answer from him.
- **Results**: The report and the assistant tools say which nisab was used, and why.
- **Lockfiles**: `bun.lock`, which Lovable uses, now has the same versions as `package-lock.json`, which our checks use. A test fails if they differ.
- **Checks**: ESLint errors now fail a pull request.

### Added
- **ZMCS 1.4.0**: An optional `gold_only_standard` for the nisab. Older configs work without a change.
- **`packages/core`**: `calculateZakat` returns `invalidFields` when a number can't be right, such as a negative amount or a tax rate above 100%. Each one counts as its default. `readFormData` checks a form that comes from outside.

### Fixed
- **Report links**: A link whose report holds a wrong value no longer opens. The page says that it doesn't work.

### Removed
- **`calculateAllMethodologies`**: No product used it, and it applied one nisab standard to every method. Call `calculateZakat` for each method.
- **Unused packages**: `ngrok` and `decimal.js`.

## [A page for the usage counts] - 2026-12-27

### Added
- **Metrics page**: The ZakatFlow team can see the usage counts on `/metrics`: estimates, documents, chat tools, and methods. It shows totals only, never a person.
- **Metrics for agents**: The Edge Function `metrics` gives the same totals to an agent with a key. The [metric dictionary](docs/analytics/METRIC_DICTIONARY.md) has examples.
- **Metrics check**: A workflow says when gold and silver prices are old, or when chat tools, documents or report links fail too often.

## [Limits on reading statements] - 2026-12-27

### Security
- **Reading statements**: The limits on how many documents can be read now hold across all our servers, and there is one for each day. If a limit is reached, the page says when to try again. You can always enter the amounts yourself.

## [How we count what is used] - 2026-12-27

### Added
- **Usage counts**: We now count, as totals only, how often each method, country and chat tool is used, and whether documents, report links and bank connections work. The privacy policy lists every count in section 3.3.
- **Views for reports**: A separate login can read these totals, and no table with people's data. The [metric dictionary](docs/analytics/METRIC_DICTIONARY.md) explains each number.

### Changed
- **Privacy policy**: It says that a method is counted apart from your rounded totals, because it can reveal religious belief.
- **Google Analytics**: It also learns that a report was downloaded or shared, how amounts were filled in, and where a signed-in person keeps their data. It still gets no amount and no method.

### Security
- **Public totals**: A browser can no longer change the usage or invite totals directly in the database.

## [Saved accounts in pounds] - 2026-12-26

### Added
- **Accounts in the UK**: Saved accounts keep the currency of their statement. In a UK calculation you can now save accounts, and use the ones that are in pounds. Accounts in another currency are not listed there, because ZakatFlow doesn't convert amounts.
- **Statements in another currency**: If a statement is in dollars and the calculation is in pounds, or the other way around, the page says so and asks for each amount in the currency of the calculation.

### Fixed
- **Accounts pages**: An account in pounds no longer shows a dollar sign, and dollars and pounds are never added into one total.

## [One changelog note for each pull request] - 2026-12-26

### Changed
- **Changelog**: A pull request adds its own file in `changelog/` instead of editing `CHANGELOG.md`, so pull requests no longer conflict there. A release combines the notes with `npm run changelog`.
- **ZMCS version history**: It no longer lists every new field. The field tables show which version added a field.

## [Country files] - 2026-12-26

### Changed
- **Each country is a JSON file**: Its currency, account types, legal ages, penalty and wording are in one file, with sources. A new country needs its file and an entry in the release list, and no change to the calculator or the website. No Zakat amount changes.
- **Methods hold only rulings**: The US ages and the 10% penalty moved out of the methods and into the US file. A method can still set its own age.
- **Pensions by fund type**: A type that is filled in while the page is open now gets its own box.

## [Reports stay on this device if you choose so] - 2026-12-26

### Fixed
- **On this device only**: If you were signed in and had chosen to keep your data on this device, your Zakat reports were still saved to your account, encrypted. New and changed reports now stay in this browser. Reports that are already in your account stay listed, and deleting one removes both copies.

## [Donations keep their currency] - 2026-12-26

### Fixed
- **Donations after a change of country**: A donation and the amount to give keep the currency they were recorded in. After a change to the UK, dollars were shown as pounds. Amounts in different currencies are never converted or added up. The page says what is not counted, and you can open the donation to enter its amount in the other currency.

## [Encrypted report links from AI assistants] - 2026-12-26

### Added
- **Turn off a report link**: Open a report from ChatGPT or Claude and choose "Turn off the link" under "What to do next". After that, nobody can open it.

### Removed
- **Older report links**: Links that ChatGPT and Claude gave before this no longer open, because they were not encrypted. Ask for a new one. Reports that you saved from them stay.

### Fixed
- **Links that don't work**: If a report link is older, incomplete, expired or turned off, the website now says so and tells you what to do. Before, it opened the home page or your last calculation.

### Security
- **Encrypted report links**: Report links are encrypted and stop opening after 90 days. The amounts no longer go to our website host when you open one, and we don't store the report.

## [Invite links count people, and stay with your account] - 2026-12-26

### Added
- **Share page**: Says who is counted and what you never see. It also says when nobody has used your link yet, or when the count can't be loaded. Every page now links to it.
- **Invite page**: Tells visitors what the person who invited them sees.

### Changed
- **Invite counts**: Only people who open your own link are counted. People they invite no longer are.

### Fixed
- **Counting**: Each person counts once, not once for each day they calculate. The total Zakat grows in groups of 5 people, so a change never shows what one person calculated.
- **Signed-in people**: Your link and count are the same on every device, and another person in the same browser doesn't get your link.
- **Coming back later**: An invite is remembered for 30 days, not only until the tab is closed. Your own link is ignored.

### Security
- **Invites and usage records**: An invite no longer shares a code with the anonymous record of a calculation, so the record can't be matched to an account.

## [Methods are data files] - 2026-12-26

### Changed
- **Every method is a JSON file**: A new method needs its file, an entry in the release list and its expected amounts for the tests, and no change to the calculator or the website. No Zakat amount changes.
- **Release list**: One file says which methods the website and the chat apps offer. A method that is on no list is tested, but nobody can choose it.
- **529 plans, Maliki, Hanbali and Dr. Al-Qaradawi**: Their configs now say that they follow AMJA's fatwa, because we found no ruling of their own. The website already did this in its code.
- **529 plans on the Methodology page**: The list of rulings comes from the configs and names every method.

### Added
- **ZMCS v1.3.0**: Optional `meta.notes` for the people who maintain a config.

## [Saved reports open without a presence channel] - 2026-12-26

### Security
- **Saved reports**: The unused feature that showed who else had a report open is gone.

## [Privacy policy: AI assistants and saved reports] - 2026-12-26

### Fixed
- **Usage records from AI assistants**: The policy opened by saying that calculations in ChatGPT, Claude and other assistants are never saved. It now says first that we save an anonymized record with rounded totals.
- **Reports opened from a chat**: The policy said that these calculations are never linked to a web account. A report that you open while signed in, or before you sign in, is saved to your account, encrypted. The policy, the Terms and the privacy summary in chat now say so.
- **The key to saved reports**: The policy now says that Zakat reports open only in the browser that saved them.
- **Invite links**: The policy now says when a usage record from the website could be matched to an account.

## [Privacy policy: who reads your statements] - 2026-12-26

### Fixed
- **Uploaded documents**: The privacy policy said that files exist only for the seconds it takes to read them. It now says that we send the whole file to Google, that we don't keep it, and that Google keeps it for 55 days to detect misuse.
- **Bank connections**: It now says that a new bank link ends once the balances are read, and that you can end older ones by deleting your data.

## [The method and prices in your list of reports] - 2026-12-26

### Added
- **Reports page**: Each saved or shared report now shows the method and the gold and silver prices it was calculated with, so you can compare years without opening them. Reports saved before prices were kept show only the method.

## [Share a report with your spouse] - 2026-12-26

### Added
- **Share a report**: On a saved report, under "What to do next", choose "Share report" and enter your spouse's Google email address. You get a link to send them. They sign in and read the report, and when you change it they see the new version. You can stop sharing at any time. The key is only in the link, so we can't read what you share.

### Fixed
- **Shared with you**: Reports that others share with you now show their name, amount and sender. Before, they showed a lock and no Zakat due, and opening one replaced your own calculation.
- **Deleting your account**: Your email address is now also removed from reports that were shared with you after you signed up.

### Security
- **Shared reports**: Someone you share a report with can read only the copy made for them.

## [Reading UK pension statements] - 2026-12-26

### Added
- **UK pension statements**: The calculator can fill in a workplace pension, personal pension or SIPP from its statement, by type of fund. It takes what the pension is worth today, and leaves out forecasts and contributions. The quick estimate also reads statements in the UK.
- **Saved pensions**: You can save a UK pension on the Accounts page and use it again next year.

## [Statements on the first page in the UK] - 2026-12-26

### Fixed
- **First page**: People in the UK can now start by uploading their statements, like people in the US. The page then ticks what it found.

## [Statements: vested 401(k) balance] - 2026-12-26

### Fixed
- **401(k) that isn't fully vested**: Reading a statement filled in the full balance, with employer money that isn't yours yet. It now fills in the vested balance. If you uploaded such a statement, upload it again or correct the amount.
- **Statements for several accounts**: Funds in a Roth IRA, 401(k), IRA or HSA counted as ordinary investments when the statement also covered other accounts. They now count towards the account they are in.
- **Scans that are hard to read**: Amounts with an unclear digit are meant to open for you to check. Compare a blurry scan with the original anyway, because the reader does not notice every unclear digit.

## [Website: What's New up to date] - 2026-12-26

### Changed
- **What's New**: The page covers everything since December 24. It lists the corrected amounts by method, so that people can check their calculations again.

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
