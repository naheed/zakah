## [Gold on its own, and numbers that can't be right] - 2026-12-27

### Changed
- **Hanafi and NZF**: If gold is all you have, the gold nisab of 87.48 grams now applies. With any cash or other wealth, the silver nisab applies, as before. Someone with 50 grams of gold and nothing else no longer owes Zakat by these methods. Imam Tahir Anwar's method stays the same, because we found no answer from him.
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
