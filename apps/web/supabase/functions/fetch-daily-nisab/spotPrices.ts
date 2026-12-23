const SPOT_API_URL = "https://api.gold-api.com/price";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface NisabRow {
    date: string;
    gold_price: number;
    silver_price: number;
    currency: string;
    meta: { source: string; ratio: number };
}

async function fetchSpot(symbol: "XAU" | "XAG"): Promise<{ price: number; updatedAt: Date }> {
    const response = await fetch(`${SPOT_API_URL}/${symbol}`);
    if (!response.ok) throw new Error(`Failed to fetch ${symbol}: ${response.status}`);

    const { price, currency, updatedAt } = await response.json();
    const updated = new Date(updatedAt);
    if (typeof price !== "number" || !(price > 0) || currency !== "USD") {
        throw new Error(`Unexpected ${symbol} price`);
    }
    // Fail visibly if the source stops updating, rather than saving old prices as new.
    if (!(Date.now() - updated.getTime() < MAX_AGE_MS)) {
        throw new Error(`${symbol} price is out of date: ${updatedAt}`);
    }
    return { price, updatedAt: updated };
}

/** Current gold and silver prices in USD per troy ounce. */
export async function fetchSpotPrices(): Promise<NisabRow> {
    const [gold, silver] = await Promise.all([fetchSpot("XAU"), fetchSpot("XAG")]);
    const oldest = new Date(Math.min(gold.updatedAt.getTime(), silver.updatedAt.getTime()));
    return {
        date: oldest.toISOString().slice(0, 10),
        gold_price: gold.price,
        silver_price: silver.price,
        currency: "USD",
        meta: { source: "gold-api.com", ratio: gold.price / silver.price },
    };
}
