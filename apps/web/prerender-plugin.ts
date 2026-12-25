/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import path from "path";
import { runnerImport, type Plugin, type ResolvedConfig } from "vite";

/**
 * Writes the privacy, terms and about pages as static HTML during `vite build`,
 * so that crawlers and reviewers can read them without running JavaScript.
 */
export function prerenderPages(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "zakatflow-prerender-pages",
    apply: "build",
    enforce: "post",
    configResolved(resolved) {
      config = resolved;
    },
    generateBundle: {
      order: "post",
      async handler(_options, bundle) {
        const index = bundle["index.html"];
        if (index?.type !== "asset") throw new Error("The build has no index.html to prerender pages from");

        const { module } = await runnerImport<typeof import("./src/prerender")>(
          path.resolve(__dirname, "src/prerender.tsx"),
          {
            root: config.root,
            logLevel: "error",
            resolve: {
              alias: [
                // Node picks its CommonJS build, which has no named exports
                {
                  find: "react-helmet-async",
                  replacement: path.resolve(__dirname, "../../node_modules/react-helmet-async/lib/index.esm.js"),
                },
                ...config.resolve.alias,
              ],
            },
          },
        );
        for (const page of module.renderPages(index.source.toString())) {
          // Hosts differ in which of these two files they serve for /privacy
          this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}.html`, source: page.html });
          this.emitFile({ type: "asset", fileName: `${page.path.slice(1)}/index.html`, source: page.html });
        }
      },
    },
  };
}
