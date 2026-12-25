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

import type { ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HelmetProvider, type HelmetServerState } from "react-helmet-async";
import { StaticRouter } from "react-router-dom";
import { PRERENDERED_PATHS, type PrerenderedPath } from "@/lib/prerenderedPaths";
import About from "@/pages/About";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import Terms from "@/pages/Terms";

const PAGES: Record<PrerenderedPath, ComponentType> = {
    "/privacy": PrivacyPolicy,
    "/terms": Terms,
    "/about": About,
};

/** Tags in index.html that each page replaces with its own. */
const HOME_PAGE_TAGS = [
    /\s*<title>[^<]*<\/title>/,
    /\s*<meta\s+name="description"[^>]*>/,
    /\s*<link\s+rel="canonical"[^>]*>/,
    /\s*<meta\s+property="og:url"[^>]*>/,
];

function renderPage(template: string, path: PrerenderedPath): string {
    const Page = PAGES[path];
    const context: { helmet?: HelmetServerState } = {};
    const body = renderToStaticMarkup(
        <HelmetProvider context={context}>
            <StaticRouter location={path}>
                <Page />
            </StaticRouter>
        </HelmetProvider>
    );
    const { title, meta, link } = context.helmet!;
    const head = [title, meta, link].map(String).join("\n  ");

    const shell = HOME_PAGE_TAGS.reduce((html, tag) => html.replace(tag, ""), template);
    // Replacement functions, because the text may contain "$"
    const page = shell
        .replace('<html lang="en">', () => `<html lang="en" data-prerendered="${path}">`)
        .replace("</head>", () => `  ${head}\n</head>`)
        .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
    if (!page.includes(body) || !page.includes("data-prerendered")) {
        throw new Error(`index.html no longer has the markup that ${path} is written into`);
    }
    return page;
}

/** Static HTML for each page, made from the same React components that the browser runs. */
export function renderPages(template: string): { path: PrerenderedPath; html: string }[] {
    return PRERENDERED_PATHS.map((path) => ({ path, html: renderPage(template, path) }));
}
