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
 * VaultGuard
 * 
 * Orchestrates the Privacy Vault flow:
 * 1. If vault needs setup → Guests: keep data on this device. Signed in: show persistence choice
 * 2. If vault needs phrase → Show recovery input
 * 3. If vault unlocked → Render children
 * 
 * Can be used to wrap protected routes/components.
 */

import { Fragment, useEffect, useState, useCallback, ReactNode } from 'react';
import { Spinner } from '@phosphor-icons/react';
import { useAuth } from '@/hooks/useAuth';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';
import { PersistenceChoiceModal } from './PersistenceChoiceModal';
import { RecoveryPhraseInputModal } from './RecoveryPhraseInputModal';
import { AnalyticsEvents, trackEvent } from '@/lib/analytics';
import type { PersistenceMode } from '@/lib/CryptoService';

interface VaultGuardProps {
    children: ReactNode;
    /** 
     * Optional fallback to show while vault is loading.
     * If not provided, shows a centered spinner.
     */
    loadingFallback?: ReactNode;
    /**
     * If true, allows children to render without vault setup.
     * Useful for pages where vault is optional (calculator first experience).
     */
    optional?: boolean;
}

export function VaultGuard({
    children,
    loadingFallback,
    optional = false
}: VaultGuardProps) {
    const {
        status,
        initializeVault,
        unlockVault
    } = usePrivacyVault();

    const { user } = useAuth();
    const [isInitializing, setIsInitializing] = useState(false);
    const [initError, setInitError] = useState<string | null>(null);
    const [setupDismissed, setSetupDismissed] = useState(false);

    const needsSetup = !optional && status === 'needs_setup';
    const opensOnDevice = needsSetup && !user;

    const handlePersistenceChoice = useCallback(async (mode: PersistenceMode) => {
        setIsInitializing(true);
        setInitError(null);

        try {
            await initializeVault(mode);
            // Without an account, nobody chose anything
            if (user && mode) trackEvent('Settings', AnalyticsEvents.SETTINGS.STORAGE_MODE, mode);
        } catch (error) {
            console.error('[VaultGuard] Initialization failed:', error);
            setInitError(error instanceof Error ? error.message : 'Failed to initialize vault');
        } finally {
            setIsInitializing(false);
        }
    }, [initializeVault, user]);

    // Without an account there is only this device, so there is nothing to ask
    useEffect(() => {
        if (opensOnDevice) void handlePersistenceChoice('local');
    }, [opensOnDevice, handlePersistenceChoice]);

    // Handle recovery phrase submission
    const handleRecoverySubmit = useCallback(async (phrase: string) => {
        await unlockVault(phrase);
    }, [unlockVault]);

    // Loading state
    if (status === 'loading' || (opensOnDevice && !initError)) {
        return loadingFallback || (
            <div className="min-h-[calc(100dvh-4rem)] flex items-center justify-center bg-background">
                <Spinner className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    if (needsSetup) {
        return (
            <>
                {opensOnDevice && (
                    <p role="alert" className="bg-destructive/10 px-4 py-3 text-center text-sm text-foreground">
                        This browser can&apos;t keep saved data. What you add here may be lost when you close it.
                    </p>
                )}
                {/* The page reads its data again once the person has chosen where it is kept */}
                <Fragment key="setup">{children}</Fragment>
                {!opensOnDevice && (
                    <PersistenceChoiceModal
                        open={!setupDismissed}
                        onSelect={handlePersistenceChoice}
                        onDismiss={() => setSetupDismissed(true)}
                        isInitializing={isInitializing}
                        error={initError}
                    />
                )}
            </>
        );
    }

    // Never offer setup here: the account may already have a key
    if (status === 'unavailable') {
        return (
            <>
                <p role="alert" className="bg-destructive/10 px-4 py-3 text-center text-sm text-foreground">
                    Your saved data can&apos;t be opened right now. Check your connection, then reload the page.
                </p>
                {children}
            </>
        );
    }

    // Needs recovery phrase (existing user on new device)
    if (status === 'needs_phrase') {
        return (
            <>
                {children}
                <RecoveryPhraseInputModal
                    open={true}
                    onSubmit={handleRecoverySubmit}
                />
            </>
        );
    }

    // Unlocked or setup complete: render children normally
    return <>{children}</>;
}
