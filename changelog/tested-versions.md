## [The published site runs the versions we test] - 2026-12-27

### Changed
- **Lockfiles**: `bun.lock`, which Lovable uses, now has the same versions as `package-lock.json`, which our checks use. A test fails if they differ.
- **Checks**: ESLint errors now fail a pull request.

### Removed
- **Unused packages**: `ngrok` and `decimal.js`.
