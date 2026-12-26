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

import type { ZakatFormData } from "@zakatflow/core";
import { TOPICS, type Topic, getTopicText, isTopicOn } from "@/lib/topics";
import { Button } from "@/components/ui/button";

/** The last page asks once more about everything that was not ticked, because people forget things that count. */
export function OtherTopics({ data, onAdd }: { data: ZakatFormData; onAdd: (topic: Topic) => void }) {
  const others = TOPICS.filter(topic => !isTopicOn(topic, data));
  if (others.length === 0) return null;
  return (
    <section className="mt-12 max-w-xl">
      <h2 className="text-lg font-semibold text-foreground">Did you forget anything?</h2>
      <p className="mb-2 mt-2 text-muted-foreground">You didn't tick these. They can count too.</p>
      <ul>
        {others.map(topic => {
          const { label, examples } = getTopicText(topic, data);
          return (
            <li key={topic.id} className="flex min-h-14 items-center justify-between gap-4 border-b border-border py-3">
              <div>
                <p className="text-foreground">{label}</p>
                <p className="text-sm text-muted-foreground">{examples}</p>
              </div>
              <Button variant="link" className="px-0 font-normal underline" aria-label={`Add ${label}`} onClick={() => onAdd(topic)}>Add</Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
