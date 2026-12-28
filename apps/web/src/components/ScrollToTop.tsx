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

import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollToTop(): null {
    const { pathname, hash } = useLocation();

    useEffect(() => {
        // Links such as /privacy#chatgpt open at their section, including after a lazy route mounts
        const id = hash.slice(1);
        if (!id) {
            window.scrollTo(0, 0);
            return;
        }
        const scrollToSection = () => {
            const section = document.getElementById(id);
            if (!section) return false;
            section.scrollIntoView();
            return true;
        };
        if (scrollToSection()) return;

        const observer = new MutationObserver(() => {
            if (scrollToSection()) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, [pathname, hash]);

    return null;
}
