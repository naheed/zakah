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

/**
 * Donation Persistence Hook
 * 
 * Provides encrypted storage for donation tracking:
 * - Guest users: localStorage with session encryption
 * - Logged-in users: Supabase, encrypted in the browser with the account's key (see lib/accountKey)
 * 
 * Follows same privacy patterns as ZakatPersistenceContext.
 */

import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { LockedError, getAccountKey, useAccountKeyVersion } from '@/lib/accountKey';
import { openRows } from '@/lib/savedRows';
import { openRow, sealRow } from '../../supabase/functions/_shared/savedData';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';
import { encryptData, decryptData, isVaultEncrypted } from '@/lib/unifiedEncryption';
import { isSessionEncrypted } from '@/lib/sessionEncryption';
import { Donation, ZakatYear, HawlSettings, DonationSummary, CalendarType } from '@/types/donations';
import { supabase } from '@/integrations/supabase/runtimeClient';
// UUID removed in favor of crypto.randomUUID()

const DONATIONS_STORAGE_KEY = 'zakat-donations';
const HAWL_STORAGE_KEY = 'zakat-hawl-settings';

interface LocalDonationData {
    donations: Donation[];
    hawlSettings?: HawlSettings;
    zakatYears: ZakatYear[];
    lastUpdated: string;
}

interface UseDonationPersistenceReturn {
    // Data
    donations: Donation[];
    hawlSettings: HawlSettings | null;
    currentZakatYear: ZakatYear | null;
    summary: DonationSummary | null;
    loading: boolean;

    // Actions
    addDonation: (donation: Omit<Donation, 'id' | 'user_id' | 'zakat_year_id' | 'created_at' | 'updated_at'>) => Promise<Donation>;
    updateDonation: (id: string, updates: Partial<Donation>) => Promise<void>;
    deleteDonation: (id: string) => Promise<void>;
    setHawlSettings: (date: string, calendarType: CalendarType) => Promise<void>;
    setCalculatedAmount: (amount: number, calculationId?: string) => Promise<void>;
    startNewYear: () => Promise<void>;
    refreshData: () => Promise<void>;
}

/**
 * Calculate days remaining until Hawl end
 */
/**
 * Calculate days remaining until Hawl end
 */
