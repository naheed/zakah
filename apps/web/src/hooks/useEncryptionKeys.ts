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

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import { useAccountKeyVersion } from '@/lib/accountKey';
import { encryptData } from '@/lib/encryption';
import { getSavingKeys, loadReportKeys, openText, type ReportKeys } from '@/lib/savedReports';

/** The keys of a signed-in person's reports. `lib/savedReports.ts` says which key is used when. */
export function useEncryptionKeys() {
  const { user } = useAuth();
  // Refreshing the session makes a new user object
  const userId = user?.id;
  const keyVersion = useAccountKeyVersion();
  const keys = useRef<ReportKeys>({ account: null, browser: null });
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let isCurrent = true;
    setStatus('loading');
    keys.current = { account: null, browser: null };
    if (userId) {
      loadReportKeys(userId).then(loaded => {
        if (!isCurrent) return;
        keys.current = loaded;
        setStatus('ready');
      }).catch(error => {
        console.error('Error loading encryption keys:', error);
        if (isCurrent) setStatus('failed');
      });
    }
    return () => { isCurrent = false; };
  }, [userId, keyVersion]);

  /** The key to save with, or null when it can't be reached */
  const getSavingKey = useCallback(async () => {
    if (!userId) return null;
    try {
      const { keys: loaded, ...saving } = await getSavingKeys(userId);
      keys.current = loaded;
      return saving;
    } catch (error) {
      console.error('No key to save with:', error);
      return null;
    }
  }, [userId]);

  const encrypt = useCallback(async (data: unknown): Promise<string | null> => {
    const saving = await getSavingKey();
    return saving && encryptData(data, saving.key);
  }, [getSavingKey]);

  const decrypt = useCallback(async (text: string): Promise<unknown | null> => {
    const opened = await openText(text, keys.current);
    if (opened !== null || keys.current.account || !userId) return opened;
    // The account can have got its key after this page looked for one
    try {
      keys.current = await loadReportKeys(userId);
    } catch (error) {
      console.error('Error loading encryption keys:', error);
    }
    return openText(text, keys.current);
  }, [userId]);

  return { isReady: status === 'ready', hasFailed: status === 'failed', getSavingKey, encrypt, decrypt };
}
