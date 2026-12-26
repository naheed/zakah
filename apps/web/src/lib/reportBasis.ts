/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { DEFAULT_CONFIG, ZAKAT_PRESETS, formatCurrency, parseDay, type ZakatFormData } from '@zakatflow/core';
import type { ReportPrices } from './reportPrices';

/**
 * What a saved report was calculated with, such as "Method: Hanafi. Gold $4,000.00 and silver $50.00
 * per ounce on December 26, 2026." Reports saved before prices were kept with them show only the method.
 */
export function describeReportBasis({ madhab }: Pick<ZakatFormData, 'madhab'>, prices?: ReportPrices): string {
    const method = `Method: ${(ZAKAT_PRESETS[madhab] ?? DEFAULT_CONFIG).meta.ui_label}.`;
    if (!prices) return method;
    const { gold, silver, currency, asOf } = prices;
    const day = asOf ? ` on ${parseDay(asOf).toLocaleDateString('en-US', { dateStyle: 'long' })}` : ', approximate';
    return `${method} Gold ${formatCurrency(gold, currency, 2)} and silver ${formatCurrency(silver, currency, 2)} per ounce${day}.`;
}
