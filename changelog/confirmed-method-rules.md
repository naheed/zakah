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
