# Changelog notes

Each pull request with a change worth telling people about adds one file here instead of editing [CHANGELOG.md](../CHANGELOG.md). Two pull requests then never change the same lines.

Name the file after the change, such as `hanbali-debt-source.md`, not after the branch. Write it exactly as it should appear in the changelog:

```markdown
## [What changed, in a few words] - 2026-12-26

### Fixed
- **The part that changed**: What was wrong, and what happens now.
```

Use the sections `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` and `Security`. `npm test` checks the format.

On a release branch, `npm run changelog` moves every note to the top of `CHANGELOG.md` and deletes the files. Don't run it in any other pull request. See [Releasing the MCP server](../docs/architecture/MCP_RELEASES.md#release).
