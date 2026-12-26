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

import { useId, useState } from "react";
import { ZAKAT_PRESETS, type ZakatFormData, DEFAULT_CONFIG, getCountry } from "@zakatflow/core";
import { familyContent, getLearnMore } from "@/content/steps";
import { TOPICS, type Topic, getTopicText, getTopicUpdate, isTopicOn } from "@/lib/topics";
import { hasLinkedBanks } from "@/lib/region";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { CountryPicker } from "../CountryPicker";
import { FillIn } from "../FillIn";
import { MethodPicker, getMethodName } from "../MethodPicker";
import { NisabNote } from "../NisabNote";
import { RichText } from "../RichText";
import { Why } from "../Why";


/** How many topics show before "Show more". The rest are rare. */
const COMMON = 7;

/** The first page: tick what you have. Only those pages follow. */
export function SetupStep(props: AssetStepProps) {
  const { data, updateData } = props;
  const [showAll, setShowAll] = useState(() => TOPICS.slice(COMMON).some(topic => isTopicOn(topic, data)));
  const [showChoices, setShowChoices] = useState(false);
  const [cleared, setCleared] = useState<{ topic: Topic; before: ZakatFormData } | null>(null);

  const toggle = (topic: Topic, isOn: boolean) => {
    const updates = getTopicUpdate(topic, data, isOn);
    // More than the tick itself changed, so there were amounts
    setCleared(!isOn && Object.keys(updates).length > 1 ? { topic, before: data } : null);
    updateData(updates);
  };

  return (
    <div className="max-w-xl space-y-12">
      <div>
        <h1 className="text-xl font-semibold text-foreground">What do you have?</h1>
        <p className="mb-4 mt-2 text-muted-foreground">We only ask about what you tick. Not sure? Tick it. You can leave boxes empty.</p>
        {hasLinkedBanks(data) && (
          <div className="mb-4">
            <FillIn {...props} openLabel="Have statements? We can fill this in for you" />
          </div>
        )}
        <div>
          {TOPICS.slice(0, showAll ? undefined : COMMON).map(topic => (
            <TopicRow key={topic.id} topic={topic} data={data} onChange={(isOn) => toggle(topic, isOn)} />
          ))}
        </div>
        {!showAll && (
          <Button variant="link" className="h-14 p-0 font-normal underline" onClick={() => setShowAll(true)}>Show more</Button>
        )}
        {cleared && (
          <p role="status" className="mt-4">
            We removed the amounts under {getTopicText(cleared.topic, data).label}.{" "}
            <Button variant="link" className="h-auto p-0 font-normal underline" onClick={() => { updateData(cleared.before); setCleared(null); }}>
              Undo
            </Button>
          </p>
        )}
        <p className="mt-4 text-muted-foreground">Your home, your car and things you use every day don't count.</p>
      </div>

      <NisabNote data={data} />

      <section className="space-y-6">
        <p className="text-muted-foreground">
          {getCountry(data).meta.name}. Method: <span className="text-foreground">{getMethodName(data.madhab)}</span>.
          {data.isHousehold ? " For you and your spouse." : " For yourself."}{" "}
          <Button variant="link" className="h-auto p-0 font-normal underline" aria-expanded={showChoices} onClick={() => setShowChoices(!showChoices)}>
            {showChoices ? "Done" : "Change"}
          </Button>
        </p>
        {showChoices && (
          <div className="space-y-8">
            <CountryPicker data={data} updateData={updateData} />
            <WhoFor data={data} onChange={(isHousehold) => updateData({ isHousehold })} />
            <MethodPicker value={data.madhab} onChange={(madhab) => updateData({ madhab })} />
          </div>
        )}
      </section>
    </div>
  );
}

function TopicRow({ topic, data, onChange }: { topic: Topic; data: ZakatFormData; onChange: (isOn: boolean) => void }) {
  const id = useId();
  const { label, examples } = getTopicText(topic, data);
  return (
    <label htmlFor={id} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 border-b border-border py-3">
      <span>
        <span id={`${id}-label`} className="block text-foreground">{label}</span>
        <span id={`${id}-examples`} className="block text-sm text-muted-foreground">{examples}</span>
      </span>
      <Checkbox
        id={id}
        checked={isTopicOn(topic, data)}
        onCheckedChange={(isOn) => onChange(isOn === true)}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-examples`}
        className="h-6 w-6 border-input data-[state=checked]:border-primary"
      />
    </label>
  );
}

function WhoFor({ data, onChange }: { data: ZakatFormData; onChange: (isHousehold: boolean) => void }) {
  const id = useId();
  const { isHousehold } = data;
  return (
    <div className="space-y-2">
      <h2 id={id} className="font-semibold text-foreground">Who is this for?</h2>
      <RadioGroup aria-labelledby={id} value={isHousehold ? "household" : "self"} onValueChange={(who) => onChange(who === "household")} className="gap-0">
        {[["self", "Just me"], ["household", "Me and my spouse"]].map(([value, label]) => (
          <label key={value} htmlFor={`${id}-${value}`} className="flex min-h-14 cursor-pointer items-center gap-4 border-b border-border">
            <RadioGroupItem id={`${id}-${value}`} value={value} /> {label}
          </label>
        ))}
      </RadioGroup>
      <Why
        text={`${isHousehold ? "Enter the total for both of you. " : ""}Leave out assets that belong to your children.`}
        about="Families and Zakat"
        className="text-muted-foreground"
      >
        <p>Children are encouraged to work out their own Zakat separately, so that they build the habit.</p>
        <RichText content={getLearnMore(familyContent, ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG)} />
      </Why>
    </div>
  );
}
