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

/** Totals shown where ZakatFlow is shared */
export const metrics = {
    global: (assets: string, zakat: string) =>
        `We've helped evaluate ${assets} in assets and calculate ${zakat} in Zakat.`,
    referral: (assets: string, zakat: string) =>
        `Through your shares, people evaluated ${assets} in assets and calculated ${zakat} in Zakat.`,
} as const;
