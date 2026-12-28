// Written by scripts/register-methods.mjs from countries/*.json and releases.json. Don't edit it: run `npm run build` in packages/core.
import country_us from './countries/us.json';
import country_gb from './countries/gb.json';
import country_au from './countries/au.json';

/** The countries that the website offers, in the order they are listed */
export const COUNTRY_FILES: unknown[] = [country_us, country_gb, country_au];

/** The country for people who have not chosen one */
export const DEFAULT_COUNTRY_FILE: unknown = country_us;

/** The countries whose currency and accounts the chat apps take, by ISO 3166 code */
export const CHAT_APP_COUNTRIES: string[] = ['US', 'GB'];
