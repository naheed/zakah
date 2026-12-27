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

import { Fragment } from "react";
import type { MethodologyGuidance } from "@zakatflow/core";

/** Why a method has its rule, in the words of its config, with the sources. Says so if the reason is only our reading. */
export function MethodReason({ guidance: { why, sources = [], basis, our_reading: ourReading } }: { guidance: MethodologyGuidance }) {
  return (
    <div className="space-y-1">
      <p>{why}</p>
      {basis === "our_reading" && <p className="text-sm">This reason is our reading, not from a published source.</p>}
      {ourReading && <p className="text-sm">Our reading: {ourReading}</p>}
      {sources.length > 0 && (
        <p className="text-sm">
          {sources.length === 1 ? "Source: " : "Sources: "}
          {sources.map(({ title, url }, i) => (
            <Fragment key={title}>
              {i > 0 && "; "}
              {url
                ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4 hover:no-underline">{title}</a>
                : title}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
