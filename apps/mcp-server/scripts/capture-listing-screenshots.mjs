// Capture the chat cards from a running ZakatFlow MCP server: the Claude directory carousel, or with --docs the
// pictures in docs/images.
//
//   node apps/mcp-server/scripts/capture-listing-screenshots.mjs <output-dir> [mcp-url] [--docs]
//
// Estimates on the live server are added to its usage totals. Use a local server to avoid that.
// Renders the server's own widget with its own tool results in a minimal MCP Apps host.
// Needs Playwright with Chromium (set CHROMIUM_PATH to use another build). Refuses to run on out-of-date metal prices unless
// ALLOW_STALE_PRICES=1, because the nisab is visible in the pictures.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const isForDocs = process.argv.includes("--docs");
const [outDir, url = "https://mcp.zakatflow.org/mcp"] = process.argv.slice(2).filter((arg) => arg !== "--docs");
if (!outDir) {
    console.error("Usage: capture-listing-screenshots.mjs <output-dir> [mcp-url] [--docs]");
    process.exit(1);
}

async function rpc(method, params) {
    const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    const body = await res.json();
    if (body.error || body.result?.isError) throw new Error(`${method}: ${JSON.stringify(body)}`);
    return body.result;
}
const call = (name, args) => rpc("tools/call", { name, arguments: args });

const { asOf } = (await call("get_market_prices", {})).structuredContent;
const ageDays = asOf ? (Date.now() - Date.parse(asOf)) / 86_400_000 : Infinity;
if (ageDays > 3 && process.env.ALLOW_STALE_PRICES !== "1") {
    console.error(`Metal prices are from ${asOf}. Update them before capturing.`);
    process.exit(1);
}

// One household's amounts in every picture, so that the carousel reads as one story.
async function getDirectoryShots() {
    const amounts = { cash: 25000, stocks: 40000, gold_jewelry: 5000 };
    const estimate = await call("calculate_zakat", { ...amounts, madhab: "bradford" });
    return {
        "1-estimate": estimate,
        "2-what-counted": estimate,
        "3-compare": await call("compare_madhabs", { ...amounts, methodologies: ["hanafi", "shafii", "bradford"] }),
        "4-correction": await call("calculate_zakat", {
            ...amounts, cash: 33000, madhab: "bradford", corrects: estimate.structuredContent.estimateRef,
        }),
    };
}

/** One card of each kind. The first three use the amounts of the examples in the README and docs/claude-connector.md. */
async function getDocsShots() {
    const amounts = { cash: 25000, stocks: 40000, loans: 3000 };
    const estimate = await call("calculate_zakat", { ...amounts, madhab: "bradford" });
    const { sessionId } = (await call("start_session", { madhab: "bradford" })).structuredContent;
    let session;
    const entries = [["cash", 20000], ["gold", 10000], ["stocks", 10000], ["active_trading", 5000, true], ["crypto", 4000], ["gold_jewelry", 2500]];
    for (const [assetType, amount, separateHolding] of entries) {
        session = await call("add_asset", {
            sessionId, assetType, amount, operation: "set", expectedRevision: session?.structuredContent.revision ?? 0, ...(separateHolding && { separateHolding }),
        });
    }
    return {
        estimate,
        "review-inputs": estimate,
        "corrected-estimate": await call("calculate_zakat", {
            cash: 25000, active_trading: 40000, loans: 3000, madhab: "bradford", corrects: estimate.structuredContent.estimateRef,
        }),
        comparison: await call("compare_madhabs", { cash: 15000, stocks: 50000, gold_jewelry: 5000, methodologies: ["hanafi", "shafii", "bradford"] }),
        "guided-session": session,
        nisab: await call("get_nisab_info", { methodology_id: "hanafi" }),
    };
}

const shots = await (isForDocs ? getDocsShots() : getDirectoryShots());
const widget = (await rpc("resources/read", { uri: "ui://zakatflow/calculator-widget.html" })).contents[0].text;

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
// 720 CSS px at 2x gives 1440px images; the directory asks for at least 1000px.
const page = await browser.newPage({ viewport: { width: 720, height: 1000 }, deviceScaleFactor: 2 });

for (const [name, result] of Object.entries(shots)) {
    await page.setContent('<body style="margin:0;background:#fff"><iframe style="border:0;width:720px;height:1000px"></iframe>');
    await page.evaluate(({ widget, result }) => {
        const frame = document.querySelector("iframe");
        window.onmessage = ({ data, source }) => {
            if (source !== frame.contentWindow || data?.jsonrpc !== "2.0") return;
            const send = (message) => source.postMessage({ jsonrpc: "2.0", ...message }, "*");
            if (data.method === "ui/initialize") {
                send({
                    id: data.id,
                    result: {
                        protocolVersion: data.params.protocolVersion,
                        hostInfo: { name: "listing-screenshots", version: "1.0.0" },
                        hostCapabilities: { openLinks: {} },
                        hostContext: { theme: "light" },
                    },
                });
            } else if (data.method === "ui/notifications/initialized") {
                send({ method: "ui/notifications/tool-result", params: result });
            } else if (data.id !== undefined && data.method) {
                send({ id: data.id, result: {} });
            }
        };
        frame.srcdoc = widget;
    }, { widget, result });

    const card = page.frameLocator("iframe").locator(".zf-card");
    await card.waitFor({ timeout: 10_000 });
    if (["2-what-counted", "review-inputs"].includes(name)) {
        await card.getByRole("button", { name: "Review inputs" }).click();
        await page.mouse.move(0, 0);
        await page.frameLocator("iframe").locator("body").evaluate(() => document.activeElement.blur());
    }
    await page.waitForTimeout(700); // let the bars finish animating
    await page.frameLocator("iframe").locator("#root").screenshot({ path: path.join(outDir, `${name}.png`) });
    console.log(`${name}.png`);
}
await browser.close();
