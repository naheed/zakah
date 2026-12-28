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

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import type { PersistenceMode } from '@/lib/CryptoService';

interface PersistenceChoiceModalProps {
    open: boolean;
    onSelect: (mode: PersistenceMode) => void;
    onDismiss?: () => void;
    isInitializing?: boolean;
    error?: string | null;
}

const PLACES = [
    { mode: 'cloud', name: 'In my account', text: 'Your accounts and donations open on any device. We keep their key for you, unless you choose in Settings to hold it yourself. A Zakat report opens only in the browser that saved it.' },
    { mode: 'local', name: 'On this device only', text: "If you clear this browser's data, it is lost." },
] as const;

/** Asks a signed-in person where to keep what they save. Neither place needs a recovery phrase. */
export function PersistenceChoiceModal({ open, onSelect, onDismiss, isInitializing = false, error }: PersistenceChoiceModalProps) {
    const [selected, setSelected] = useState<PersistenceMode>(null);

    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onDismiss?.()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="pr-6">Where should we keep your data?</DialogTitle>
                    <DialogDescription>It is encrypted in this browser before it is saved.</DialogDescription>
                </DialogHeader>

                <RadioGroup
                    aria-label="Where to keep your data"
                    value={selected ?? ''}
                    onValueChange={(mode) => setSelected(mode as PersistenceMode)}
                    disabled={isInitializing}
                    className="gap-0"
                >
                    {PLACES.map(({ mode, name, text }) => (
                        <label key={mode} htmlFor={`keep-${mode}`} className="flex min-h-14 cursor-pointer items-start gap-4 border-b border-border py-3">
                            <RadioGroupItem value={mode} id={`keep-${mode}`} className="mt-1 shrink-0" aria-labelledby={`keep-${mode}-name`} aria-describedby={`keep-${mode}-text`} />
                            <span>
                                <span id={`keep-${mode}-name`} className="block text-foreground">{name}</span>
                                <span id={`keep-${mode}-text`} className="block text-sm text-muted-foreground">{text}</span>
                            </span>
                        </label>
                    ))}
                </RadioGroup>

                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        This did not work. Please try again. Nothing you saved before was deleted.
                    </p>
                )}

                <Button onClick={() => selected && onSelect(selected)} disabled={!selected || isInitializing} className="h-12 w-full">
                    {isInitializing ? 'Setting up…' : 'Continue'}
                </Button>
            </DialogContent>
        </Dialog>
    );
}
