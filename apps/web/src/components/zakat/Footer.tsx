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

import { Link } from "react-router-dom";
import { AnalyticsEvents, trackEvent } from "@/lib/analytics";

interface FooterProps {
  className?: string;
}

export function Footer({ className = "" }: FooterProps) {
  return (
    <footer className={`py-6 px-4 border-t border-border ${className}`}>
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 text-sm text-muted-foreground mb-3">
          <Link
            to="/methodology"
            className="text-primary hover:underline"
          >
            Methodology
          </Link>
          <Link
            to="/privacy"
            className="text-primary hover:underline"
          >
            Privacy
          </Link>
          <Link
            to="/terms"
            className="text-primary hover:underline"
          >
            Terms
          </Link>
          <Link
            to="/about"
            className="text-primary hover:underline"
          >
            About
          </Link>
          <Link
            to="/share"
            className="text-primary hover:underline"
          >
            Share
          </Link>
          <a
            href="https://forms.gle/PrsqKbRZpkJS4tyh7"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent("Feedback", AnalyticsEvents.FEEDBACK.SURVEY_CLICK)}
            className="text-primary hover:underline"
          >
            Give feedback
          </a>
        </div>

        {/* Beta Disclaimer */}
        <div className="text-center text-sm text-muted-foreground mt-2">
          <span className="inline-flex items-center gap-1.5">
            ZakatFlow is still changing. Keep a copy of reports you need.
          </span>
        </div>
      </div>
    </footer>
  );
}
