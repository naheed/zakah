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

import { Link, useSearchParams } from "react-router-dom";
import { CaretRight } from "@phosphor-icons/react";
import { type Madhab, DEFAULT_METHOD } from "@zakatflow/core";
import { isMethod } from "@/lib/methods";
import { ArticleLayout } from "@/components/layout/ArticleLayout";
import { Bullets, Facts, Part, Section, TextLink } from "@/components/layout/ArticleParts";
import { HistoricalNisabLookup } from "@/components/tools/HistoricalNisabLookup";
import { CaseStudy } from "@/components/zakat/CaseStudy";
import { MethodGroups, OurReadings } from "@/components/zakat/MethodGroups";
import { getMethodName, getMethodSummary, MethodKinds } from "@/components/zakat/MethodPicker";
import { MethodRules } from "@/components/zakat/MethodRules";
import { EDUCATION_SAVINGS_LABEL } from "@/content/methodComparison";
import {
  business, crypto, debts, explorer, hawl, header, liquid, metals, methods, nisab, principles, realEstate, references, retirement, stocks, trusts,
} from "@/content/methodology";

const SECTIONS = [
  ...[methods, explorer, principles, nisab, hawl, liquid, metals, stocks, retirement, crypto, realEstate, business, debts, trusts].map(({ id, title }) => ({ id, title })),
  { id: "case-study", title: "Example: The Ahmed Family" },
  { id: references.id, title: references.title },
];

