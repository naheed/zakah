import fs from "node:fs";
import { expect, it } from "vitest";

/**
 * Our checks install from package-lock.json, and Lovable from bun.lock. If the two differ, the published site
 * runs versions that nothing has tested. To make bun.lock again: `rm bun.lock && npx bun@1.3.0 pm migrate`.
 */
it("package-lock.json and bun.lock have the same version of everything we ask for", () => {
    const npm = JSON.parse(fs.readFileSync("package-lock.json", "utf8")).packages;
    const bun = Object.fromEntries([...fs.readFileSync("bun.lock", "utf8").matchAll(/^ {4}"([^"]+)": \["@?[^@"]+@([^"]+)"/gm)].map(([, name, version]) => [name, version]));

    const versions = Object.keys(npm).filter((folder) => !folder.includes("node_modules")).flatMap((folder) => {
        const { name, dependencies, devDependencies } = npm[folder];
        return Object.keys({ ...dependencies, ...devDependencies }).map((dependency) => {
            const installed = npm[`${folder && `${folder}/`}node_modules/${dependency}`] ?? npm[`node_modules/${dependency}`];
            return [`${folder || "root"}: ${dependency}`, installed.link ? "ours" : installed.version, installed.link ? "ours" : bun[`${name}/${dependency}`] ?? bun[dependency]];
        });
    });

    expect(versions.length).toBeGreaterThan(80);
    expect(versions.filter(([, inNpm, inBun]) => inNpm !== inBun)).toEqual([]);
});
