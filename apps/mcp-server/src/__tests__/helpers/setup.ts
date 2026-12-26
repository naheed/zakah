import { setDayKey } from '../../link_keys.js';
import { linkKey } from './link_key.js';

setDayKey({ day: new Date().toISOString().slice(0, 10), publicKey: linkKey.publicKey });
