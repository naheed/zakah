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
import { usePlaidLink } from '@/hooks/usePlaidLink';
import { Button } from '@/components/ui/button';

interface PlaidMethodProps {
    onSuccess: () => void;
}

export function PlaidMethod({ onSuccess }: PlaidMethodProps) {
    const { openPlaidLink, status, isLoading, error } = usePlaidLink();

    const handleConnect = async () => {
        if ((await openPlaidLink()).success) onSuccess();
    };

    return (
        <div className="space-y-6">
            <p className="text-muted-foreground">
                You sign in to your bank in a window from Plaid, the service that makes the link. We never see your bank password.
            </p>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button onClick={handleConnect} disabled={isLoading}>
                {isLoading && <Spinner className="animate-spin" />}
                {status === 'exchanging' ? 'Reading your accounts...' : status === 'loading_token' ? 'Opening Plaid...' : 'Choose your bank'}
            </Button>
        </div>
    );
}
