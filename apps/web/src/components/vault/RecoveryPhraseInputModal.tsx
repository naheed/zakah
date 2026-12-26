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

import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { validateRecoveryPhrase } from '@/lib/CryptoService';

const WORDS = 12;

/** Asks for the recovery phrase, on a new device or after the browser's data was cleared */
export function RecoveryPhraseInputModal({ open, onSubmit }: { open: boolean; onSubmit: (phrase: string) => Promise<void> }) {
    const [phrase, setPhrase] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const count = phrase.trim().split(/\s+/).filter(Boolean).length;

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        setError(null);

        const cleanPhrase = phrase.trim().toLowerCase();
        if (!validateRecoveryPhrase(cleanPhrase)) {
            setError('One of the words is misspelled or out of order. Please check them.');
            return;
        }

        setIsLoading(true);
        try {
            await onSubmit(cleanPhrase);
        } catch {
            setError('This phrase does not open your data. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Dialog open={open}>
            <DialogContent className="sm:max-w-md" hideCloseButton>
                <DialogHeader>
                    <DialogTitle>Enter your recovery phrase</DialogTitle>
                    <DialogDescription>These are the {WORDS} words you saved in Settings. They open your data on this device.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="recovery-phrase">Recovery phrase</Label>
                        <Textarea
                            id="recovery-phrase"
                            value={phrase}
                            onChange={(event) => { setPhrase(event.target.value); setError(null); }}
                            aria-describedby="recovery-phrase-count"
                            autoCapitalize="none"
                            autoComplete="off"
                            spellCheck={false}
                            className="min-h-24 font-mono"
                            disabled={isLoading}
                        />
                        <p id="recovery-phrase-count" className="text-sm text-muted-foreground">{count} of {WORDS} words</p>
                    </div>
                    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                    <Button type="submit" disabled={count !== WORDS || isLoading} className="h-12 w-full">
                        {isLoading ? 'Opening…' : 'Open my data'}
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
