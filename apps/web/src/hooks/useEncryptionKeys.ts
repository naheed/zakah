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

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from './useAuth';
import { decryptData, encryptData, generateSymmetricKey, retrieveSymmetricKey, storeSymmetricKey } from '@/lib/encryption';

/** The key that this browser encrypts a signed-in person's reports with. */
export function useEncryptionKeys() {
  const { user } = useAuth();
  const [key, setKey] = useState<CryptoKey | null>(null);

  useEffect(() => {
    let isCurrent = true;
    setKey(null);
    const load = async () => {
      let stored = await retrieveSymmetricKey();
      if (!stored) {
        stored = await generateSymmetricKey();
        await storeSymmetricKey(stored);
      }
      if (isCurrent) setKey(stored);
    };
    if (user) load().catch(error => console.error('Error initializing encryption keys:', error));
    return () => { isCurrent = false; };
  }, [user]);

  const encrypt = useCallback(async (data: unknown): Promise<string | null> => {
    if (!key) {
      console.error('No symmetric key available for encryption');
      return null;
    }
    return encryptData(data, key);
  }, [key]);

  const decrypt = useCallback(async (encryptedData: string): Promise<unknown | null> => {
    if (!key) {
      console.error('No symmetric key available for decryption');
      return null;
    }
    try {
      return await decryptData(encryptedData, key);
    } catch (err) {
      console.error('Decryption failed:', err);
      return null;
    }
  }, [key]);

  return { isReady: !!key, encrypt, decrypt };
}
