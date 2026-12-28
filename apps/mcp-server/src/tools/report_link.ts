/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { ZakatFormData } from "@zakatflow/core";
import { DEFAULT_CURRENCY } from "../currency.js";
import { encryptForLink, getDayKey, LINK_DAYS } from "../link_keys.js";
import type { MetalPrices } from "../prices.js";

/** The website opens a link for everyone who has it. */
export const REPORT_LINK_PRIVACY_NOTE =
    `This link contains the amounts entered, so anyone who has it can see them. It stops opening after ${LINK_DAYS} days, and can be turned off on the page it opens.`;

export const NO_REPORT_LINK_NOTE = "A report link can't be made right now. Try again in a few minutes.";

export type McpClientSource = "claude" | "chatgpt" | "mcp";

const getWebsite = () =>
    process.env.CLIENT_URL || (process.env.NODE_ENV === "development" ? "http://localhost:8080" : "https://zakatflow.org");

/**
 * Build a link that opens the report in the ZakatFlow web app, or null if it can't be encrypted right now.
 *
 * The report is after the #, which browsers do not send to a server, and encrypted for the key of the day. See
 * link_keys.ts. `data=1` tells the website and the cards that this is a report link.
 *
 * It carries the prices of the estimate, so that the report shows the same nisab and total on any later day.
 * Without the day's prices it carries none, and the website uses its own.
 *
 * Strips zero, empty, false, and default fields to keep URLs short while
 * preserving explicit non-default selections such as `nisabStandard: 'gold'`.
 */
export async function buildReportLink(
    formData: ZakatFormData,
    prices: MetalPrices,
    utm?: { source: string; medium: string }
): Promise<string | null> {
    const compactData: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(formData)) {
        if (value === 0 || value === "" || value === false) continue;
        if (key === "entryMethod" && value === "manual") continue;
        if (key === "isHousehold" && value === false) continue;
        if (key === "isSimpleMode" && value === false) continue;
        if (key === "calendarType" && value === "lunar") continue;
        if (key === "nisabStandard" && value === "silver") continue;
        if (key === "passiveInvestmentIntent" && value === "mudir") continue;
        if (key === "estimatedTaxRate" && value === 0.25) continue;
        if (key === "age" && value === 30) continue;
        if (key === "retirementWithdrawalAllowed" && value === true) continue;
        if (key === "retirementWithdrawalLimit" && value === 1) continue;
        if (key === "householdMembers") continue;
        compactData[key] = value;
    }
    if (prices.asOf) {
        const { gold, silver, asOf, currency = DEFAULT_CURRENCY } = prices;
        compactData.prices = { gold, silver, asOf, currency };
    }

    const dayKey = await getDayKey();
    if (!dayKey) return null;
    const report = await encryptForLink(JSON.stringify(compactData), dayKey);

    const params = new URLSearchParams({ data: "1" });
    if (utm) {
        params.set("utm_source", utm.source);
        params.set("utm_medium", utm.medium);
    }
    return `${getWebsite()}/?${params.toString()}#data=${report}`;
}

/** For results that must always have a link. The cards show no report button for it. */
export const websiteLink = () => `${getWebsite()}/`;
