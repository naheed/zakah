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
 */

import React, { useState } from 'react';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function SecuritySettings() {
    const { user } = useAuth();
    const { persistenceMode, status, initializeVault, startDevicePhrase, hasDevicePhrase } = usePrivacyVault();
    const [isUpgrading, setIsUpgrading] = useState(false);
    const [phrase, setPhrase] = useState<string | null>(null);
    const [finish, setFinish] = useState<(() => Promise<void>) | null>(null);
    const [hasCopied, setHasCopied] = useState(false);

    const isSovereign = persistenceMode === 'sovereign';
    // The phrase locks the key in the account. Data that stays on this device has its own key and phrase.
    const isManaged = !!user && persistenceMode === 'managed';

    const isOnDevice = !user || persistenceMode === 'local';
    const canMakeDevicePhrase = isOnDevice && (status === 'unlocked' || (!user && status === 'needs_setup'));

    const handleUpgrade = async () => {
        try {
            const result = await (isOnDevice ? startDevicePhrase() : initializeVault('sovereign'));
            if (!result.phrase || !result.finish) throw new Error('No recovery phrase was made');
            setPhrase(result.phrase);
            setFinish(() => result.finish!);
        } catch (error) {
            console.error('Recovery phrase failed:', error);
            toast.error('The recovery phrase could not be made. Please try again.');
        }
    };

    /** Only now does the phrase become the way in. Until then the account opens as before. */
    const handleSaved = async () => {
        try {
            await finish?.();
            toast.success(isOnDevice ? 'Your recovery phrase is ready to use' : 'Now only you hold the key');
            close();
        } catch (error) {
            console.error('Upgrade failed:', error);
            toast.error('The recovery phrase could not be saved. Your data opens as before.');
        }
    };

    const close = () => {
        setIsUpgrading(false);
        setPhrase(null);
        setFinish(null);
    };

    const copyPhrase = () => {
        if (!phrase) return;
        navigator.clipboard.writeText(phrase);
        setHasCopied(true);
        setTimeout(() => setHasCopied(false), 2000);
        toast.success('Recovery phrase copied to clipboard');
    };

    const [title, detail] = isSovereign
        ? ['Only you hold the key', "You open your data with your recovery phrase. We can't read it, and we can't get it back for you."]
        : isManaged
            ? ['We keep the key for you', 'Your data is encrypted, and it opens when you sign in.']
            : ['On this device only', 'Your data and its key stay in this browser.'];

    return (
        <section>
            <h2 className="text-lg font-semibold text-foreground">Security</h2>
            <div className="border-b border-border py-4">
                <p className="text-foreground">{title}</p>
                <p className="text-sm text-muted-foreground">{detail}</p>
                {isManaged && status === 'unlocked' && (
                    <>
                        <p className="mt-2 text-sm text-muted-foreground">
                            You can hold the key yourself. Then nobody else can open your data, and we can&apos;t help if you lose the key.
                        </p>
                        <Button variant="outline" className="mt-4" onClick={() => setIsUpgrading(true)}>Hold the key myself</Button>
                    </>
                )}
                {canMakeDevicePhrase && (
                    <>
                        <p className="mt-2 text-sm text-muted-foreground">
                            {hasDevicePhrase ? 'You have a recovery phrase. A new one replaces it.' : 'A recovery phrase is optional.'}
                            {' '}It opens your data if this browser loses the key. It can&apos;t bring back data after you clear this browser.
                            {!user && ' To keep a copy elsewhere, sign in.'}
                        </p>
                        <Button variant="outline" className="mt-4" onClick={() => setIsUpgrading(true)}>
                            {hasDevicePhrase ? 'Make a new recovery phrase' : 'Make a recovery phrase'}
                        </Button>
                    </>
                )}
            </div>

            <Dialog open={isUpgrading} onOpenChange={open => { if (!open) close(); }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle>{phrase ? 'Your recovery phrase' : isOnDevice ? 'Make a recovery phrase' : 'Hold the key yourself'}</DialogTitle>
                        <DialogDescription className="text-base">
                            {phrase
                                ? 'Keep these words somewhere safe, such as a password manager. Nothing changes until you say you saved them.'
                                : isOnDevice
                                    ? 'You get 12 words that open the data in this browser. Anyone who has them and this browser can read it.'
                                    : "You get 12 words that open your data on a new device. If you lose them, nobody can get your data back. You can't switch back."}
                        </DialogDescription>
                    </DialogHeader>

                    {phrase && (
                        <div className="space-y-4">
                            <p className="select-all break-words rounded-lg bg-muted p-4 font-mono">{phrase}</p>
                            <Button variant="outline" onClick={copyPhrase}>{hasCopied ? 'Copied' : 'Copy the phrase'}</Button>
                        </div>
                    )}

                    <DialogFooter className="gap-2">
                        {phrase
                            ? <Button onClick={handleSaved}>I saved the phrase</Button>
                            : (
                                <>
                                    <Button variant="outline" onClick={close}>Cancel</Button>
                                    <Button onClick={handleUpgrade}>Show my recovery phrase</Button>
                                </>
                            )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </section>
    );
}
