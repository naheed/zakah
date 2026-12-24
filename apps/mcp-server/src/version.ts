// AGPL-3.0-or-later
import fs from "node:fs";

/** The released version. Raise it in package.json, as docs/architecture/MCP_RELEASES.md describes. */
export const SERVER_VERSION: string = JSON.parse(
    fs.readFileSync(new URL("../package.json", import.meta.url), "utf-8")
).version;
