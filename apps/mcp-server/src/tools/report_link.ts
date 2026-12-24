/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { ZakatFormData } from "@zakatflow/core";

/** The link encodes the amounts but does not hide them. */
export const REPORT_LINK_PRIVACY_NOTE =
    "This link contains the amounts entered, so anyone who has it can see them.";

export type McpClientSource = "claude" | "chatgpt" | "mcp";

/**
 * Build a compact, UTF-8-safe base64 deep-link URL to the ZakatFlow web app.
 *
 * Strips zero, empty, false, and default fields to keep URLs short while
 * preserving explicit non-default selections such as `nisabStandard: 'gold'`.
 */
export function buildCompactReportLink(
    formData: ZakatFormData,
    utm?: { source: string; medium: string }
): string {
    const isDev = process.env.NODE_ENV === "development";
    const baseUrl =
        process.env.CLIENT_URL ||
        (isDev ? "http://localhost:8080" : "https://zakatflow.org");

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

    const encoded = Buffer.from(JSON.stringify(compactData), "utf8").toString("base64");
    const params = new URLSearchParams({ data: encoded });
    if (utm) {
        params.set("utm_source", utm.source);
        params.set("utm_medium", utm.medium);
    }
    return `${baseUrl}?${params.toString()}`;
}
