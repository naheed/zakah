## [Encrypted report links from AI assistants] - 2026-12-26

### Added
- **Turn off a report link**: Open a report from ChatGPT or Claude and choose "Turn off the link" under "What to do next". After that, nobody can open it.

### Fixed
- **Links that don't work**: If part of a report link is missing or changed, the website now says so and tells you what to do. Before, it opened the home page or your last calculation.

### Security
- **Encrypted report links**: Starting with the next release of the MCP server, report links are encrypted and stop opening after 90 days. The amounts no longer go to our website host when you open one, and we don't store the report. Links you already have still open, but are not encrypted and don't expire.
- **Older report links**: The website now takes the amounts out of the address before any other script on the page runs.
