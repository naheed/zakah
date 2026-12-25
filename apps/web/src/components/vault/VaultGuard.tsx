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
 * 1. If vault needs setup → Show persistence choice → Show recovery phrase
 * 2. If vault needs phrase → Show recovery input
 * 3. If vault unlocked → Render children
 * 
 * Can be used to wrap protected routes/components.
 */

import { useState, useCallback, ReactNode } from 'react';
import { Spinner } from '@phosphor-icons/react';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';
import { PersistenceChoiceModal } from './PersistenceChoiceModal';
import { RecoveryPhraseDisplayModal } from './RecoveryPhraseDisplayModal';
import { RecoveryPhraseInputModal } from './RecoveryPhraseInputModal';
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

type SetupStep = 'idle' | 'choice' | 'phrase' | 'complete';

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

    // Setup flow state - tracks the multi-step setup independently from vault status
    const [setupStep, setSetupStep] = useState<SetupStep>('idle');
    const [generatedPhrase, setGeneratedPhrase] = useState<string>('');
    const [isInitializing, setIsInitializing] = useState(false);
    const [initError, setInitError] = useState<string | null>(null);
    const [setupDismissed, setSetupDismissed] = useState(false);

    // Determine if we should show the setup flow
    const needsSetup = status === 'needs_setup';
    const showSetupFlow = !setupDismissed && (needsSetup || (setupStep !== 'idle' && setupStep !== 'complete'));

    // Handle persistence mode selection
    const handlePersistenceChoice = useCallback(async (mode: PersistenceMode) => {
        setIsInitializing(true);
        setInitError(null);

        try {
            console.log('[VaultGuard] Initializing vault with mode:', mode);
            const result = await initializeVault(mode);
            setGeneratedPhrase(result.phrase ?? '');
            // With the key in the account, there is no phrase to write down
            setSetupStep(result.phrase ? 'phrase' : 'complete');
        } catch (error) {
            console.error('[VaultGuard] Initialization failed:', error);
            setInitError(error instanceof Error ? error.message : 'Failed to initialize vault');
        } finally {
            setIsInitializing(false);
        }
    }, [initializeVault]);

    const handleDismissSetup = useCallback(() => {
        setSetupDismissed(true);
        setSetupStep('idle');
    }, []);

    // Handle phrase confirmation
    const handlePhraseConfirm = useCallback(() => {
        console.log('[VaultGuard] Phrase confirmed, completing setup');
        setGeneratedPhrase(''); // Clear from memory immediately
        setSetupStep('complete');
    }, []);

    // Handle recovery phrase submission
    const handleRecoverySubmit = useCallback(async (phrase: string) => {
        await unlockVault(phrase);
    }, [unlockVault]);

    // Loading state
    if (status === 'loading') {
        return loadingFallback || (
            <div className="min-h-screen flex items-center justify-center bg-background">
                <Spinner className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    // Optional mode: allow children without vault if no setup has been started or if dismissed
    if (optional && needsSetup && (setupStep === 'idle' || setupDismissed)) {
        return <>{children}</>;
    }

    // Setup flow: Show modals on top of children
    if (showSetupFlow && setupStep !== 'complete') {
        // Start the setup flow if needed
        if (needsSetup && setupStep === 'idle') {
            // Auto-trigger setup flow
            setSetupStep('choice');
        }

        return (
            <>
                {children}

                {/* Step 1: Choose persistence mode */}
                <PersistenceChoiceModal
                    open={setupStep === 'choice'}
                    onSelect={handlePersistenceChoice}
                    onDismiss={handleDismissSetup}
                    isInitializing={isInitializing}
                    error={initError}
                />

                {/* Step 2: Display and confirm recovery phrase */}
                <RecoveryPhraseDisplayModal
                    open={setupStep === 'phrase'}
                    phrase={generatedPhrase}
                    onConfirm={handlePhraseConfirm}
                />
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
