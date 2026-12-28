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
import DOMPurify from "dompurify";

/** Only bold text, italic text and web links are kept. */
const toHtml = (line: string) =>
  DOMPurify.sanitize(
    line.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>').replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/\[(.+?)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary underline underline-offset-4 hover:no-underline">$1</a>'),
    { ALLOWED_TAGS: ["strong", "em", "b", "i", "a"], ALLOWED_ATTR: ["class", "href", "target", "rel"] },
  );

/** Shows our explanations, which use **bold**, *italic*, [links](https://…), lines that start with a bullet, and paragraphs. */
export function RichText({ content }: { content: string }) {
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const endList = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={blocks.length} className="list-disc space-y-1 pl-5">
        {bullets.map((bullet, i) => <li key={i} dangerouslySetInnerHTML={{ __html: toHtml(bullet) }} />)}
      </ul>,
    );
    bullets = [];
  };
  for (const line of content.trim().split("\n").map(text => text.trim())) {
    if (/^[•-] /.test(line)) {
      bullets.push(line.slice(2));
      continue;
    }
    endList();
    if (line) blocks.push(<p key={blocks.length} dangerouslySetInnerHTML={{ __html: toHtml(line) }} />);
  }
  endList();
  return <div className="space-y-3">{blocks}</div>;
}
