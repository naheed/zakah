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

import { RELEASES, type Madhab } from '@zakatflow/core';

/** The methods that the website offers, in the order it lists them */
export const METHODS: readonly Madhab[] = RELEASES.website;

/** Whether a name, such as one from an address, is a method that the website offers */
export const isMethod = (name: string | null | undefined): name is Madhab => METHODS.includes(name as Madhab);
