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

import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Labelled, Part, Section } from "@/components/layout/ArticleParts";
import { legal } from "@/content/common";
import { privacyHighlights, privacySections } from "@/content/privacy";

const list = (items?: string[]) => items && <Bullets items={items.map(item => <Labelled key={item} text={item} />)} />;

export default function PrivacyPolicy() {
  return (
    <ArticleLayout
      title="Privacy Policy"
      description="What ZakatFlow stores, how it is encrypted, who can read it, and how to delete it."
      urlPath="/privacy"
      summary={
        <>
          <h2 className="font-semibold text-foreground">In short</h2>
          {list(privacyHighlights)}
          <p className="text-sm">Last updated: {legal.lastUpdated}</p>
        </>
      }
      sections={privacySections}
    >
      {privacySections.map(({ id, title, content, listItems, subsections, note, warning }, index) => (
        <Section key={id} id={id} title={`${index + 1}. ${title}`} intro={content}>
          {list(listItems)}
          {subsections?.map(part => {
            const text = (
              <div key={part.title ?? part.content} className="space-y-3">
                {part.content && <p>{part.content}</p>}
                {list(part.listItems)}
                {part.note && <p><Labelled text={part.note} /></p>}
              </div>
            );
            return part.title ? <Part key={part.title} title={part.title}>{text}</Part> : text;
          })}
          {note && <p><Labelled text={note} /></p>}
          {warning && <p><Labelled text={warning} /></p>}
        </Section>
      ))}
    </ArticleLayout>
  );
}
