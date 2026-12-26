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

import { ZakatMethodologyConfig } from './types';
import { DEFAULT_METHOD, ZAKAT_PRESETS } from './presets';

/** Used when a methodology is missing or fails validation. config/releases.json names the method. */
export const DEFAULT_CONFIG: ZakatMethodologyConfig = ZAKAT_PRESETS[DEFAULT_METHOD];

/**
 * What an optional ZMCS field means when a methodology leaves it out.
 *
 * The calculators read a rule from the methodology first and from here second. They must not
 * hold a rate, an age or a methodology's name of their own: see docs/architecture/ZMCS.md.
 */
export const RULE_DEFAULTS = {
    retirement: {
        /** US law: 26 U.S.C. § 72(t) for the penalty, § 408A(d) for Roth earnings. */
        penalty_free_age: 59.5,
        roth_earnings_tax_free_age: 59.5,
        exemption_age: 59.5,
        post_threshold_method: 'net_accessible',
        post_threshold_rate: 0.30,
        penalty_rate: 0.10,
        flat_tax_rate: 0.30,
        pension_vested_rate: 1.0,
        unspecified_fund_rate: 1.0,
        roth_contributions_rate: 1.0,
        roth_earnings_rate: 1.0,
        distributions_rate: 1.0,
        unvested_match_rate: 0.0,
    },
    investments: { dividends_rate: 1.0 },
    debts_owed_to_user: { bad_debt_recovery_rate: 1.0 },
    illiquid_assets: { rate: 1.0 },
    trusts: { revocable_rate: 1.0, irrevocable_rate: 1.0, inaccessible_irrevocable_rate: 0.0, clat_rate: 0.0 },
} as const;
