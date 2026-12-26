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

import type { ZakatMethodologyConfig } from '../types';
import { DEFAULT_METHOD, METHOD_FILES, METHOD_IDS, RELEASES } from '../methods.generated';

export { DEFAULT_METHOD, RELEASES };

/** Identifier of a released method: the name of its file in config/methods */
export type PresetId = (typeof METHOD_IDS)[number];

/**
 * Every method that a product offers, by its identifier. Each one is a JSON file in config/methods,
 * and config/releases.json says which product offers it. methodFiles.test.ts checks every file
 * against the schema, so they are not checked again each time the calculator starts.
 */
export const ZAKAT_PRESETS = METHOD_FILES as Record<string, ZakatMethodologyConfig>;

/** All available preset configurations as an array. */
export const AVAILABLE_PRESETS = Object.values(ZAKAT_PRESETS);
