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

import type { Madhab } from '@zakatflow/core';

/** What sets each method apart, in one line. The test beside this file checks every claim against the calculator. */
export const METHOD_SUMMARIES: Record<Madhab, string> = {
    bradford: '30% of long-term shares. Retirement accounts from age 59½. Jewelry counts.',
    amja: 'Assembly of Muslim Jurists of America. Long-term shares and jewelry are left out.',
    tahir_anwar: 'Hanafi. Your full retirement balance counts at any age. Jewelry counts.',
    qaradawi: 'From Fiqh al-Zakah. 30% of long-term shares, 10% of rent. Jewelry is left out.',
    hanafi: 'Jewelry counts. 12 months of mortgage and student loan payments are taken off.',
    shafii: 'Debts are not taken off. Jewelry is left out.',
    maliki: '12 months of mortgage and student loan payments are taken off. Jewelry is left out.',
    hanbali: '12 months of mortgage and student loan payments are taken off. Jewelry is left out.',
    uk_nzf: "Based on NZF's published guidance. 25% of long-term shares, pensions by type of fund. Jewelry counts.",
};
