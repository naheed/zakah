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

import { useSearchParams } from "react-router-dom";
import { type Madhab, DEFAULT_METHOD } from "@zakatflow/core";
import { isMethod } from "@/lib/methods";
import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Facts, Section, TextLink } from "@/components/layout/ArticleParts";
import { HistoricalNisabLookup } from "@/components/tools/HistoricalNisabLookup";
import { CaseStudy } from "@/components/zakat/CaseStudy";
import { MethodGroups } from "@/components/zakat/MethodGroups";
import { MethodRules } from "@/components/zakat/MethodRules";
import { differences, explorer, header, references, shared } from "@/content/methodology";

const SECTIONS = [
  ...[explorer, differences].map(({ id, title }) => ({ id, title })),
  { id: "case-study", title: "Example: The Ahmed Family" },
  { id: shared.id, title: shared.title },
  { id: "nisab-date", title: "The nisab on another day" },
  { id: references.id, title: references.title },
];

export default function Methodology() {
  const [params, setParams] = useSearchParams();
  const chosen = params.get("methodology");
  const method = isMethod(chosen) ? chosen : DEFAULT_METHOD;

  const choose = (next: Madhab) => setParams((current) => {
    current.set("methodology", next);
    return current;
  }, { replace: true, preventScrollReset: true });

  return (
    <ArticleLayout
      title="Methodology"
      heading={header.title}
      description="What each Zakat method counts, why, and which rules are published or our own reading."
      urlPath="/methodology"
      summary={<><p>{header.intro}</p><p>{header.boundary}</p></>}
      sections={SECTIONS}
    >
      <Section id={explorer.id} title={explorer.title}>
        <MethodRules method={method} onChange={choose} />
        <p className="text-sm">{explorer.note}</p>
      </Section>

      <Section id={differences.id} title={differences.title} intro={differences.intro}>
        <MethodGroups title="Retirement accounts" rule="retirement" />
        <MethodGroups title="Shares you keep long term" rule="shares" />
        <MethodGroups title="Jewelry you wear" rule="jewelry" />
        <MethodGroups title="What you owe" rule="debts" />
      </Section>

      <CaseStudy />

      <Section id={shared.id} title={shared.title}><Facts items={shared.list} /></Section>

      <Section id="nisab-date" title="The nisab on another day"><HistoricalNisabLookup /></Section>

      <Section id={references.id} title={references.title} intro={references.intro}>
        <Facts items={references.list.map(({ name, text, link }) => ({
          label: name,
          text: link ? <>{text} <TextLink href={link.url}>{link.display}</TextLink></> : text,
        }))} />
        <p>For the background, see <TextLink href="/jurisprudence">how the schools and today's scholars reason</TextLink>. Every rule is also in an open format that anyone can check: <TextLink href="/methodology/zmcs">the ZMCS specification</TextLink>. If you are a scholar and see a mistake, or can settle a rule that is our reading, <TextLink href="https://github.com/naheed/zakah/issues">tell us on GitHub</TextLink>.</p>
      </Section>
    </ArticleLayout>
  );
}
