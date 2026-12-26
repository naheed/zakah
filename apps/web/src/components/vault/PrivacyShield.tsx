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
import { Lock, CloudCheck, ShieldCheck, X } from '@phosphor-icons/react';
import { usePrivacyVault } from '@/hooks/usePrivacyVault';
import { useAuth } from '@/hooks/useAuth';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
    SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

export function PrivacyShield() {
    const { user } = useAuth();
    const { persistenceMode, status } = usePrivacyVault();
    const [isOpen, setIsOpen] = useState(false);

    // Determine state
    const isGuest = !user;
    const isManaged = persistenceMode === 'managed';
    const isSovereign = persistenceMode === 'sovereign';
    const isCloud = isManaged || isSovereign || persistenceMode === 'cloud';
    const isLocalUser = user && (persistenceMode === 'local' || !persistenceMode);

    // Icon & Color Logic
    let Icon = Lock;
    let colorClass = "text-muted-foreground";
    let bgClass = "bg-muted/10";
    let label = "On this device";

    if (isGuest) {
        Icon = Lock;
        colorClass = "text-tertiary";
        bgClass = "bg-tertiary/10 hover:bg-tertiary/10";
        label = "On this device";
    } else if (isSovereign) {
        Icon = ShieldCheck;
        colorClass = "text-primary";
        bgClass = "bg-primary/10 hover:bg-primary/10";
        label = "In your account";
    } else if (isManaged) {
        Icon = CloudCheck;
        colorClass = "text-primary";
        bgClass = "bg-primary/5 hover:bg-primary/10";
        label = "In your account";
    } else if (isCloud) {
        Icon = CloudCheck;
        colorClass = "text-success dark:text-success";
        bgClass = "bg-success/10 hover:bg-success/20";
        label = "In your account";
    } else if (isLocalUser) {
        Icon = Lock;
        colorClass = "text-muted-foreground";
        bgClass = "bg-muted/10 hover:bg-muted/20";
        label = "On this device";
    }

    return (
        <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
                <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                        "h-8 gap-2 rounded-full border border-transparent transition-all",
                        bgClass,
                        colorClass
                    )}
                >
                    <Icon className="w-4 h-4" weight="fill" />
                    <span className="text-sm font-semibold sr-only md:not-sr-only">{label}</span>
                </Button>
            </SheetTrigger>

            <SheetContent side="bottom" className="z-[100] rounded-t-lg md:rounded-lg md:mx-auto md:mb-4 md:max-w-sm h-auto min-h-[40vh] border-0 ring-1 ring-border/10">
                <SheetHeader className="text-left space-y-4">
                    <div className="flex items-center justify-center w-12 h-12 rounded-full bg-muted/20 mx-auto mb-2">
                        <Icon className={cn("w-6 h-6", colorClass)} weight="duotone" />
                    </div>

                    <SheetTitle className="text-center text-lg">
                        {isGuest ? 'Your data is on this device' : (isCloud ? 'Your data is in your account' : 'Your data is on this device')}
                    </SheetTitle>

                    <SheetDescription className="text-center text-base">
                        {isGuest && "It is encrypted in this browser. If you clear the browser's data, it is lost."}
                        {isCloud && "It is encrypted in this browser before it is saved to your account."}
                        {isLocalUser && "You are signed in, but chose to keep your data on this device only."}
                    </SheetDescription>
                </SheetHeader>

                <div className="py-8 space-y-6">
                    {/* Status Grid */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg bg-muted/10 space-y-2 border border-border/5">
                            <p className="text-sm font-semibold text-muted-foreground">Storage</p>
                            <p className="font-semibold flex items-center gap-2">
                                {isCloud ? <CloudCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                                {isCloud ? 'Cloud' : 'Browser'}
                            </p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/10 space-y-2 border border-border/5">
                            <p className="text-sm font-semibold text-muted-foreground">Recovery</p>
                            <p className="font-semibold flex items-center gap-2">
                                {isCloud ? <ShieldCheck className="w-4 h-4 text-success" /> : <X className="w-4 h-4 text-tertiary" />}
                                {isCloud ? 'Active' : 'None'}
                            </p>
                        </div>
                    </div>

                    {/* Hint */}
                    {isGuest && (
                        <div className="p-4 rounded-lg bg-primary/5 border border-primary/10 text-sm text-center text-primary">
                            Sign in to keep it in your account and open it on other devices.
                        </div>
                    )}
                </div>

                <div className="flex justify-center">
                    <Button variant="outline" className="w-full rounded-full" onClick={() => setIsOpen(false)}>
                        Got it
                    </Button>
                </div>
            </SheetContent>
        </Sheet>
    );
}
