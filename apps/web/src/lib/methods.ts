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

import { RELEASES, ZAKAT_PRESETS, type Madhab, type ZakatMethodologyConfig } from '@zakatflow/core';

/** The methods that the website offers, in the order it lists them */
export const METHODS: readonly Madhab[] = RELEASES.website;

/** Whether a name, such as one from an address, is a method that the website offers */
export const isMethod = (name: string | null | undefined): name is Madhab => METHODS.includes(name as Madhab);

type Follows = ZakatMethodologyConfig['meta']['follows'];

const KINDS: { follows: Follows; title: string; description: string }[] = [
    { follows: 'scholar', title: 'Scholars', description: 'The rulings of one scholar, with our reading where we found none.' },
    { follows: 'organization', title: 'Organizations', description: 'What an organization publishes, with our reading where we found nothing.' },
    { follows: 'school', title: 'Classical schools', description: 'The general position of a school (madhhab), not of one scholar today.' },
    { follows: undefined, title: 'Other methods', description: 'Their configs don\'t say whose rulings they follow.' },
];

/** The same methods by whose rulings they follow, which each method's config says. A kind without methods is left out. */
export const METHOD_KINDS = KINDS
    .map(({ follows, ...kind }) => ({ ...kind, methods: METHODS.filter((method) => ZAKAT_PRESETS[method].meta.follows === follows) }))
    .filter(({ methods }) => methods.length > 0);