export default function Methodology() {
  const [params, setParams] = useSearchParams();
  const chosen = params.get("methodology");
  const compared = params.get("compare");
  const method = isMethod(chosen) ? chosen : DEFAULT_METHOD;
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
      description="What each Zakat method counts, how the methods differ, and which rules are published or our own reading."
      urlPath="/methodology"
      summary={<><p>{header.intro}</p><p>{header.boundary}</p></>}
      sections={SECTIONS}
    >
      <Section id={methods.id} title={methods.title} intro={methods.intro}>
        <div className="space-y-4">
          <MethodKinds>{(name) => (
            <Link
              key={name}
              to={{ search: `?methodology=${name}`, hash: explorer.id }}
              // The address may already end in the same section, and then nothing would scroll
              onClick={() => document.getElementById(explorer.id)?.scrollIntoView()}
              className="group flex min-h-14 items-center justify-between gap-4 border-b border-border py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span>
                <span className="block text-primary underline underline-offset-4 group-hover:no-underline">{getMethodName(name)}</span>
                <span className="block text-sm text-muted-foreground">{getMethodSummary(name)}</span>
              </span>
              <CaretRight aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          )}</MethodKinds>
        </div>
      </Section>

      <Section id={explorer.id} title={explorer.title} intro={explorer.intro}>
        <MethodRules method={method} other={other} onChange={change} />
      </Section>

      <Section id={principles.id} title={principles.title} intro={principles.intro}>
        {principles.conditions.map(({ title, description }) => <Part key={title} title={title}><p>{description}</p></Part>)}
        <Part title={principles.malDimar.title}><p>{principles.malDimar.description}</p></Part>
      </Section>

      <Section id={nisab.id} title={nisab.title} intro={nisab.intro}>
        <p>{nisab.history}</p>
        <p>{nisab.choice}</p>
        <MethodGroups title="Where each method starts" rule="nisab" />
        <OurReadings section="thresholds.nisab" />
        <p>{nisab.settings}</p>
        <Part title="The nisab on another day"><HistoricalNisabLookup /></Part>
      </Section>

      <Section id={hawl.id} title={hawl.title} intro={hawl.intro}>
        <MethodGroups title="If you drop below the nisab during the year" rule="year" />
        <Part title={hawl.calendar.title}>
          <p>{hawl.calendar.text}</p>
          <p className="tabular-nums">{hawl.calendar.formula}</p>
        </Part>
        <MethodGroups title="How each method rounds it" rule="solar-rate" />
      </Section>

      <Section id={liquid.id} title={liquid.title} intro={liquid.intro}>
        <Facts items={liquid.list} />
        <Part title={liquid.interest.title}><p>{liquid.interest.text}</p></Part>
      </Section>

      <Section id={metals.id} title={metals.title} intro={metals.intro}>
        <MethodGroups title="Jewelry you wear" rule="jewelry" />
        <p>{metals.jewelry}</p>
      </Section>

      <Section id={stocks.id} title={stocks.title} intro={stocks.intro}>
        <Part title={stocks.trading.title}><p>{stocks.trading.text}</p></Part>
        <MethodGroups title="Shares you keep long term" rule="shares" />
        <Part title={stocks.estimate.title}>{stocks.estimate.paragraphs.map((text) => <p key={text}>{text}</p>)}</Part>
        <Part title={stocks.funds.title}><p>{stocks.funds.text}</p></Part>
        <MethodGroups title="REITs" rule="reits" />
        <OurReadings section="assets.investments" />
      </Section>

      <Section id={retirement.id} title={retirement.title} intro={retirement.intro}>
        <MethodGroups title="401(k)s and IRAs" rule="retirement" />
        <OurReadings section="assets.retirement" />
        <p>{retirement.vested}</p>
        {EDUCATION_SAVINGS_LABEL && (
          <>
            <MethodGroups title={`${EDUCATION_SAVINGS_LABEL}s`} rule="education-savings" />
            <OurReadings section="assets.education_savings" />
          </>
        )}
        <p>{retirement.custodial}</p>
      </Section>

      <Section id={crypto.id} title={crypto.title} intro={crypto.intro}>
        <Facts items={crypto.list} />
        <MethodGroups title="Money in a liquidity pool" rule="liquidity-pools" />
        <OurReadings section="assets.crypto" />
      </Section>

      <Section id={realEstate.id} title={realEstate.title} intro={realEstate.intro}>
        {realEstate.types.map(({ title, text }) => <Part key={title} title={title}><p>{text}</p></Part>)}
        <MethodGroups title="Property you rent out" rule="rent" />
        <MethodGroups title="Land you keep for its price to rise" rule="land" />
        <MethodGroups title="Property you haven't decided about" rule="undecided" />
        <OurReadings section="assets.real_estate" />
      </Section>

      <Section id={business.id} title={business.title} intro={business.intro}>
        {[business.zakatable, business.notZakatable].map(({ title, list }) => <Part key={title} title={title}><Bullets items={list} /></Part>)}
        <MethodGroups title="Unpaid invoices for services" rule="service-invoices" />
        <OurReadings section="assets.business" />
      </Section>

      <Section id={debts.id} title={debts.title}>
        <MethodGroups title="A loan you expect back" rule="good-debt" />
        <MethodGroups title="A loan you may never see again" rule="bad-debt" />
        <OurReadings section="assets.debts_owed_to_user" />
        <MethodGroups title="What you owe" rule="debts" />
        <OurReadings section="liabilities" />
        <Part title={debts.neverDeducted.title}><Bullets items={debts.neverDeducted.list} /></Part>
      </Section>

      <Section id={trusts.id} title={trusts.title} intro={trusts.intro}>
        <Facts items={trusts.list} />
        <OurReadings section="assets.trusts" />
      </Section>

      <CaseStudy />

      <Section id={references.id} title={references.title} intro={references.intro}>
        <Facts items={references.list.map(({ name, text, link }) => ({
          label: name,
          text: link ? <>{text} <TextLink href={link.url}>{link.display}</TextLink></> : text,
        }))} />
        <p>Every rule is also in an open format that anyone can check: <TextLink href="/methodology/zmcs">the ZMCS specification</TextLink>. If you are a scholar and see a mistake, or can settle a rule that is our reading, <TextLink href="https://github.com/naheed/zakah/issues">tell us on GitHub</TextLink>.</p>
      </Section>
    </ArticleLayout>
  );
}
