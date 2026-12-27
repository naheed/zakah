/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectClient, type ToolArgs } from './helpers/client.js';

/** What an assistant sends for the Ahmed example on the methodology page. */
const AHMED: ToolArgs = {
    cash: 100000,
    retirement_total: 200000,
    stocks: 150000,
    gold_jewelry: 10000,
    loans: 5000,
    monthly_mortgage: 2000,
    living_expenses: 3000,
    over_59_half: false,
};

let mcp: Awaited<ReturnType<typeof connectClient>>;
beforeAll(async () => { mcp = await connectClient(); });
afterAll(() => mcp.close());

describe('Ahmed example through calculate_zakat', () => {
    it.each([
        ['hanafi', {}, 347500, 32000, 7887.5],
        ['shafii', {}, 450000, 0, 11250],
        ['bradford', {}, 155000, 10000, 3625],
        ['bradford', { over_59_half: true }, 215000, 10000, 5125],
        ['amja', {}, 230000, 10000, 5500],
        ['qaradawi', { rental_income: 24000 }, 299000, 32000, 8475],
    ])('%s %o', async (madhab, changes, totalAssets, totalLiabilities, zakatDue) => {
        const { structuredContent } = await mcp.call('calculate_zakat', { ...AHMED, madhab, ...changes });
        expect(structuredContent).toMatchObject({ methodologyId: madhab, totalAssets, totalLiabilities });
        expect(structuredContent.zakatDue).toBeCloseTo(zakatDue, 2);
    });
});
