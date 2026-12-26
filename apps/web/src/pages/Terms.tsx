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
import { Bullets, Labelled, Section } from "@/components/layout/ArticleParts";
import { legal } from "@/content/common";
import { termsSections } from "@/content/terms";

export default function Terms() {
  return (
    <ArticleLayout
      title="Terms of Service"
      description="The terms for using ZakatFlow."
      urlPath="/terms"
      summary={<p className="text-sm">Last updated: {legal.lastUpdated}</p>}
      sections={termsSections}
    >
      {termsSections.map(({ id, number, title, content, listItems, disclaimer }) => (
        <Section key={id} id={id} title={`${number}. ${title}`} intro={content}>
          {listItems && <Bullets items={listItems.map(item => <Labelled key={item} text={item} />)} />}
          {disclaimer && <p><Labelled text={disclaimer.text} /></p>}
        </Section>
      ))}
    </ArticleLayout>
  );
}
