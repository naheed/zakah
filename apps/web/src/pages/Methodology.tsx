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
import { type Madhab, ZAKAT_PRESETS } from "@zakatflow/core";
import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Facts, Part, Section, TextLink } from "@/components/layout/ArticleParts";
import { HistoricalNisabLookup } from "@/components/tools/HistoricalNisabLookup";
import { CaseStudy } from "@/components/zakat/CaseStudy";
import { MethodRules } from "@/components/zakat/MethodRules";
import { GLOSSARY } from "@/content/glossary";
import {
  business, crypto, debts, hawl, header, liquid, metals, nisab, principles, realEstate, references, retirement, stocks, trusts,
} from "@/content/methodology";

const SECTIONS = [
  { id: "explorer", title: "What each method does" },
  ...[principles, nisab, hawl, liquid, metals, stocks, retirement, crypto, realEstate, business, debts, trusts].map(({ id, title }) => ({ id, title })),
  { id: "case-study", title: "Example: The Ahmed Family" },
  { id: "glossary", title: "Glossary" },
  { id: "references", title: "Sources" },
];

/** Every nisab weight the methods use, such as "85 or 87.48" */
const nisabWeights = (metal: "gold_grams" | "silver_grams") =>
  [...new Set(Object.values(ZAKAT_PRESETS).map(({ thresholds }) => thresholds.nisab[metal]))].sort((a, b) => a - b).join(" or ");

const isMethod = (name: string | null): name is Madhab => !!name && Object.keys(ZAKAT_PRESETS).includes(name);

/** Terms that have a section of their own above the glossary */
const EXPLAINED_ABOVE = ["nisab", "hawl", "mal_dimar"];

