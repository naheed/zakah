# Releasing the MCP server

Claude, ChatGPT and every other client use one server, `https://mcp.zakatflow.org/mcp`. A release reaches all of them at once.

## What runs where

| | Branch | Address |
| --- | --- | --- |
| Production | `production` | `https://mcp.zakatflow.org/mcp` (Cloud Run service `zakah-git`) |
| Test | any checkout, usually `main` | The address that `SERVICE=zakatflow-mcp-test ./apps/mcp-server/deploy.sh` prints |

A Cloud Build trigger deploys every commit on `production`. Merging to `main` deploys nothing.

To see what is live, open [`/health`](https://mcp.zakatflow.org/health). It gives the released version and the Cloud Run revision. To compare the live tools with your checkout:

```bash
npm run contract --workspace=apps/mcp-server -- live
```

## Version numbers

The version is in `apps/mcp-server/package.json`. The server reports it to every client.

| Change | Raise |
| --- | --- |
| A fix, new wording or a new look for the cards | Patch: 1.0.0 to 1.0.1 |
| A new tool, optional input or output | Minor: 1.0.1 to 1.1.0 |
| Removing or changing something that clients already use | Major: 1.1.0 to 2.0.0 |

This is separate from the MCP protocol version, which is a date that the SDK negotiates with each client. It is also separate from the OpenAI package version in `apps/openai-plugin/package/plugin.json`. Raise that one when the skill text or the listing changes, because OpenAI reviews each package version.

## Changing a tool without breaking an assistant

Assistants keep using the tool details they last read. ChatGPT keeps the ones OpenAI approved until its checks pass the new ones. So for a while, a new server gets calls written for the old one.

`apps/mcp-server/contract/released.json` records the released tools. The tests fail when a change would break a client that knows only those:

- **Safe:** a new tool, a new optional input, another accepted value, a new output.
- **Not safe:** removing or renaming a tool, input, output or card address, requiring a new input, accepting fewer values, or changing a type.

The check compares structure, not meaning. If an input keeps its name but starts to mean something else, treat that as a breaking change.

To make a breaking change, add a new tool beside the old one and keep both working. Remove the old tool in a major version, after the new one is live in both directories.

Do not edit `released.json` to make the tests pass. It changes only in a release.

## Release

1. Make a release branch from `main`, so that later merges to `main` can't change what you test. Raise the version, record the tools and combine the [changelog notes](../../changelog/README.md):

   ```bash
   npm version minor --no-git-tag-version --workspace=apps/mcp-server
   npm run build --workspace=packages/core
   npm run contract --workspace=apps/mcp-server -- write
   npm run changelog
   ```

2. Deploy the release branch to the test server. Connect its address privately in Claude and ChatGPT, and run the [host checks](../../apps/chatgpt-widget/HOST_CHECKS.md) in both.
3. Open a pull request from the release branch to `production`. CI compares it with the version it replaces. Merge it with **Create a merge commit**. A squash makes the two branches drift apart.
4. When the build finishes, check that `/health` shows the new version.
5. Merge `production` back to `main`, also with a merge commit. Open that pull request from a copy of `production`, so that nobody deletes `production` when they tidy up the merged branch.

Sessions are held in memory, so a release ends any guided session that is open.

While a directory is reviewing ZakatFlow, release only what that review needs.

### Before the release that encrypts report links

Do these in order, or the server can't give report links:

1. Publish the website, so that it can open the new links.
2. Apply the migration `20261226190000_report_link_keys.sql`, then deploy the `report-link` function.
3. Check that the function answers with a `day` and a `publicKey`:

   ```bash
   curl -fsS https://pcwdpsoheoiiavkeyeyx.supabase.co/functions/v1/report-link -H "Content-Type: application/json" -d '{"action":"today"}'
   ```

4. Release the server, then open a link from both Claude and ChatGPT, on a computer and a phone.

## Fix one assistant

1. Branch from `production`, not `main`, and make only the fix.
2. Raise the patch version, record the tools and combine the changelog notes, as above.
3. Test it in both Claude and ChatGPT. They share the tools and the cards.
4. Open the pull request against `production`, merge it and check `/health`.
5. Merge a copy of `production` back to `main`, as in step 5 above, so that the next release keeps the fix.

## Roll back

List the revisions, then send all traffic to the last good one. Nothing is rebuilt:

```bash
gcloud run revisions list --service zakah-git --project zakatflow-app --region europe-west1
gcloud run services update-traffic zakah-git --project zakatflow-app --region europe-west1 --to-revisions REVISION=100
```

Traffic then stays on that revision, and later releases do not go live. Revert the bad change on `production`, wait for the build, then resume:

```bash
gcloud run services update-traffic zakah-git --project zakatflow-app --region europe-west1 --to-latest
```

Do this before changing any environment variable. A settings change builds on the newest image, not on the one you rolled back to.
