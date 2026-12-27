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

import ReactGA from "react-ga4";

// Environment check
const IS_PROD = import.meta.env.PROD;
const GA_ID = import.meta.env.VITE_GOOGLE_ANALYTICS_ID;

/**
 * The part of an address that analytics may learn: the page, and the campaign that led to it.
 * The rest can hold the user's amounts, the key of a shared report, or their school of thought.
 */
export const publicAddress = (url: string): string => {
    const [, page, query = ""] = /^([^?#]*)(?:\?([^#]*))?/.exec(url)!;
    const campaign = query.split("&").filter((param) => param.startsWith("utm_")).join("&");
    return page.replace(/\/shared\/.*$/, "/shared") + (campaign && `?${campaign}`);
};

/** The titles of some pages name a method, and Google Analytics would read them by itself. */
const PAGE_TITLE = "ZakatFlow";

/**
 * Initialize Google Analytics
 * Should be called once in App.tsx
 */
export const initAnalytics = () => {
    if (IS_PROD && GA_ID) {
        // By default, GA reads the full address and title by itself
        ReactGA.initialize(GA_ID, {
            gtagOptions: { page_location: publicAddress(window.location.href), page_title: PAGE_TITLE },
        });
        console.log("[Analytics] Initialized GA4");
    } else {
        console.log("[Analytics] Local/Dev mode: Tracking disabled (Logs only)");
    }
};

/**
 * Track a page view
 * Automatically handled by usePageTracking hook, but exposed if needed.
 */
export const trackPageView = (rawPath: string) => {
    const path = publicAddress(rawPath);
    if (IS_PROD && GA_ID) {
        ReactGA.send({ hitType: "pageview", page: path, location: window.location.origin + path, title: PAGE_TITLE });
    } else {
        console.log(`[Analytics] Page View: ${path}`);
    }
};

/**
 * Track a custom event. Never pass the school of thought, the method, the nisab, an amount or a range of amounts,
 * because a school of thought can reveal religious belief.
 * @param category - The feature component (e.g., "Wizard", "Report")
 * @param action - The action performed (e.g., "Step Completed", "Feedback Given")
 * @param label - Optional details
 * @param value - Optional numeric value
 */
export const trackEvent = (
    category: string,
    action: string,
    label?: string,
    value?: number
) => {
    if (IS_PROD && GA_ID) {
        ReactGA.event({
            category,
            action,
            label,
            value,
        });
    } else {
        console.log(
            `[Analytics] Event: [${category}] ${action} ${label ? `(${label})` : ""} ${value ? `Value: ${value}` : ""
            }`
        );
    }
};

export const AnalyticsEvents = {
    WIZARD: {
        STEP_VIEW: "view_step",
        COMPLETE: "calculation_complete",
        DEEP_LINK: "deep_link_landed",
        JUMP_TO_STEP: "jump_to_step",
        HYDRATE: "deep_link_hydrate",
    },
    FEEDBACK: {
        SURVEY_CLICK: "survey_link_click",
    },
    SETTINGS: {
        CURRENCY_CHANGED: "currency_changed",
        STORAGE_MODE: "storage_mode_selected",
    },
    SHARE: {
        METHODOLOGY_LINK: "share_methodology_link",
        REPORT: "share_report",
    },
    EXPORT: {
        PDF: "export_pdf",
        CSV: "export_csv",
    },
    FILL_IN: {
        SOURCE: "fill_in_source",
    },
} as const;
