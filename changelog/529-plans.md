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
