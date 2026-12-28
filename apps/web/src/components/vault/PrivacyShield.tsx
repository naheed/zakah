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
import { CloudCheck, Lock } from '@phosphor-icons/react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useAuth } from '@/hooks/useAuth';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';

/** Says where the person's data is kept */
export function PrivacyShield() {
    const { user } = useAuth();
    const { persistenceMode } = usePrivacyVault();
    const [isOpen, setIsOpen] = useState(false);

    const isInAccount = !!user && !!persistenceMode && persistenceMode !== 'local';
    const Icon = isInAccount ? CloudCheck : Lock;

    return (
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
                <Button variant="ghost" size="sm" className="h-12 gap-2 px-3 font-normal text-muted-foreground">
                    <Icon aria-hidden className="h-4 w-4" weight="fill" />
                    {isInAccount ? 'In your account' : 'On this device'}
                </Button>
            </SheetTrigger>

            <SheetContent side="bottom" className="z-[100] h-auto space-y-6 rounded-t-lg md:mx-auto md:mb-4 md:max-w-sm md:rounded-lg">
                <SheetHeader className="text-left">
                    <SheetTitle>{isInAccount ? 'Your data is in your account' : 'Your data is on this device'}</SheetTitle>
                    <SheetDescription className="text-base">
                        {isInAccount ? 'It is encrypted in this browser before it is saved to your account.'
                            : `It is encrypted in this browser. If you clear the browser's data, it is lost.${user ? '' : ' Sign in to keep it in your account and open it on other devices.'}`}
                    </SheetDescription>
                </SheetHeader>
                <Button variant="outline" className="h-12 w-full" onClick={() => setIsOpen(false)}>Got it</Button>
                <Link to="/privacy" onClick={() => setIsOpen(false)} className="block text-center text-primary underline underline-offset-4 hover:no-underline">Privacy Policy</Link>
            </SheetContent>
        </Sheet>
    );
}
