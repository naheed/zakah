import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { combine, problemWith, readNotes, run } from "./changelog.mjs";

const note = (title, date, item = "- **Item**: Text.") => `## [${title}] - ${date}\n\n### Fixed\n${item}`;
const CHANGELOG = `# Changelog\n\nIntro.\n\n${note("Old", "2026-12-01")}\n`;

it("every note in changelog/ can go into the changelog", () => {
    expect(readNotes().flatMap(({ name, text }) => problemWith(text) ? [`${name}: ${problemWith(text)}`] : [])).toEqual([]);
});

describe("problemWith", () => {
    it.each([
        ["no heading", "### Fixed\n- Text."],
        ["no date", "## [Title]\n\n### Fixed\n- Text."],
        ["an impossible date", note("Title", "2026-13-40")],
        ["two entries", `${note("One", "2026-12-26")}\n\n${note("Two", "2026-12-26")}`],
        ["an unknown section", "## [Title] - 2026-12-26\n\n### Improved\n- Text."],
        ["no items", "## [Title] - 2026-12-26\n\n### Fixed"],
        ["items outside a section", "## [Title] - 2026-12-26\n\n- Text."],
    ])("refuses %s", (_, text) => expect(problemWith(text)).toBeTypeOf("string"));
});

describe("combine", () => {
    it("puts notes above the older entries, newest first", () => {
        const result = combine(CHANGELOG, [{ text: note("A", "2026-12-25") }, { text: note("B", "2026-12-26") }]);
        expect(result.match(/^## \[(\w+)/gm)).toEqual(["## [B", "## [A", "## [Old"]);
        expect(result.startsWith("# Changelog\n\nIntro.\n\n## [B]")).toBe(true);
        expect(result.endsWith(CHANGELOG.slice(CHANGELOG.indexOf("## [Old]")))).toBe(true);
    });

    it("does not add an entry twice", () => {
        expect(combine(CHANGELOG, [{ text: note("Old", "2026-12-01") }])).toBe(CHANGELOG);
    });
});

describe("run", () => {
    let root;
    const read = (name) => fs.readFileSync(path.join(root, name), "utf8");
    beforeEach(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), "changelog-"));
        fs.mkdirSync(path.join(root, "changelog"));
        fs.writeFileSync(path.join(root, "CHANGELOG.md"), CHANGELOG);
        fs.writeFileSync(path.join(root, "changelog/README.md"), "How to write a note");
        fs.writeFileSync(path.join(root, "changelog/good.md"), `${note("Good", "2026-12-26")}\n`);
    });
    afterEach(() => fs.rmSync(root, { recursive: true }));

    it("moves the notes and keeps the README", () => {
        expect(run(root)).toBe(1);
        expect(read("CHANGELOG.md")).toContain("## [Good] - 2026-12-26");
        expect(fs.readdirSync(path.join(root, "changelog"))).toEqual(["README.md"]);
    });

    it("changes nothing if a note is wrong", () => {
        fs.writeFileSync(path.join(root, "changelog/bad.md"), "Text");
        expect(() => run(root)).toThrow("changelog/bad.md");
        expect(read("CHANGELOG.md")).toBe(CHANGELOG);
        expect(fs.existsSync(path.join(root, "changelog/good.md"))).toBe(true);
    });
});
