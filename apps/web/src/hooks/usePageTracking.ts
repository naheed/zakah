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
import { trackPageView } from "../lib/analytics";

/**
 * Hook to automatically track page views on route changes.
 * Must be used inside a Component rendered within <BrowserRouter>
 */
export const usePageTracking = () => {
    const location = useLocation();

    // Calculator steps are counted as events, not as page views
    const params = new URLSearchParams(location.search);
    params.delete('step');
    const search = params.toString();
    const path = location.pathname + (search && `?${search}`);

    useEffect(() => {
        trackPageView(path);
    }, [path]);
};