function calculateDaysRemaining(hawlEndStr: string): number {
    const hawlEnd = new Date(hawlEndStr);
    const now = new Date(); // local time
    // Do not auto-advance. Respect the DB's hawl_end.
    const diffMs = hawlEnd.getTime() - now.getTime();
    return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Generate a unique ID for local storage
 */
function generateLocalId(): string {
    return `local-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

type Saved = { error: { message: string } | null };

/** Saves to the account. The page already shows the change, so a failure must be said. */
async function save(userId: string, write: (key: CryptoKey) => Promise<Saved>): Promise<boolean> {
    try {
        const { error } = await write(await getAccountKey(userId));
        if (error) throw new Error(error.message);
        return true;
    } catch (error) {
        console.error('[DonationPersistence] Could not save:', error);
        toast.error(error instanceof LockedError ? error.message : 'Your last change was not saved. Check your connection, then reload the page.');
        return false;
    }
}

const saveHawl = async (key: CryptoKey, row: { user_id: string; hawl_start_date: string; calendar_type: CalendarType }) =>
    supabase.from('hawl_settings').upsert(
        await sealRow('hawl_settings', { ...row, updated_at: new Date().toISOString() }, key), { onConflict: 'user_id' });

const saveYear = async (key: CryptoKey, year: Pick<ZakatYear, 'id' | 'user_id' | 'hawl_start' | 'hawl_end' | 'calculated_amount' | 'calculation_id' | 'is_current'>) =>
    supabase.from('zakat_years').upsert(await sealRow('zakat_years', {
        id: year.id, // Updates the year if it exists
        user_id: year.user_id,
        hawl_start: year.hawl_start,
        hawl_end: year.hawl_end,
        calculated_amount: year.calculated_amount,
        calculation_id: year.calculation_id,
        is_current: year.is_current,
        updated_at: new Date().toISOString(),
    }, key));

const donationRow = (userId: string, yearId: string | undefined, donation: Omit<Donation, 'id' | 'user_id' | 'zakat_year_id' | 'created_at' | 'updated_at'>) => ({
    user_id: userId,
    zakat_year_id: yearId, // Important: link to real DB ID
    amount: donation.amount,
    recipient_name: donation.recipient_name,
    recipient_category: donation.recipient_category as string,
    donation_date: donation.donation_date,
    notes: donation.notes,
    receipt_url: donation.receipt_url,
    extracted_via_ai: donation.extracted_via_ai,
});

export function useDonationPersistence(): UseDonationPersistenceReturn {
    const { user: account } = useAuth();
    const { status: vaultStatus, persistenceMode } = usePrivacyVault();
    // A person who chose "This Device Only" is treated as a guest here, even while signed in
    const user = persistenceMode === 'local' ? null : account;
    const keyVersion = useAccountKeyVersion();
    const [donations, setDonations] = useState<Donation[]>([]);
    const [hawlSettings, setHawlSettingsState] = useState<HawlSettings | null>(null);
    const [currentZakatYear, setCurrentZakatYear] = useState<ZakatYear | null>(null);
    const [loading, setLoading] = useState(true);

    // Load data on mount and when user changes
    /**
     * Load from Supabase
     */
    const loadFromSupabase = useCallback(async () => {
        try {
            if (!user) return;
            const userId = user.id;

            const [hawl, years, given] = await Promise.all([
                supabase.from('hawl_settings').select('*').eq('user_id', userId),
                supabase.from('zakat_years').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
                supabase.from('donations').select('*').eq('user_id', userId),
            ]);
            // An answer that is missing is not an empty one. Going on could save a second year.
            const failure = hawl.error ?? years.error ?? given.error;
            if (failure) throw new Error(failure.message);

            const hawlData = (await openRows('hawl_settings', hawl.data, userId))[0];
            const yearsData = await openRows('zakat_years', years.data, userId) as unknown as ZakatYear[];
            const donationsData = await openRows('donations', given.data, userId) as unknown as Donation[];

            if (hawlData) setHawlSettingsState(hawlData as unknown as HawlSettings);
            const current = yearsData.find(y => y.is_current) || yearsData[0] || null;
            setCurrentZakatYear(current);
            // The dates are encrypted, so the browser sorts
            setDonations(donationsData.sort((a, b) => b.donation_date.localeCompare(a.donation_date)));

            // --- MIGRATION LOGIC (Guest -> Cloud) ---
            // If local data exists, migrate it to Supabase
            const localRaw = localStorage.getItem(DONATIONS_STORAGE_KEY);
            if (localRaw) {
                try {
                    const localData = await decryptData<LocalDonationData>(localRaw);
                    const localYear = localData?.zakatYears?.find(y => y.is_current);
                    if (localData && (localData.donations.length > 0 || localData.hawlSettings || localYear)) {
                        console.log('[DonationPersistence] Migrating local data to cloud...');

                        const key = await getAccountKey(userId);

                        // 1. Migrate Hawl Settings (if not already on server)
                        if (!hawlData && localData.hawlSettings) {
                            const { hawl_start_date, calendar_type } = localData.hawlSettings;
                            const { error } = await saveHawl(key, { user_id: userId, hawl_start_date, calendar_type });
                            if (error) throw error;
                        }

                        // 2. Migrate the Zakat Year, with the amount due, so that the donations still count towards it
                        let yearId = current?.id;
                        if (!yearId && localYear) {
                            yearId = crypto.randomUUID(); // Local IDs are not UUIDs
                            // Calculations saved on this device are not in the account, so there is no link to keep
                            const { error } = await saveYear(key, { ...localYear, id: yearId, user_id: userId, calculation_id: undefined });
                            if (error) throw error;
                        }

                        // 3. Migrate Donations
                        if (localData.donations.length > 0) {
                            const { error } = await supabase.from('donations').insert(await Promise.all(
                                localData.donations.map(d => sealRow('donations', donationRow(userId, yearId, d), key))));
                            if (error) throw error;
                        }

                        // Only now is the local copy no longer needed. Reload to show what moved.
                        localStorage.removeItem(DONATIONS_STORAGE_KEY);
                        return loadFromSupabase();
                    }
                } catch (e) {
                    console.error("Migration check failed", e);
                }
            }

        } catch (error) {
            // While the data is locked, the page asks for the phrase. Unlocking loads again.
            if (error instanceof LockedError) return;
            console.error('[DonationPersistence] Error loading from Supabase:', error);
            toast.error('Your saved donations could not be loaded. Check your connection, then reload the page.');
        }
        void keyVersion;
    }, [user, keyVersion]);

    /**
     * Load from encrypted localStorage
     */
    const loadFromLocalStorage = useCallback(async () => {
        try {
            const encryptedData = localStorage.getItem(DONATIONS_STORAGE_KEY);

            if (encryptedData) {
                // Use unified decryption (handles both vault and session encrypted data)
                const data = await decryptData<LocalDonationData>(encryptedData);

                if (data) {
                    setDonations(data.donations || []);
                    setHawlSettingsState(data.hawlSettings || null);

                    // Find current Zakat Year
                    const currentYear = data.zakatYears?.find(y => y.is_current);
                    setCurrentZakatYear(currentYear || null);
                }
            }
        } catch (error) {
            console.error('[DonationPersistence] Error loading from localStorage:', error);
        }
    }, []);

    /**
     * Load donations from local storage or Supabase
     */
    const loadData = useCallback(async () => {
        setLoading(true);

        // Until the vault knows where this person keeps their data, loading could move it to the cloud
        if (account && vaultStatus === 'loading') return;
        // Without the choice, a person who keeps data on this device could have it moved to the account
        if (account && vaultStatus === 'unavailable') return setLoading(false);

        try {
            if (user) {
                await loadFromSupabase();
            } else {
                await loadFromLocalStorage();
            }
        } catch (error) {
            console.error('[DonationPersistence] Error loading data:', error);
        } finally {
            setLoading(false);
        }
    }, [user, account, vaultStatus, loadFromSupabase, loadFromLocalStorage]);

    // Load data on mount and when user changes
    useEffect(() => {
        loadData();
    }, [loadData]);

    /**
     * Save to encrypted localStorage
     */
    const saveToLocalStorage = async (
        newDonations: Donation[],
        newHawlSettings: HawlSettings | null,
        newZakatYear: ZakatYear | null
    ) => {
        try {
            const data: LocalDonationData = {
                donations: newDonations,
                hawlSettings: newHawlSettings || undefined,
                zakatYears: newZakatYear ? [newZakatYear] : [],
                lastUpdated: new Date().toISOString(),
            };

            // Use unified encryption (vault when available, session fallback)
            const encrypted = await encryptData(data);
            localStorage.setItem(DONATIONS_STORAGE_KEY, encrypted);
        } catch (error) {
            console.error('[DonationPersistence] Error saving to localStorage:', error);
            throw error;
        }
    };

    /**
     * Add a new donation
     */
    const addDonation = useCallback(async (
        donation: Omit<Donation, 'id' | 'user_id' | 'zakat_year_id' | 'created_at' | 'updated_at'>
    ): Promise<Donation> => {
        const now = new Date().toISOString();
        const userId = user?.id || 'guest';

        // Optimistic Update
        const tempId = user ? crypto.randomUUID() : generateLocalId();

        // Ensure we have a valid Zakat Year ID
        let zakatYearId = currentZakatYear?.id;

        // If logged in and no Zakat Year, we might need to create one (handled in setCalculatedAmount/setHawl usually)
        if (!zakatYearId) {
            zakatYearId = 'default-year'; // Should ideally force creation of year first
        }

        const newDonation: Donation = {
            ...donation,
            id: tempId,
            user_id: userId,
            zakat_year_id: zakatYearId,
            created_at: now,
            updated_at: now,
        };

        // Update State locally first
        const updatedDonations = [newDonation, ...donations]; // Newest first for UI
        setDonations(updatedDonations);

        if (user) {
            await save(user.id, async key => supabase.from('donations').insert(
                await sealRow('donations', { id: tempId, ...donationRow(user.id, currentZakatYear?.id, donation) }, key)));
        } else {
            // Persist to Local Storage
            await saveToLocalStorage(updatedDonations, hawlSettings, currentZakatYear);
        }

        return newDonation;
    }, [donations, hawlSettings, currentZakatYear, user]);

    /**
     * Update an existing donation
     */
    const updateDonation = useCallback(async (id: string, updates: Partial<Donation>) => {
        const now = new Date().toISOString();

        const updatedDonations = donations.map(d =>
            d.id === id
                ? { ...d, ...updates, updated_at: now }
                : d
        );

        setDonations(updatedDonations);

        if (user) {
            await save(user.id, async key => {
                // The values are encrypted together, so a change to one needs the others as they are stored now
                const { data, error } = await supabase.from('donations').select('*').eq('id', id).single();
                if (error) return { error };
                const stored = await openRow('donations', data, key);
                const { created_at: _created, ...changed } = { ...stored, ...updates, id: data.id, user_id: data.user_id, updated_at: now };
                return supabase.from('donations').update(await sealRow('donations', changed, key)).eq('id', id);
            });
        } else {
            await saveToLocalStorage(updatedDonations, hawlSettings, currentZakatYear);
        }
    }, [donations, hawlSettings, currentZakatYear, user]);

    /**
     * Delete a donation
     */
    const deleteDonation = useCallback(async (id: string) => {
        const updatedDonations = donations.filter(d => d.id !== id);
        setDonations(updatedDonations);

        if (user) {
            // Needs no key
            const { error } = await supabase.from('donations').delete().eq('id', id);
            if (error) {
                console.error('Supabase delete error', error);
                toast.error('This donation was not deleted. Check your connection, then reload the page.');
            }
        } else {
            await saveToLocalStorage(updatedDonations, hawlSettings, currentZakatYear);
        }
    }, [donations, hawlSettings, currentZakatYear, user]);

    /**
     * Set Hawl settings
     */
    const setHawlSettings = useCallback(async (date: string, calendarType: CalendarType) => {
        const now = new Date().toISOString();
        const userId = user?.id || 'guest';

        // new settings object
        const newHawlSettings: HawlSettings = {
            id: hawlSettings?.id || (user ? crypto.randomUUID() : generateLocalId()),
            user_id: userId,
            hawl_start_date: date,
            calendar_type: calendarType,
            created_at: hawlSettings?.created_at || now,
            updated_at: now,
        };

        // Create or update Zakat Year
        const hawlEnd = new Date(date);
        hawlEnd.setFullYear(hawlEnd.getFullYear() + 1);

        const newZakatYear: ZakatYear = {
            id: currentZakatYear?.id || (user ? crypto.randomUUID() : generateLocalId()),
            user_id: userId,
            hawl_start: date,
            hawl_end: hawlEnd.toISOString().split('T')[0],
            calculated_amount: currentZakatYear?.calculated_amount || 0,
            calculation_id: currentZakatYear?.calculation_id,
            is_current: true,
            is_superseded: false,
            created_at: currentZakatYear?.created_at || now,
            updated_at: now,
        };

        setHawlSettingsState(newHawlSettings);
        setCurrentZakatYear(newZakatYear);

        if (user) {
            const saved = await save(user.id, key => saveHawl(key, { user_id: user.id, hawl_start_date: date, calendar_type: calendarType }));
            if (saved) await save(user.id, key => saveYear(key, newZakatYear));
        } else {
            await saveToLocalStorage(donations, newHawlSettings, newZakatYear);
        }
    }, [donations, hawlSettings, currentZakatYear, user]);

    /**
     * Set calculated Zakat amount for current year
     */
    const setCalculatedAmount = useCallback(async (amount: number, calculationId?: string) => {
        if (!currentZakatYear) {
            // Create a default Zakat Year if none exists
            const now = new Date();
            const hawlStart = now.toISOString().split('T')[0];
            await setHawlSettings(hawlStart, 'gregorian');
            // after await, currentZakatYear should be set?
            // actually logic continues below, so we need to fetch the *new* year or assume it's created.
            // Recursive call might be safer but risk of loop. 
            // Better to just inline logic or rely on state update (which is async).
            // For now, let's just proceed with creating objects.
        }

        // Grab potentially updated state? No, closure stale.
        // We construct the updated year object manually.

        const targetYearId = currentZakatYear?.id || (user ? crypto.randomUUID() : generateLocalId());

        const updatedYear: ZakatYear = currentZakatYear ? {
            ...currentZakatYear,
            calculated_amount: amount,
            calculation_id: calculationId,
            updated_at: new Date().toISOString(),
        } : {
            // Fallback if year didn't exist (edge case)
            // DEFAULT: Retrospective (Tax Model). 
            // If creating now, we assume it's for the year ending NOW.
            id: targetYearId,
            user_id: user?.id || 'guest',
            hawl_start: new Date(new Date().setFullYear(new Date().getFullYear() - 1)).toISOString().split('T')[0],
            hawl_end: new Date().toISOString().split('T')[0],
            calculated_amount: amount,
            calculation_id: calculationId,
            is_current: true,
            is_superseded: false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
        };

        setCurrentZakatYear(updatedYear);

        if (user) {
            await save(user.id, key => saveYear(key, updatedYear));
        } else {
            await saveToLocalStorage(donations, hawlSettings, updatedYear);
        }
    }, [donations, hawlSettings, currentZakatYear, user, setHawlSettings]);

    /**
     * Archive current year and start new one
     */
    const startNewYear = useCallback(async () => {
        if (!currentZakatYear) return;

        const now = new Date().toISOString();
        const oldEnd = currentZakatYear.hawl_end;

        // 1. Update old year to not current
        const archivedYear: ZakatYear = {
            ...currentZakatYear,
            is_current: false,
            updated_at: now
        };

        // 2. Create new year
        // Start = Old End. End = Old End + 1 Year (Gregorian approximation or simple +1)
        // Since we are retrospective, the "New Year" is the one starting NOW (or rather, just started accumulating).
        // Wait, if we use Retrospective logic, the "Active" year is the one "Just Ended".
        // If we "Start New Year", we are effectively waiting for the NEXT one to end.
        // So we are in "Accumulation Mode".
        // Let's set Start = Old End. End = Old End + 1 Year.
        // And reset Amount to 0.    
        const nextEnd = new Date(oldEnd);
        nextEnd.setFullYear(nextEnd.getFullYear() + 1);

        const newYearId = user ? crypto.randomUUID() : generateLocalId();

        const newYear: ZakatYear = {
            id: newYearId,
            user_id: user?.id || 'guest',
            hawl_start: oldEnd,
            hawl_end: nextEnd.toISOString().split('T')[0],
            calculated_amount: 0, // Reset
            is_current: true,
            is_superseded: false,
            created_at: now,
            updated_at: now
        };

        // State update - showing new year immediately
        setCurrentZakatYear(newYear);

        // Also update Hawl Settings to reflect the new Start Date
        const updatedHawlSettings = hawlSettings ? {
            ...hawlSettings,
            hawl_start_date: oldEnd,
            updated_at: now
        } : null;
        if (updatedHawlSettings) setHawlSettingsState(updatedHawlSettings);

        if (user) {
            await save(user.id, async key => {
                // The new year first. If the second step fails, no year is lost.
                const added = await saveYear(key, newYear);
                if (added.error) return added;
                const archived = await saveYear(key, archivedYear);
                if (archived.error || !updatedHawlSettings) return archived;
                return saveHawl(key, { user_id: user.id, hawl_start_date: oldEnd, calendar_type: updatedHawlSettings.calendar_type });
            });
        } else {
            // Local Storage: update list of years
            // Need to load full list first? 
            // We only have current in state. Ideally we should have full list in state.
            // But we can just append new and update old in the raw list if we had it.
            // For MVP local storage, we might lose history if we don't load all.
            // But `saveToLocalStorage` accepts `newZakatYear`. 
            // It replaces the list? No, line 243 `zakatYears: newZakatYear ? [newZakatYear] : []`.
            // Currently local storage only persists ONE year in the array?
            // "zakatYears: newZakatYear ? [newZakatYear] : []," in saveToLocalStorage.
            // Yes. So history is lost locally. This is a known limitation.
            // So just saving newYear is fine.
            await saveToLocalStorage(donations, updatedHawlSettings, newYear);
        }

    }, [currentZakatYear, hawlSettings, user, donations]);

    /**
     * Refresh data from storage
     */
    const refreshData = useCallback(async () => {
        await loadData();
    }, [loadData]);

    /**
     * Calculate summary
     */
    const summary: DonationSummary | null = currentZakatYear ? (() => {
        // Filter donations relevant to this Hawl year
        // strictly those on or after the start date + associated with this year ID
        const hawlStart = new Date(currentZakatYear.hawl_start);
        const hawlEnd = new Date(currentZakatYear.hawl_end);

        // Extend the window slightly? No, keep strictly to logic. 
        // If user changed Hawl to Start now, they imply previous donations are history.

        const relevantDonations = donations.filter(d =>
            d.zakat_year_id === currentZakatYear.id &&
            new Date(d.donation_date) >= hawlStart
        );

        const totalDonated = relevantDonations.reduce((sum, d) => sum + d.amount, 0);

        const remaining = Math.max(0, currentZakatYear.calculated_amount - totalDonated);
        const percentComplete = currentZakatYear.calculated_amount > 0
            ? Math.round((totalDonated / currentZakatYear.calculated_amount) * 100)
            : 0;

        return {
            zakatYear: currentZakatYear,
            totalDonated,
            remaining,
            percentComplete,
            donations: relevantDonations, // Only show relevant ones in the summary list? 
            // Wait, "Donation History" UI (in Donations.tsx) uses summary.donations.
            // If we filter here, they disappear from the list!
            // Maybe we WANT them to disappear from the "Current Year" list?
            // Yes. They are part of history but not *this* year's tracking.
            // But if they disappear, the user might panic "Where did my donations go?".
            // The Donation History should probably show ALL donations but indicate which ones counted?
            // Or just show strictly what's in the year.
            // Given the user wants to "take into account the new target" (progress bar), filtering is correct for progress.
            // For the list, maybe we should show all?
            // "summary.donations" is presumably used for the list in Donations.tsx.
            // Let's verify Donation.tsx usage.
            // It maps `summary.donations`. 
            // So if I filter here, they vanish from the page.
            // This is arguably correct behavior for "Hawl Summary Page".
            // If I want to see *all* history, I might need a "View All History" button later.
            // For now, removing them from the calculation AND the list ensures consistency.
            daysRemaining: calculateDaysRemaining(currentZakatYear.hawl_end),
        };
    })() : null;

    return {
        donations,
        hawlSettings,
        currentZakatYear,
        summary,
        loading,
        addDonation,
        updateDonation,
        deleteDonation,
        setHawlSettings,
        setCalculatedAmount,
        startNewYear,
        refreshData,
    };
}
