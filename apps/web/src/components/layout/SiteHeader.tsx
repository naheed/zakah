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

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { List } from "@phosphor-icons/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Logo } from "@/components/zakat/Logo";
import { useAuth } from "@/hooks/useAuth";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { cn } from "@/lib/utils";

const PAGES = [
    { path: "/calculations", label: "Reports" },
    { path: "/donations", label: "Donations" },
    { path: "/assets", label: "Accounts" },
    { path: "/settings", label: "Settings" },
] as const;

const ACTION_ID = "site-header-action";

/** Puts a page's button in the header, for when the same button on the page is out of view. */
export function SiteHeaderAction({ children }: { children: ReactNode }) {
    const [slot, setSlot] = useState<HTMLElement | null>(null);
    useEffect(() => setSlot(document.getElementById(ACTION_ID)), []);
    return slot && createPortal(children, slot);
}

/** The same menu on every page, with or without an account. */
export function SiteHeader() {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const { user, loading, signOut } = useAuth();
    const { stepIndex, setStepIndex } = useZakatPersistence();
    const isHome = pathname === "/";
    const isInCalculator = isHome && stepIndex > 0;

    // The calculator gives its steps their own addresses, so on its own page only the step changes
    const openStep = (index: number) => (event: MouseEvent) => {
        setStepIndex(index);
        if (isHome) {
            event.preventDefault();
            window.scrollTo({ top: 0 });
        }
    };
    const calculate = openStep(stepIndex || 1);
    const signOutAndLeave = async () => {
        await signOut();
        navigate("/logout");
    };

    const name: string | undefined = user?.user_metadata?.full_name;
    const initials = (name?.split(" ").map((word) => word[0]).join("") || user?.email || "U").slice(0, 2).toUpperCase();
    const accountLabel = user && (
        <DropdownMenuLabel className="font-normal">
            {name && <p className="font-semibold">{name}</p>}
            <p className="truncate text-muted-foreground">{user.email}</p>
        </DropdownMenuLabel>
    );
    const signOutItem = <DropdownMenuItem onSelect={signOutAndLeave} className="py-3 text-base md:py-2">Sign out</DropdownMenuItem>;
    const navClass = (isActive: boolean) => cn(
        "rounded-lg px-3 py-2 hover:bg-accent",
        isActive ? "font-semibold text-foreground" : "text-muted-foreground",
    );

    return (
        // In the calculator the bar with its steps stays in view instead
        <header className={cn("group/header top-0 z-20 border-b border-border bg-background", !isInCalculator && "sticky")}>
            <div className="mx-auto flex h-16 max-w-4xl items-center gap-2 px-4">
                {/* Shows only the ZF where a page's button needs the room */}
                <Logo
                    size="md"
                    className="mr-auto shrink-0 overflow-hidden min-[375px]:max-[459px]:group-has-[#site-header-action>*]/header:w-[34px] lg:group-has-[#site-header-action>*]/header:w-[34px]"
                    onClick={openStep(0)}
                />
                {/* Only where the whole row fits. The menu has "Calculate" at every width. */}
                <div id={ACTION_ID} className="hidden min-[375px]:block md:hidden lg:block" />

                <nav aria-label="Main" className="hidden items-center md:flex">
                    <Link to="/" onClick={calculate} aria-current={isInCalculator ? "page" : undefined} className={navClass(isInCalculator)}>
                        Calculate
                    </Link>
                    {PAGES.map(({ path, label }) => (
                        <NavLink key={path} to={path} className={({ isActive }) => navClass(isActive)}>{label}</NavLink>
                    ))}
                </nav>

                <div className="hidden md:block">
                    {user ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" aria-label={`${initials}, your account`}>
                                    <Avatar className="h-8 w-8">
                                        <AvatarImage src={user.user_metadata?.avatar_url} alt="" />
                                        <AvatarFallback className="text-sm">{initials}</AvatarFallback>
                                    </Avatar>
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-64">
                                {accountLabel}
                                <DropdownMenuSeparator />
                                {signOutItem}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : !loading && (
                        <Link to="/auth" className={cn(navClass(pathname === "/auth"), "whitespace-nowrap text-primary")}>Sign in</Link>
                    )}
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="gap-2 px-3 md:hidden">
                            <List className="h-5 w-5" />
                            Menu
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64">
                        {accountLabel}
                        <DropdownMenuItem asChild className="py-3 text-base">
                            <Link to="/" onClick={calculate} aria-current={isInCalculator ? "page" : undefined}>Calculate</Link>
                        </DropdownMenuItem>
                        {PAGES.map(({ path, label }) => (
                            <DropdownMenuItem key={path} asChild className="py-3 text-base">
                                <NavLink to={path} className={({ isActive }) => cn(isActive && "font-semibold")}>{label}</NavLink>
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        {user ? signOutItem : (
                            <DropdownMenuItem asChild className="py-3 text-base text-primary focus:text-primary">
                                <Link to="/auth">Sign in</Link>
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}
