/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import type { MethodologyGuidance, ZakatMethodologyConfig } from './types';

export interface OurReading {
    /** Where the rule is in the config, such as "assets.crypto". */
    rule: string;
    /** What is ours, if a source gives the rest. Without it, the whole reason is ours. */
    note?: string;
}

/** The rules of a method that come from ZakatFlow's reading and not from a published source, so that every product can say so. */
export function getOurReadings({ thresholds, assets, liabilities }: ZakatMethodologyConfig): OurReading[] {
    const sections: [string, unknown][] = [
        ['thresholds.nisab', thresholds.nisab],
        ...Object.entries(assets).map(([name, section]): [string, unknown] => [`assets.${name}`, section]),
        ['liabilities', liabilities],
    ];
    return sections.flatMap(([rule, section]) => {
        const guidance = (section as { guidance?: MethodologyGuidance } | undefined)?.guidance;
        if (guidance?.our_reading) return [{ rule, note: guidance.our_reading }];
        return guidance?.basis === 'our_reading' ? [{ rule }] : [];
    });
}
