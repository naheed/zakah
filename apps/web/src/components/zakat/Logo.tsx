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

import type { MouseEventHandler } from "react";
import { Link } from "react-router-dom";

interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg";
  onClick?: MouseEventHandler;
}

const sizeClasses = {
  sm: "h-4",
  md: "h-5",
  lg: "h-7",
};

export function Logo({ className = "", size = "md", onClick }: LogoProps) {
  return (
    <Link to="/" onClick={onClick} className={`block hover:opacity-80 transition-opacity ${className}`}>
      <img src="/logo-light.svg" alt="ZakatFlow" width={3124} height={397} className={`${sizeClasses[size]} w-auto max-w-none dark:hidden`} />
      <img src="/logo-dark.svg" alt="ZakatFlow" width={3124} height={397} className={`${sizeClasses[size]} hidden w-auto max-w-none dark:block`} />
    </Link>
  );
}
