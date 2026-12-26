## [Encrypted report links from AI assistants] - 2026-12-26

### Added
- **Turn off a report link**: Open a report from ChatGPT or Claude and choose "Turn off the link" under "What to do next". After that, nobody can open it.

### Removed
- **Older report links**: Links that ChatGPT and Claude gave before this no longer open, because they were not encrypted. Ask for a new one. Reports that you saved from them stay.

### Fixed
- **Links that don't work**: If a report link is older, incomplete, expired or turned off, the website now says so and tells you what to do. Before, it opened the home page or your last calculation.

### Security
- **Encrypted report links**: Report links are encrypted and stop opening after 90 days. The amounts no longer go to our website host when you open one, and we don't store the report.
