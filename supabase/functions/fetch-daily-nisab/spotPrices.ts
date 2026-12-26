const SPOT_API_URL = "https://api.gold-api.com/price";
const SWISSQUOTE_API_URL = "https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument";
const REQUEST_TIMEOUT_MS = 8000;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface PoundPrices {
    gold_price: number;
    silver_price: number;
}

export interface NisabRow {
    date: string;
    gold_price: number;
    silver_price: number;
    currency: string;
    /** gbp holds the same prices in pounds. It is left out when the pound quotes fail. */
    meta: { source: string; ratio: number; fetched_at?: string; gbp?: PoundPrices };
}

function isReasonablePrice(symbol: "XAU" | "XAG", price: number): boolean {
    if (!Number.isFinite(price)) return false;
    return symbol === "XAU"
        ? price > 100 && price < 100_000
        : price > 1 && price < 10_000;
}

async function fetchSpot(symbol: "XAU" | "XAG"): Promise<{ price: number; updatedAt: Date }> {
    const response = await fetch(`${SPOT_API_URL}/${symbol}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Failed to fetch ${symbol}: ${response.status}`);

    const { price, currency, updatedAt } = await response.json();
    const updated = new Date(updatedAt);
    if (typeof price !== "number" || !isReasonablePrice(symbol, price) || currency !== "USD") {
        throw new Error(`Unexpected ${symbol} price`);
    }
    // Fail visibly if the source stops updating, rather than saving old prices as new.
    if (!(Date.now() - updated.getTime() < MAX_AGE_MS)) {
        throw new Error(`${symbol} price is out of date: ${updatedAt}`);
    }
    return { price, updatedAt: updated };
}

interface SwissquotePrice {
    spreadProfile?: string;
    bid?: number;
    ask?: number;
}

interface SwissquoteEntry {
    spreadProfilePrices?: SwissquotePrice[];
    ts?: number;
}

async function fetchSwissquote(symbol: "XAU" | "XAG", currency: "USD" | "GBP" = "USD"): Promise<{ price: number; updatedAt: Date }> {
    const response = await fetch(`${SWISSQUOTE_API_URL}/${symbol}/${currency}`, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Failed to fetch Swissquote ${symbol}: ${response.status}`);

    const entries = await response.json();
    if (!Array.isArray(entries) || entries.length === 0) {
        throw new Error(`Unexpected Swissquote ${symbol} response`);
    }

    for (const entry of entries as SwissquoteEntry[]) {
        const profiles = entry?.spreadProfilePrices;
        if (!Array.isArray(profiles) || profiles.length === 0) continue;

        const prime = profiles.find(
            (p) => p?.spreadProfile === "prime" && Number.isFinite(p.bid) && Number.isFinite(p.ask) && p.bid! > 0 && p.ask! > 0
        );
        const selected = prime ?? profiles.find(
            (p) => Number.isFinite(p?.bid) && Number.isFinite(p?.ask) && p.bid! > 0 && p.ask! > 0
        );
        if (!selected) continue;

        const mid = (selected.bid! + selected.ask!) / 2;
        if (!isReasonablePrice(symbol, mid)) {
            throw new Error(`Unexpected Swissquote ${symbol} price`);
        }

        const updatedAt = typeof entry.ts === "number" && Number.isFinite(entry.ts)
            ? new Date(entry.ts)
            : new Date();
        if (!(Date.now() - updatedAt.getTime() < MAX_AGE_MS)) {
            throw new Error(`Swissquote ${symbol} price is out of date`);
        }

        return { price: mid, updatedAt };
    }

    throw new Error(`No valid Swissquote quote for ${symbol}`);
}

/** Current gold and silver prices in USD per troy ounce from Swissquote BBO fallback. */
export async function fetchSwissquotePrices(): Promise<NisabRow> {
    const [gold, silver] = await Promise.all([fetchSwissquote("XAU"), fetchSwissquote("XAG")]);
    const oldest = new Date(Math.min(gold.updatedAt.getTime(), silver.updatedAt.getTime()));
    return {
        date: oldest.toISOString().slice(0, 10),
        gold_price: gold.price,
        silver_price: silver.price,
        currency: "USD",
        meta: {
            source: "swissquote",
            ratio: gold.price / silver.price,
            fetched_at: new Date().toISOString(),
        },
    };
}

/** Current gold and silver prices in pounds per troy ounce, or undefined so that a failure never blocks the dollar prices. */
async function fetchPoundPrices(): Promise<PoundPrices | undefined> {
    try {
        const [gold, silver] = await Promise.all([fetchSwissquote("XAU", "GBP"), fetchSwissquote("XAG", "GBP")]);
        return { gold_price: gold.price, silver_price: silver.price };
    } catch (error) {
        console.warn("Pound prices are not available:", error);
        return undefined;
    }
}

/** Current gold and silver prices in USD per troy ounce, with the pound prices in meta.gbp. */
export async function fetchSpotPrices(): Promise<NisabRow> {
    const [row, gbp] = await Promise.all([fetchDollarPrices(), fetchPoundPrices()]);
    return gbp ? { ...row, meta: { ...row.meta, gbp } } : row;
}

async function fetchDollarPrices(): Promise<NisabRow> {
    try {
        const [gold, silver] = await Promise.all([fetchSpot("XAU"), fetchSpot("XAG")]);
        const oldest = new Date(Math.min(gold.updatedAt.getTime(), silver.updatedAt.getTime()));
        return {
            date: oldest.toISOString().slice(0, 10),
            gold_price: gold.price,
            silver_price: silver.price,
            currency: "USD",
            meta: {
                source: "gold-api.com",
                ratio: gold.price / silver.price,
                fetched_at: new Date().toISOString(),
            },
        };
    } catch (primaryErr) {
        try {
            return await fetchSwissquotePrices();
        } catch {
            throw primaryErr;
        }
    }
}
