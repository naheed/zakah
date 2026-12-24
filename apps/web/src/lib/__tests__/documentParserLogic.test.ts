/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { describe, it, expect } from 'vitest';
import { aggregateResults } from "@zakatflow/core";
import { ZakatFormData } from '@zakatflow/core';

describe('Document Parser Logic', () => {

    describe('aggregateResults', () => {
        it('should sum numerical values across objects', () => {
            const input: Partial<ZakatFormData>[] = [
                { cashOnHand: 100, checkingAccounts: 50 },
                { cashOnHand: 200, goldInvestmentValue: 500 },
                { checkingAccounts: 50 }
            ];

            const result = aggregateResults(input);

            expect(result).toEqual({
                cashOnHand: 300,
                checkingAccounts: 100,
                goldInvestmentValue: 500,
            });
        });

        it('should return empty object for empty input', () => {
            const result = aggregateResults([]);
            expect(result).toEqual({});
        });

        it('should handle single input', () => {
            const input: Partial<ZakatFormData>[] = [{ cashOnHand: 100 }];
            const result = aggregateResults(input);
            expect(result).toEqual({ cashOnHand: 100 });
        });
    });
});
