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

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "@phosphor-icons/react";

interface PageTitleProps {
    title: string;
    description?: ReactNode;
    /** The page above this one. Pages in the main menu have none. */
    parent?: { to: string; label: string };
    /** Buttons beside the title */
    children?: ReactNode;
}

export function PageTitle({ title, description, parent, children }: PageTitleProps) {
    return (
        <div className="mb-8">
            {parent && (
                <Link to={parent.to} className="mb-4 inline-flex items-center gap-2 py-2 text-primary hover:underline">
                    <ArrowLeft className="h-4 w-4" />
                    {parent.label}
                </Link>
            )}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-foreground">{title}</h1>
                    {description && <p className="mt-2 text-muted-foreground">{description}</p>}
                </div>
                {children && <div className="flex items-center gap-2">{children}</div>}
            </div>
        </div>
    );
}
