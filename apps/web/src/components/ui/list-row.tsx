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
import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { CaretRight } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

interface ListRowProps extends Omit<ComponentPropsWithoutRef<"button">, "title" | "value"> {
  title: ReactNode;
  detail?: ReactNode;
  value?: ReactNode;
  /** Opens a page. Without it the row is a button, also as the trigger of a dialog. */
  to?: string;
  destructive?: boolean;
}

/** One line of a list that opens something. The arrow shows that before anyone points at it. */
export const ListRow = forwardRef<HTMLButtonElement, ListRowProps>(function ListRow(
  { title, detail, value, to, destructive, className, ...props }, ref,
) {
  // On a phone the detail gets the full width, below the title and the value
  const isStacked = !!detail && !!value;
  const classes = cn("group grid min-h-14 w-full grid-cols-[minmax(0,1fr)_auto] content-center gap-x-4 border-b border-border py-3 text-left", className);
  const content = (
    <>
      <span className={cn("block break-words group-hover:underline group-hover:underline-offset-4", destructive ? "text-destructive" : "text-foreground")}>{title}</span>
      {detail && <span className={cn("col-start-1 row-start-2 block text-sm text-muted-foreground", isStacked && "max-sm:col-span-2")}>{detail}</span>}
      <span className={cn("col-start-2 row-start-1 flex items-center gap-2 tabular-nums text-foreground", detail && (isStacked ? "self-start sm:row-span-2 sm:self-auto" : "row-span-2"))}>
        {value}
        <CaretRight aria-hidden className="h-4 w-4 text-muted-foreground" />
      </span>
    </>
  );
  if (to) return <Link to={to} className={classes}>{content}</Link>;
  return <button ref={ref} type="button" className={classes} {...props}>{content}</button>;
});