export default function Methodology() {
  const [params, setParams] = useSearchParams();
  const chosen = params.get("methodology");
  const compared = params.get("compare");
  const method = isMethod(chosen) ? chosen : "bradford";
  const other = isMethod(compared) ? compared : undefined;

  const change = (next: Madhab, nextOther?: Madhab) => setParams((current) => {
    current.set("methodology", next);
    if (nextOther) current.set("compare", nextOther);
    else current.delete("compare");
    return current;
  }, { replace: true, preventScrollReset: true });

  return (
    <ArticleLayout
      title="Methodology"
      heading={header.title}
      description="What each Zakat method counts, how the methods differ, and the sources behind every rule."
      urlPath="/methodology"
      summary={<p>{header.intro}</p>}
      sections={SECTIONS}
    >
      <Section id="explorer" title="What each method does">
        <MethodRules method={method} other={other} onChange={change} />
      </Section>

      <Section id={principles.id} title={principles.title} intro={principles.intro}>
        {principles.conditions.map(({ title, description, example }) => (
          <Part key={title} title={title}>
            <p>{description}</p>
            {example && <p>{example}</p>}
          </Part>
        ))}
        <Part title={principles.malDimar.title}>
          <p>{principles.malDimar.description}</p>
          <p>{principles.malDimar.modern}</p>
        </Part>
      </Section>

      <Section id={nisab.id} title={nisab.title} intro={nisab.intro}>
        <Facts items={nisab.historical.items} />
        <p>{nisab.historical.note}</p>
        <p>The methods on this site use {nisabWeights("gold_grams")} grams of gold and {nisabWeights("silver_grams")} grams of silver.</p>
        <p>{nisab.consensus.text}</p>
        <p>{nisab.consensus.note}</p>
        <Part title="The niṣāb on another day"><HistoricalNisabLookup /></Part>
      </Section>

      <Section id={hawl.id} title={hawl.title} intro={hawl.intro}>
        {[hawl.lunarSolar.lunar, hawl.lunarSolar.solar].map(({ title, points }) => <Part key={title} title={title}><Bullets items={points} /></Part>)}
        <Part title={hawl.rateAdjustment.title}>
          <p>{hawl.rateAdjustment.text}</p>
          <p className="tabular-nums">{hawl.rateAdjustment.formula}</p>
        </Part>
      </Section>

      <Section id={liquid.id} title={liquid.title} intro={liquid.intro}>
        <Facts items={liquid.assets.list} />
        <Part title={liquid.interest.title}>
          <p>{liquid.interest.text1} {liquid.interest.text2}</p>
        </Part>
      </Section>

      <Section id={metals.id} title={metals.title} intro={metals.intro}>
        <Part title={metals.alwaysZakatable.title}><Bullets items={metals.alwaysZakatable.list.map(({ label, text }) => `${label}: ${text}`)} /></Part>
        <Part title={metals.jewelry.title}>
          <p>{metals.jewelry.intro}</p>
          <p>{metals.jewelry.precaution.text}</p>
        </Part>
      </Section>

      <Section id={stocks.id} title={stocks.title} intro={stocks.intro}>
        <Part title={stocks.mudir.title}><p>{stocks.mudir.text} {stocks.mudir.calculation}</p></Part>
        <Part title={stocks.muhtakir.title}><p>{stocks.muhtakir.text}</p></Part>
        <Part title={stocks.rule30.title}>
          <p>{stocks.rule30.description}</p>
          <p className="tabular-nums">{stocks.rule30.formula}</p>
          <p>{stocks.rule30.alternativeProxy}</p>
          <p>{stocks.rule30.note}</p>
        </Part>
      </Section>

      <Section id={retirement.id} title={retirement.title} intro={retirement.intro}>
        {retirement.approaches.map(({ title, description, basis, steps }) => (
          <Part key={title} title={title}>
            <p>{description}</p>
            <Bullets items={steps} />
            <p>{basis}</p>
          </Part>
        ))}
        <Part title={retirement.education.title}><Bullets items={retirement.education.points.map(({ label, text }) => `${label}: ${text}`)} /></Part>
      </Section>

      <Section id={crypto.id} title={crypto.title} intro={crypto.intro}>
        {[crypto.classification, crypto.staking, crypto.defi, crypto.nfts].map(({ title, types }) => (
          <Part key={title} title={title}><Bullets items={types.map(({ label, text }) => `${label}: ${text}`)} /></Part>
        ))}
      </Section>

      <Section id={realEstate.id} title={realEstate.title} intro={realEstate.intro}>
        {realEstate.types.map(({ title, text }) => <Part key={title} title={title}><p>{text}</p></Part>)}
      </Section>

      <Section id={business.id} title={business.title} intro={business.intro}>
        {[business.zakatable, business.notZakatable].map(({ title, list }) => (
          <Part key={title} title={title}><Bullets items={list.map(({ label, text }) => `${label}: ${text}`)} /></Part>
        ))}
      </Section>

      <Section id={debts.id} title={debts.title} intro={debts.intro}>
        {[debts.receivables.good, debts.receivables.bad].map(({ title, text }) => <Part key={title} title={title}><p>{text}</p></Part>)}
        <Part title={debts.liabilities.title}><p>{debts.liabilities.zakatFlowView}</p></Part>
        {[debts.deductible, debts.notDeductible].map(({ title, list }) => <Part key={title} title={title}><Bullets items={list} /></Part>)}
      </Section>

      <Section id={trusts.id} title={trusts.title} intro={trusts.intro}>
        <Part title={trusts.revocable.title}><p>{trusts.revocable.text}</p></Part>
        <Part title={trusts.irrevocable.title}>
          <p>{trusts.irrevocable.intro}</p>
          <Bullets items={trusts.irrevocable.list.map(({ label, text }) => `${label}: ${text}`)} />
        </Part>
      </Section>

      <CaseStudy />

      <Section id="glossary" title="Glossary">
        <Facts items={Object.entries(GLOSSARY)
          .filter(([key]) => !EXPLAINED_ABOVE.includes(key))
          .map(([, { term, definition, scholarly_note }]) => ({ label: term, text: [definition, scholarly_note].filter(Boolean).join(" ") }))
          .sort((a, b) => a.label.localeCompare(b.label))} />
      </Section>

      <Section id="references" title="Sources" intro={header.primaryInfluences}>
        <Facts items={references.primary.list.map(({ name, text, link }) => ({
          label: name,
          text: link ? <>{text} <TextLink href={link.url}>{link.display}</TextLink></> : text,
        }))} />
        <Part title={references.classical.title}><Bullets items={references.classical.list.map(({ name, text }) => `${name}: ${text}`)} /></Part>
        <p>{references.disclaimer.text}</p>
        <p>The rules of every method are in an open format that anyone can check: <TextLink href="/methodology/zmcs">the ZMCS specification</TextLink>.</p>
      </Section>
    </ArticleLayout>
  );
}
