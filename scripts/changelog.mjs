#!/usr/bin/env node
/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 *
 * Moves the notes in changelog/ to the top of CHANGELOG.md, newest date first, and deletes them.
 * Run it on a release branch with `npm run changelog`. See changelog/README.md.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const HEADING = /^## \[.+\] - (\d{4}-\d{2}-\d{2})$/;
const SECTION = /^### (Added|Changed|Deprecated|Removed|Fixed|Security)$/;

/** Says what is wrong with a note, or returns nothing if it can go into the changelog as it is. */
export function problemWith(text) {
    const [heading, ...lines] = text.trim().split("\n");
    const date = heading.match(HEADING)?.[1];
    if (!date || Number.isNaN(Date.parse(date))) return "The first line must look like: ## [What changed] - 2026-12-26";
    if (lines.some((line) => line.startsWith("## "))) return "A note holds one entry, so it has one ## heading";
    const wrong = lines.find((line) => line.startsWith("#") && !SECTION.test(line));
    if (wrong) return `"${wrong}" must be ### Added, Changed, Deprecated, Removed, Fixed or Security`;
    const firstItem = lines.findIndex((line) => line.startsWith("- "));
    const firstSection = lines.findIndex((line) => SECTION.test(line));
    if (firstSection < 0 || firstItem < firstSection) return "List the changes as \"- \" items under a ### heading";
}

export function readNotes(root = ROOT) {
    const folder = path.join(root, "changelog");
    return fs.readdirSync(folder)
        .filter((name) => name.endsWith(".md") && name !== "README.md")
        .sort()
        .map((name) => ({ name, file: path.join(folder, name), text: fs.readFileSync(path.join(folder, name), "utf8").replaceAll("\r\n", "\n").trim() }));
}

/** Puts the notes above the newest entry. Entries that are already in the changelog stay as they are. */
export function combine(changelog, notes) {
    // A fix that was copied to a release can leave its note on main after the release has combined it.
    const added = notes.filter(({ text }) => !changelog.includes(`${text}\n`));
    if (added.length === 0) return changelog;
    const dateOf = ({ text }) => text.split("\n")[0].match(HEADING)[1];
    const entries = added.toSorted((a, b) => dateOf(b).localeCompare(dateOf(a))).map(({ text }) => `${text}\n\n`).join("");
    const top = changelog.search(/^## \[/m);
    if (top < 0) throw new Error("CHANGELOG.md has no entry to put the notes above");
    return changelog.slice(0, top) + entries + changelog.slice(top);
}

export function run(root = ROOT) {
    const notes = readNotes(root);
    const problems = notes.flatMap(({ name, text }) => problemWith(text) ? [`changelog/${name}: ${problemWith(text)}`] : []);
    if (problems.length > 0) throw new Error(problems.join("\n"));
    const file = path.join(root, "CHANGELOG.md");
    fs.writeFileSync(file, combine(fs.readFileSync(file, "utf8"), notes));
    for (const note of notes) fs.rmSync(note.file);
    return notes.length;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    try {
        console.log(`Notes moved to CHANGELOG.md: ${run()}`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
