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

import { ZAKAT_PRESETS, type ZakatFormData, calculateNisab, formatCurrency } from "@zakatflow/core";
import { hawlContent, nisabContent } from "@/content/steps";
import { useMetalPrices } from "@/hooks/useMetalPrices";
import { RichText } from "./RichText";
import { Why } from "./Why";

/** Who owes Zakat, and on which day to count. Many people start without knowing either. */
export function NisabNote({ data }: { data: ZakatFormData }) {
  const { goldPrice, silverPrice } = useMetalPrices();
  const { gold_grams, silver_grams } = (ZAKAT_PRESETS[data.madhab] ?? ZAKAT_PRESETS.bradford).thresholds.nisab;
  const nisab = (standard: "gold" | "silver") =>
    formatCurrency(calculateNisab(silverPrice, goldPrice, standard, gold_grams, silver_grams), data.currency);
  const intros = nisabContent.introByMethodology as Record<string, { summary: string } | undefined>;
  const explanation = nisabContent.learnMore!.content
    .replace("{goldGrams}", String(gold_grams)).replace("{silverGrams}", String(silver_grams))
    .replace("{gold}", nisab("gold")).replace("{silver}", nisab("silver"));

  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Who owes Zakat, and when</h2>
      <Why
        text={`You owe Zakat if you have had at least the nisab, ${nisab(data.nisabStandard)} today, for a year.`}
        about="The nisab"
        className="text-muted-foreground"
      >
        <p>{(intros[data.madhab] ?? intros.balanced)!.summary}</p>
        <p className="font-semibold">{nisabContent.learnMore!.title}</p>
        <RichText content={explanation} />
      </Why>
      <Why
        text="Enter what you have on your Zakat date, the same day every year. If you have no date yet, use today."
        about="The Zakat year"
        className="text-muted-foreground"
      >
        {hawlContent.tips?.map(tip => <p key={tip.summary}>{tip.summary} {tip.details}</p>)}
        <p className="font-semibold">{hawlContent.learnMore!.title}</p>
        <RichText content={hawlContent.learnMore!.content} />
        <p>You can choose the calendar and the nisab in Settings.</p>
      </Why>
    </section>
  );
}
