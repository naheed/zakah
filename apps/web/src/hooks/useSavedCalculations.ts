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

import { getMetalPrices } from '@/lib/region';
import { useState, useCallback, useRef, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { useAuth } from './useAuth';
import { useEncryptionKeys } from './useEncryptionKeys';
import { ZakatFormData, Madhab, defaultFormData, calculateZakat } from '@zakatflow/core';
import { useNisab } from './useNisab';
import { useCurrency } from './useCurrency';
import { useMetalPrices } from './useMetalPrices';
import type { ReportPrices } from '@/lib/reportPrices';
import { updateShares } from '@/lib/reportShares';
import { isInOtherBrowser, openReport, sealReport, type ReportContent } from '@/lib/savedReports';
import { useToast } from './use-toast';
import { encryptData as encryptHistory, decryptData as decryptHistory } from '@/lib/unifiedEncryption';
import { getPersistenceMode, vault } from '@/lib/CryptoService';
// UUID removed in favor of crypto.randomUUID()

const HISTORY_STORAGE_KEY = 'zakat-guest-history';

export interface SavedCalculation {
  id: string;
  name: string;
  year_type: 'lunar' | 'gregorian';
  year_value: number;
  form_data: ZakatFormData;
  zakat_due: number;
  is_above_nisab: boolean;
  created_at: string;
  updated_at: string;
  version: number;
  encryption_version?: number;
  /** Missing in reports saved before 26 December 2026. */
  prices?: ReportPrices;
}

// Local storage decrypted item shape (session-encrypted)
interface LocalHistoryItem {
  id: string;
  name: string;
  formData: ZakatFormData;
  zakatDue?: number;
  isAboveNisab?: boolean;
  yearType?: 'lunar' | 'gregorian';
  yearValue?: number;
  prices?: ReportPrices;
  createdAt: string;
  updatedAt: string;
}

/** Whether a signed-in person chose "On this device only". Asked each time, because the choice can change on another page. */
const keepsOnDevice = async () => await getPersistenceMode() === 'local';

export function useSavedCalculations() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const { isReady, hasFailed, getSavingKey, encrypt, decrypt } = useEncryptionKeys();
  const { data: nisabData } = useNisab();
  const calculate = useCallback((formData: ZakatFormData) => {
    const { silver, gold } = getMetalPrices(nisabData, formData.currency);
    return calculateZakat(formData, silver, gold);
  }, [nisabData]);
  // Save what the report shows
  const { goldPrice, silverPrice, lastUpdated, isLoading: pricesLoading } = useMetalPrices();
  const currency = useCurrency();
  const shownPrices: ReportPrices = { gold: goldPrice, silver: silverPrice, currency, asOf: lastUpdated };
  const [calculations, setCalculations] = useState<SavedCalculation[]>([]);
  // Reports in the account that only another browser has the key to
  const [unopened, setUnopened] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  // Whose calculations have loaded: a user ID, or 'guest'
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  // Refs to prevent concurrent fetches and track initialization
  const isFetchingRef = useRef(false);
  const hasFetchedRef = useRef(false);

  /** Reports kept in this browser */
  const readDeviceReports = useCallback(async (): Promise<SavedCalculation[]> => {
    const historyRaw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!historyRaw) {
      return [];
    }

    const encryptedItems: string[] = JSON.parse(historyRaw);

    const decryptedItems = await Promise.all(
      encryptedItems.map(async (item) => {
        try {
          // Local history stores { id, name, formData, createdAt, updatedAt }
          // We need to map it to SavedCalculation
          const decrypted = await decryptHistory<LocalHistoryItem>(item);
          // Saved in another tab, whose session key we don't have
          if (!decrypted?.formData) return null;

          // Reconstruct calculation struct
          // We might not have zakat_due stored explicitly in local history payload in previous contexts?
          // In my plan, I said we'd store it.
          // Let's assume the payload matches what saveCalculation stores.

          // Determine zakat_due if missing (recalc)
          let zakatDue = decrypted?.zakatDue;
          let isAboveNisab = decrypted?.isAboveNisab;

          if (zakatDue === undefined && decrypted?.formData) {
            const res = calculate(decrypted.formData);
            zakatDue = res.zakatDue;
            isAboveNisab = res.isAboveNisab;
          }

          return {
            id: decrypted?.id,
            name: decrypted?.name,
            year_type: decrypted?.yearType || 'gregorian',
            year_value: decrypted?.yearValue || new Date().getFullYear(),
            form_data: decrypted?.formData,
            zakat_due: zakatDue,
            is_above_nisab: isAboveNisab,
            created_at: decrypted?.createdAt,
            updated_at: decrypted?.updatedAt,
            version: 1,
            encryption_version: 3,
            prices: decrypted?.prices
          } as SavedCalculation;
        } catch (e) {
          console.error("Failed to decrypt local item", e);
          return null;
        }
      })
    );

    return decryptedItems.filter((c): c is SavedCalculation => c !== null);
  }, [calculate]);

  const fetchCalculations = useCallback(async () => {
    // 1. Guest Mode: Fetch from Local Storage
    if (!user) {
      setLoading(true);
      try {
        setCalculations(await readDeviceReports());
        setLoadedFor('guest');
      } catch (e) {
        console.error("Error loading local history", e);
      } finally {
        setLoading(false);
      }
      return;
    }

    // 2. User Mode: Fetch from Cloud
    // Wait for encryption keys to be ready
    if (!isReady) {
      return;
    }

    // Prevent concurrent fetches
    if (isFetchingRef.current) {
      return;
    }

    isFetchingRef.current = true;
    setLoading(true);

    const isOnDevice = await keepsOnDevice();
    const onDevice = isOnDevice ? await readDeviceReports().catch(e => {
      console.error("Error loading local history", e);
      return [];
    }) : [];

    const { data, error } = await supabase
      .from('zakat_calculations')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error fetching calculations:', error);
      toast({
        title: 'Error',
        description: 'Could not load saved calculations.',
        variant: 'destructive',
      });
      // Reports in this browser open, and new ones are saved here, without the account
      if (isOnDevice) {
        setCalculations(onDevice);
        setLoadedFor(user.id);
      }
      setLoading(false);
      isFetchingRef.current = false;
      return;
    }

    const inOtherBrowser: string[] = [];
    const decryptedData = await Promise.all(
      (data || []).map(async (calc) => {
        const content = await openReport(calc, decrypt).catch(() => null);
        if (!content) {
          console.error('Failed to decrypt calculation:', calc.id);
          if (isInOtherBrowser(calc)) inOtherBrowser.push(calc.id);
          return null;
        }
        return {
          id: calc.id,
          name: content.name,
          year_type: content.yearType,
          year_value: content.yearValue,
          form_data: content.formData,
          zakat_due: content.zakatDue,
          is_above_nisab: content.isAboveNisab,
          created_at: calc.created_at,
          updated_at: content.savedAt ?? calc.updated_at,
          version: calc.version ?? 1,
          encryption_version: calc.encryption_version,
          prices: content.prices,
        } as SavedCalculation;
      })
    );

    // Filter out null values (failed decryptions)
    const inAccount = decryptedData.filter((c): c is SavedCalculation => c !== null)
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at));
    setUnopened(inOtherBrowser);
    // A report that was in the account before the person chose this device stays listed, unless a newer copy is here
    setCalculations([...onDevice, ...inAccount.filter(({ id }) => !onDevice.some(report => report.id === id))]);
    setLoadedFor(user.id);
    setLoading(false);
    isFetchingRef.current = false;
    hasFetchedRef.current = true;
  }, [user, toast, isReady, decrypt, readDeviceReports]);

  useEffect(() => {
    if (hasFailed) toast({ title: 'Error', description: 'Could not load saved calculations.', variant: 'destructive' });
  }, [hasFailed, toast]);

  // Trigger initial fetch when user state is resolved or guest mode
  // This ensures the calculations list is populated on mount
  useEffect(() => {
    // For cloud users, we wait for encryption keys (isReady)
    // For guests (!user), we can fetch immediately
    if (user && !isReady) return;

    if (!hasFetchedRef.current && !isFetchingRef.current) {
      fetchCalculations();
    }
  }, [fetchCalculations, user, isReady]);


  const saveCalculation = async (
    name: string,
    yearType: 'lunar' | 'gregorian',
    yearValue: number,
    formData: ZakatFormData,
    existingId?: string, // Optional ID for updates/local logic
    prices: ReportPrices = shownPrices
  ) => {
    const result = calculateZakat(formData, prices.silver, prices.gold);

    // 1. Guest, or a person who chose "On this device only": save in this browser
    const onDevice = !!user && await keepsOnDevice();
    if (!user || onDevice) {
      try {
        // Without the lasting key, the report could not be opened after the browser closes
        if (onDevice && !vault.isUnlocked && !await vault.restoreFromCache()) await vault.openForDevice();
        // Generate ID if missing
        const id = existingId || crypto.randomUUID();
        const now = new Date().toISOString();

        // Payload matches EncryptedPayload but extended for local storage
        const payload = {
          id,
          name,
          formData,
          zakatDue: result.zakatDue,
          isAboveNisab: result.isAboveNisab,
          yearType,
          yearValue,
          prices,
          createdAt: now,
          updatedAt: now // In a real update, we'd preserve created? Yes, but simplicity first.
        };

        // Use the same vault/session format as the calculator history writer
        const encrypted = await encryptHistory(payload);

        // Load + Append/Update
        const historyRaw = localStorage.getItem(HISTORY_STORAGE_KEY);
        const history: string[] = historyRaw ? JSON.parse(historyRaw) : [];

        // We need to find if ID exists. Decrypting everything is expensive but necessary unless we store unencrypted metadata.
        // Optimize: Check mapped "Index" in future. For now, brute force decrypt.
        // Actually, we can just prepend implementation from Context logic?
        // Since we claimed we'd move it here completely.

        let updatedHistory: string[] = [];

        // Optimization: If we have an existing ID, we try to find it? 
        // Without decrypting all, we can't find it.
        // So we MUST decrypt all.

        // Decrypt all
        const decryptedItems = await Promise.all(history.map(async h => {
          try { return await decryptHistory<LocalHistoryItem>(h); } catch { return null; }
        }));

        const cleanItems = decryptedItems.filter((i): i is LocalHistoryItem => i !== null);
        const existingIndex = cleanItems.findIndex((i) => i.id === id);

        if (existingIndex >= 0) {
          cleanItems[existingIndex] = { ...payload, createdAt: cleanItems[existingIndex].createdAt };
        } else {
          cleanItems.unshift(payload);
        }

        // Encrypt all
        updatedHistory = await Promise.all(cleanItems.map(i => encryptHistory(i)));

        const savedRecord: SavedCalculation = {
          id,
          name,
          year_type: yearType,
          year_value: yearValue,
          form_data: formData,
          zakat_due: result.zakatDue,
          is_above_nisab: result.isAboveNisab,
          created_at: now,
          updated_at: now,
          version: 1,
          encryption_version: 3,
          prices
        };

        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updatedHistory));

        await fetchCalculations(); // Refresh state

        return savedRecord;

      } catch (e) {
        console.error("Local save failed", e);
        return null;
      }
    }

    // 2. User Mode: Save to Cloud
    if (!isReady) {
      toast({
        title: 'Encryption not ready',
        description: 'Please wait for encryption to initialize.',
        variant: 'destructive',
      });
      return null;
    }

    // Encrypt everything, also the year
    const content: ReportContent = {
      formData,
      name,
      zakatDue: result.zakatDue,
      isAboveNisab: result.isAboveNisab,
      yearType,
      yearValue,
      prices,
    };

    const saving = await getSavingKey();
    if (!saving) {
      toast({
        title: 'Encryption failed',
        description: 'Could not encrypt your data.',
        variant: 'destructive',
      });
      return null;
    }

    // Upsert, because an ID can come from a report made as a guest, which the account doesn't have yet
    const { data, error } = await supabase
      .from('zakat_calculations')
      .upsert({
        ...(existingId ? { id: existingId } : {}),
        user_id: user.id,
        ...await sealReport(content, saving.key, saving.version),
      })
      .select()
      .single();

    if (error) {
      console.error('Error saving calculation:', error);
      toast({
        title: 'Error',
        description: 'Could not save calculation.',
        variant: 'destructive',
      });
      return null;
    }

    toast({
      title: 'Saved securely',
      description: `Your calculation has been encrypted and saved.`,
    });

    try {
      await updateShares(user.id, data.id, { name, formData, zakatDue: result.zakatDue, isAboveNisab: result.isAboveNisab, prices, savedAt: data.updated_at }, { encrypt, decrypt });
    } catch (cause) {
      console.error('Could not update the shared copies:', cause);
      toast({
        title: 'Your report is saved, but not where you shared it',
        description: 'People you shared it with still see the earlier version. Share it with them again to update it.',
        variant: 'destructive',
      });
    }

    await fetchCalculations();
    return data;
  };

  // Replaced explicit updateCalculation with unified saveCalculation logic above
  // but keeping wrapper for API compatibility if needed
  const updateCalculation = async (
    id: string,
    formData: ZakatFormData,
    name?: string,
    prices?: ReportPrices
  ) => {
    // Find existing metadata to preserve
    const existing = calculations.find(c => c.id === id);
    const calcName = name || existing?.name || 'Calculation';
    const calcYearType = existing?.year_type || 'gregorian';
    const calcYearValue = existing?.year_value || new Date().getFullYear();

    return saveCalculation(calcName, calcYearType, calcYearValue, formData, id, prices);
  };

  const deleteCalculation = async (id: string) => {
    // 1. In this browser
    const isOnDevice = !!user && await keepsOnDevice();
    if (!user || isOnDevice) {
      try {
        const historyRaw = localStorage.getItem(HISTORY_STORAGE_KEY);
        if (!historyRaw && !user) return false;

        const history = JSON.parse(historyRaw ?? '[]');
        // Decrypt to check ID? 
        // Or can we store ID in plaintext alongside encrypted blob?
        // "Encrypted session" usually returns a string.
        // Current format: string[] (Encrypted Blobs).
        // Complexity: O(N) decryption to delete.

        const decryptedItems = await Promise.all(history.map(async (h: string) => {
          try { return await decryptHistory<LocalHistoryItem>(h); } catch { return null; }
        }));

        const filtered = decryptedItems.filter((i): i is LocalHistoryItem => i !== null && i.id !== id);

        const reEncrypted = await Promise.all(filtered.map(i => encryptHistory(i)));

        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(reEncrypted));
        // An older copy can still be in the account
        if (!user) {
          await fetchCalculations();
          return true;
        }
      } catch (e) {
        return false;
      }
    }

    // 2. User Mode
    const { error } = await supabase
      .from('zakat_calculations')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id);

    if (error) {
      console.error('Error deleting calculation:', error);
      toast(isOnDevice ? {
        title: 'Deleted from this device',
        description: 'We could not reach your account. If an older copy is there, it shows in Reports again.',
        variant: 'destructive',
      } : {
        title: 'Error',
        description: 'Could not delete calculation.',
        variant: 'destructive',
      });
      // The copy in this browser is gone
      if (isOnDevice) await fetchCalculations();
      return false;
    }

    toast({
      title: 'Deleted',
      description: 'Calculation has been removed.',
    });

    await fetchCalculations();
    return true;
  };

  return {
    calculations,
    unopened,
    loading,
    hasFailed,
    // Saving earlier than this can miss the account or its encryption keys, lose a calculation's name and year,
    // or store a total at backup prices
    canSave: !authLoading && !pricesLoading && loadedFor === (user?.id ?? 'guest'),
    shownPrices,
    saveCalculation,
    updateCalculation,
    deleteCalculation,
    refreshCalculations: fetchCalculations,
  };
}

// Helper to get current lunar year (approximate)
export function getCurrentLunarYear(): number {
  const now = new Date();
  const gregorianYear = now.getFullYear();
  // Rough approximation: Hijri year ≈ Gregorian year - 622 + adjustment
  return Math.floor((gregorianYear - 622) * (33 / 32));
}

// Helper to get current gregorian year
export function getCurrentGregorianYear(): number {
  return new Date().getFullYear();
}

// Generate year name
export function generateYearName(yearType: 'lunar' | 'gregorian', yearValue: number): string {
  if (yearType === 'lunar') {
    return `${yearValue} AH`;
  }
  return `${yearValue}`;
}
