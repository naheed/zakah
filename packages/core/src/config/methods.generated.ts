// Written by scripts/register-methods.mjs from methods/*.json and releases.json. Don't edit it: run `npm run build` in packages/core.
import bradford from './methods/bradford.json';
import amja from './methods/amja.json';
import tahir_anwar from './methods/tahir_anwar.json';
import qaradawi from './methods/qaradawi.json';
import hanafi from './methods/hanafi.json';
import shafii from './methods/shafii.json';
import maliki from './methods/maliki.json';
import hanbali from './methods/hanbali.json';
import uk_nzf from './methods/uk_nzf.json';
import nzf_australia from './methods/nzf_australia.json';

/** The methods that at least one product offers. A method file that is not on a release list is left out. */
export const METHOD_IDS = ['bradford', 'amja', 'tahir_anwar', 'qaradawi', 'hanafi', 'shafii', 'maliki', 'hanbali', 'uk_nzf', 'nzf_australia'] as const;

export const METHOD_FILES: Record<(typeof METHOD_IDS)[number], unknown> = { bradford, amja, tahir_anwar, qaradawi, hanafi, shafii, maliki, hanbali, uk_nzf, nzf_australia };

/** The method for people who have not chosen one */
export const DEFAULT_METHOD = 'bradford';

/** The methods that each product offers, in the order they are listed */
export const RELEASES = {
    website: ['bradford', 'amja', 'tahir_anwar', 'qaradawi', 'hanafi', 'shafii', 'maliki', 'hanbali', 'uk_nzf', 'nzf_australia'],
    chat_apps: ['bradford', 'hanafi', 'shafii', 'maliki', 'hanbali', 'amja', 'qaradawi', 'tahir_anwar', 'uk_nzf'],
} as const;
