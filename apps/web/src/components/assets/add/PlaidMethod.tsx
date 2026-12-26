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
import { Spinner } from '@phosphor-icons/react';
import { useState } from 'react';
import { type LinkKind, usePlaidLink } from '@/hooks/usePlaidLink';
import type { NewStatement } from '@/lib/statements';
import { Button } from '@/components/ui/button';

const KINDS: Record<LinkKind, string> = { bank: 'Link a bank or credit card', investments: 'Link a brokerage or retirement account' };

interface PlaidMethodProps {
    /** Leave out to let the person choose */
    kind?: LinkKind;
    /** The accounts are only for saving, so do not link a bank when they could not be saved */
    mustSave?: boolean;
    onLinked: (statements: NewStatement[]) => void | Promise<void>;
}

export function PlaidMethod({ kind, mustSave, onLinked }: PlaidMethodProps) {
    const { openPlaidLink, status, isLoading, error } = usePlaidLink();
    const [chosen, setChosen] = useState<LinkKind>();
    const [isSaving, setIsSaving] = useState(false);
    const isBusy = isLoading || isSaving;

    const link = async (choice: LinkKind) => {
        setChosen(choice);
        const statements = await openPlaidLink(choice, { mustSave });
        if (!statements) return;
        setIsSaving(true);
        try {
            await onLinked(statements);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-4">
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <div className="flex flex-wrap gap-4">
                {(kind ? [kind] : Object.keys(KINDS) as LinkKind[]).map(choice => (
                    <Button key={choice} variant="outline" className="h-auto min-h-12 whitespace-normal" onClick={() => link(choice)} disabled={isBusy}>
                        {isBusy && chosen === choice && <Spinner className="animate-spin" />}
                        {isBusy && chosen === choice ? (status === 'loading_token' ? 'Opening Plaid...' : 'Reading your accounts...') : KINDS[choice]}
                    </Button>
                ))}
            </div>
            <p className="text-sm text-muted-foreground">
                You sign in through Plaid, so we never see your bank password. We read your balances once and then disconnect.
            </p>
        </div>
    );
}
