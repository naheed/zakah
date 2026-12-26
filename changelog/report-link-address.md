## [Report links from AI assistants] - 2026-12-26

### Fixed
- **Links that don't work**: If part of a report link from ChatGPT or Claude is missing or changed, the website now says so and tells you what to do. Before, it opened the home page, or your own last calculation, without a word.

### Security
- **Report links**: The website now takes the amounts out of the address before any other script on the page runs. It can also open links that keep the amounts after the #, a part that browsers don't send to our website host. The assistants don't make those links yet.
