#!/usr/bin/env node
/*
 * Copyright (C) 2026 ZakatFlow
 *
 * AGPL-3.0-or-later
 *
 * Validates apps/openai-plugin/package/ against OpenAI's 2026 ChatGPT Plugin
 * directory submission rules and builds dist/zakatflow-openai-plugin.zip.
 *
 * Usage:
 *   node apps/openai-plugin/scripts/build-zip.mjs
 *   node apps/openai-plugin/scripts/build-zip.mjs --validate-only
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, "..");
const PACKAGE_DIR = path.join(PLUGIN_ROOT, "package");
const DIST_DIR = path.join(PLUGIN_ROOT, "dist");
const ZIP_PATH = path.join(DIST_DIR, "zakatflow-openai-plugin.zip");

const ALLOWED_CATEGORIES = new Set([
    "Productivity",
    "Creativity",
    "Developer Tools",
    "Business & Operations",
    "Data & Analytics",
    "Communication",
    "Education & Research",
    "Security",
    "Finance",
    "Healthcare",
    "Travel",
    "Entertainment",
    "Other",
]);

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_ZIP_BYTES = 100 * 1024 * 1024;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const PLUGIN_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function isSingleLine(str) {
    return typeof str === "string" && !/[\r\n\u2028\u2029]/.test(str);
}

function relativeLuminance(hex) {
    const channels = [0, 2, 4].map((offset) => {
        const srgb = parseInt(hex.slice(1 + offset, 3 + offset), 16) / 255;
        return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrastRatio(hexA, hexB) {
    const lumA = relativeLuminance(hexA);
    const lumB = relativeLuminance(hexB);
    const lighter = Math.max(lumA, lumB);
    const darker = Math.min(lumA, lumB);
    return (lighter + 0.05) / (darker + 0.05);
}

function validateHttpsUrl(label, value, maxLen, errors) {
    if (typeof value !== "string" || value.trim().length === 0) {
        errors.push(`${label} must be a non-empty HTTPS URL string`);
        return;
    }
    if (value.length > maxLen) {
        errors.push(`${label} exceeds ${maxLen} chars (${value.length})`);
    }
    try {
        const parsed = new URL(value);
        if (parsed.protocol !== "https:") {
            errors.push(`${label} must use https:// (got ${parsed.protocol})`);
        }
        if (parsed.username || parsed.password) {
            errors.push(`${label} must not embed credentials`);
        }
    } catch {
        errors.push(`${label} is not a valid URL: ${value}`);
    }
}

function validatePngAsset(label, relativePath, errors) {
    if (typeof relativePath !== "string" || !relativePath.startsWith("./")) {
        errors.push(`${label} must start with './'`);
        return;
    }
    if (relativePath.includes("..") || relativePath.includes("\\")) {
        errors.push(`${label} must be a safe relative path without '..' or '\\'`);
        return;
    }
    const resolved = path.resolve(PACKAGE_DIR, relativePath);
    if (!resolved.startsWith(PACKAGE_DIR + path.sep)) {
        errors.push(`${label} resolves outside package root`);
        return;
    }
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
        errors.push(`${label} file does not exist: ${relativePath}`);
        return;
    }
    const buf = fs.readFileSync(resolved);
    if (buf.length > MAX_IMAGE_BYTES) {
        errors.push(`${label} exceeds 5 MiB (${buf.length} bytes)`);
    }
    if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
        errors.push(`${label} is not a valid PNG file: ${relativePath}`);
        return;
    }
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    if (width !== height) {
        errors.push(`${label} must be square (got ${width}x${height})`);
    }
    if (width < 48 || width > 4096) {
        errors.push(`${label} dimensions must be 48..4096 px (got ${width}x${height})`);
    }
}

function validateSkillFile(pluginName, skillDir, errors) {
    const skillMd = path.join(skillDir, "SKILL.md");
    if (!fs.existsSync(skillMd) || !fs.statSync(skillMd).isFile()) {
        errors.push(`Missing SKILL.md in ${path.relative(PACKAGE_DIR, skillDir)}`);
        return;
    }
    const text = fs.readFileSync(skillMd, "utf-8");
    const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!match) {
        errors.push(`SKILL.md must begin with YAML frontmatter enclosed in --- delimiters`);
        return;
    }
    const [, frontmatter, body] = match;
    const nameMatch = frontmatter.match(/^name:\s*(.+)$/m);
    const descMatch = frontmatter.match(/^description:\s*(.+)$/m);
    const skillName = nameMatch ? nameMatch[1].trim().replace(/^["']|["']$/g, "") : "";
    const skillDesc = descMatch ? descMatch[1].trim().replace(/^["']|["']$/g, "") : "";

    if (!skillName) errors.push("SKILL.md frontmatter missing 'name'");
    if (!skillDesc) errors.push("SKILL.md frontmatter missing 'description'");
    if (skillDesc.length > 1024) errors.push(`SKILL.md description exceeds 1024 chars (${skillDesc.length})`);
    if (pluginName && skillName && `${pluginName}:${skillName}`.length > 64) {
        errors.push(`Combined identity ${pluginName}:${skillName} exceeds 64 chars`);
    }
    if (body.trim().length === 0) {
        errors.push("SKILL.md body must be non-empty");
    }
}

export function validatePluginPackage() {
    const errors = [];

    const pluginJsonPath = path.join(PACKAGE_DIR, "plugin.json");
    if (!fs.existsSync(pluginJsonPath)) {
        errors.push("Missing package/plugin.json");
        return errors;
    }

    let manifest;
    try {
        manifest = JSON.parse(fs.readFileSync(pluginJsonPath, "utf-8"));
    } catch (e) {
        errors.push(`Invalid JSON in package/plugin.json: ${e.message}`);
        return errors;
    }

    if (typeof manifest.name !== "string" || !PLUGIN_NAME_RE.test(manifest.name) || manifest.name.length > 64) {
        errors.push("plugin.json 'name' must match ^[A-Za-z0-9][A-Za-z0-9_-]*$ and be <= 64 chars");
    }
    if (typeof manifest.version !== "string" || !SEMVER_RE.test(manifest.version) || manifest.version.length > 64) {
        errors.push("plugin.json 'version' must be valid semver <= 64 chars");
    }
    if (typeof manifest.description !== "string" || !manifest.description.trim() || manifest.description.length > 1024) {
        errors.push("plugin.json 'description' must be non-empty and <= 1024 chars");
    }
    if (!manifest.author?.name || typeof manifest.author.name !== "string") {
        errors.push("plugin.json 'author.name' is required");
    }

    const iface = manifest.extensions?.["com.openai"]?.interface;
    if (!iface || typeof iface !== "object") {
        errors.push("plugin.json missing extensions['com.openai'].interface");
    } else {
        if (!iface.displayName || !isSingleLine(iface.displayName) || iface.displayName.length > 30) {
            errors.push("interface.displayName must be single-line and <= 30 chars");
        }
        if (/\b(mcp|plugin)\b/i.test(iface.displayName || "")) {
            errors.push("interface.displayName must not include 'MCP' or 'Plugin'");
        }
        if (!iface.shortDescription || !isSingleLine(iface.shortDescription) || iface.shortDescription.length > 30) {
            errors.push(`interface.shortDescription must be single-line and <= 30 chars (got ${(iface.shortDescription || "").length})`);
        }
        if (!iface.longDescription || typeof iface.longDescription !== "string" || iface.longDescription.length > 4000) {
            errors.push("interface.longDescription must be non-empty and <= 4000 chars");
        }
        if (!iface.developerName || !isSingleLine(iface.developerName) || iface.developerName.length > 80) {
            errors.push("interface.developerName must be single-line and <= 80 chars");
        }
        if (!ALLOWED_CATEGORIES.has(iface.category)) {
            errors.push(`interface.category '${iface.category}' is not a supported OpenAI category`);
        }

        if (!Array.isArray(iface.capabilities) || iface.capabilities.length > 20) {
            errors.push("interface.capabilities must be an array with <= 20 items");
        } else {
            iface.capabilities.forEach((cap, idx) => {
                if (!cap || !isSingleLine(cap) || cap.length > 120) {
                    errors.push(`interface.capabilities[${idx}] must be non-empty single-line <= 120 chars`);
                }
            });
        }

        validateHttpsUrl("interface.websiteURL", iface.websiteURL, 1024, errors);
        validateHttpsUrl("interface.privacyPolicyURL", iface.privacyPolicyURL, 1024, errors);
        validateHttpsUrl("interface.termsOfServiceURL", iface.termsOfServiceURL, 1024, errors);
        validateHttpsUrl("interface.supportURL", iface.supportURL, 1024, errors);

        if (!Array.isArray(iface.defaultPrompt) || iface.defaultPrompt.length > 3) {
            errors.push("interface.defaultPrompt must be an array of at most 3 prompts");
        } else {
            const seen = new Set();
            iface.defaultPrompt.forEach((prompt, idx) => {
                if (!prompt || !isSingleLine(prompt) || prompt.length > 128) {
                    errors.push(`interface.defaultPrompt[${idx}] must be non-empty single-line <= 128 chars`);
                }
                if (/@/.test(prompt || "")) {
                    errors.push(`interface.defaultPrompt[${idx}] must not contain @mentions`);
                }
                const norm = String(prompt || "").normalize("NFC").trim().replace(/\s+/g, " ");
                if (seen.has(norm)) {
                    errors.push(`interface.defaultPrompt[${idx}] is duplicated`);
                }
                seen.add(norm);
            });
        }

        if (!HEX_COLOR_RE.test(iface.brandColor || "")) {
            errors.push("interface.brandColor must be a 6-digit hex color");
        } else {
            const ratio = contrastRatio(iface.brandColor, "#FFFFFF");
            if (ratio < 2) errors.push(`interface.brandColor contrast vs #FFFFFF is ${ratio.toFixed(2)} (< 2.0)`);
        }

        if (!HEX_COLOR_RE.test(iface.brandColorDark || "")) {
            errors.push("interface.brandColorDark must be a 6-digit hex color");
        } else {
            const ratio = contrastRatio(iface.brandColorDark, "#212121");
            if (ratio < 2) errors.push(`interface.brandColorDark contrast vs #212121 is ${ratio.toFixed(2)} (< 2.0)`);
        }

        validatePngAsset("interface.logo", iface.logo, errors);
        validatePngAsset("interface.composerIcon", iface.composerIcon, errors);
    }

    // Validate review materials the portal imports for remote MCP plugins
    const { review, publication } = manifest.extensions?.["com.openai"] ?? {};
    const isText = (value) => typeof value === "string" && value.trim().length > 0;
    for (const [kind, count, fields] of [
        ["positive", 5, ["description", "prompt", "tools_triggered", "expected_behavior"]],
        ["negative", 3, ["description", "prompt"]],
    ]) {
        const cases = review?.test_cases?.[kind];
        if (!Array.isArray(cases) || cases.length !== count) {
            errors.push(`review.test_cases.${kind} must have exactly ${count} cases`);
            continue;
        }
        cases.forEach((testCase, idx) => {
            for (const field of fields) {
                if (!isText(testCase?.[field])) {
                    errors.push(`review.test_cases.${kind}[${idx}].${field} must be a non-empty string`);
                }
            }
        });
    }
    if (!isText(publication?.release_notes)) {
        errors.push("publication.release_notes must be a non-empty string");
    }

    // Validate mcp.json
    const mcpJsonPath = path.join(PACKAGE_DIR, "mcp.json");
    if (!fs.existsSync(mcpJsonPath)) {
        errors.push("Missing package/mcp.json");
    } else {
        try {
            const mcp = JSON.parse(fs.readFileSync(mcpJsonPath, "utf-8"));
            const servers = mcp?.mcpServers;
            if (!servers || typeof servers !== "object" || Object.keys(servers).length === 0) {
                errors.push("mcp.json must declare at least one server under mcpServers");
            } else {
                for (const [serverName, entry] of Object.entries(servers)) {
                    if (entry?.type !== "streamable-http") {
                        errors.push(`mcpServers.${serverName}.type must be 'streamable-http'`);
                    }
                    validateHttpsUrl(`mcpServers.${serverName}.url`, entry?.url, 2048, errors);
                    const authType = entry?.extensions?.["com.openai"]?.auth?.type;
                    if (!["none", "oauth", "mixed"].includes(authType)) {
                        errors.push(`mcpServers.${serverName}.extensions['com.openai'].auth.type must be none, oauth, or mixed`);
                    }
                    if (entry?.headers && Object.keys(entry.headers).length > 0) {
                        errors.push(`mcpServers.${serverName} must not define nonempty headers for public submission`);
                    }
                }
            }
        } catch (e) {
            errors.push(`Invalid JSON in package/mcp.json: ${e.message}`);
        }
    }

    // Validate skills/
    const skillsRoot = path.join(PACKAGE_DIR, "skills");
    if (!fs.existsSync(skillsRoot) || !fs.statSync(skillsRoot).isDirectory()) {
        errors.push("Missing package/skills/ directory");
    } else {
        const entries = fs.readdirSync(skillsRoot, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("."));
        if (entries.length === 0) {
            errors.push("package/skills/ must contain at least one skill directory");
        }
        for (const dir of entries) {
            validateSkillFile(manifest.name, path.join(skillsRoot, dir.name), errors);
        }
    }

    return errors;
}

function buildZip() {
    fs.mkdirSync(DIST_DIR, { recursive: true });
    if (fs.existsSync(ZIP_PATH)) fs.unlinkSync(ZIP_PATH);

    const pyScript = `
import os, sys, zipfile
root, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, 'w', compression=zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames.sort()
        for fname in sorted(filenames):
            if fname.startswith('.'):
                continue
            full = os.path.join(dirpath, fname)
            rel = os.path.relpath(full, root).replace(os.sep, '/')
            zf.write(full, rel)
with zipfile.ZipFile(out, 'r') as zf:
    bad = [n for n in zf.namelist() if n.startswith('/') or '..' in n.split('/') or '\\\\' in n]
    if bad:
        raise SystemExit(f"Unsafe ZIP paths: {bad}")
    for info in zf.infolist():
        print(f"  {info.filename} ({info.file_size} bytes)")
`;

    const listing = execFileSync("python3", ["-c", pyScript, PACKAGE_DIR, ZIP_PATH], {
        encoding: "utf-8",
    });

    const stat = fs.statSync(ZIP_PATH);
    if (stat.size === 0 || stat.size > MAX_ZIP_BYTES) {
        throw new Error(`ZIP size out of range: ${stat.size} bytes`);
    }

    console.log(`Built ${path.relative(process.cwd(), ZIP_PATH)} (${stat.size} bytes):`);
    process.stdout.write(listing);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
    const validateOnly = process.argv.includes("--validate-only");
    const errors = validatePluginPackage();
    if (errors.length > 0) {
        console.error("OpenAI plugin package validation FAILED:");
        for (const err of errors) console.error(`  - ${err}`);
        process.exit(1);
    }
    console.log("OpenAI plugin package validation PASSED.");
    if (!validateOnly) {
        buildZip();
    }
}
