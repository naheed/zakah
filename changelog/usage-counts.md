## [How we count what is used] - 2026-12-27

### Added
- **Usage counts**: We now count, as totals only, how often each method, country and chat tool is used, and whether documents, report links and bank connections work. The privacy policy lists every count in section 3.3.
- **Views for reports**: A separate login can read these totals, and no table with people's data. The [metric dictionary](docs/analytics/METRIC_DICTIONARY.md) explains each number.

### Changed
- **Privacy policy**: It says that a method is counted apart from your rounded totals, because it can reveal religious belief.
- **Google Analytics**: It also learns that a report was downloaded or shared, how amounts were filled in, and where a signed-in person keeps their data. It still gets no amount and no method.

### Security
- **Public totals**: A browser can no longer change the usage or invite totals directly in the database.
