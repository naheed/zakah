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
import { Link } from "react-router-dom";
import { type ZakatCalculationResult, type ZakatFormData, addYears, formatHijri, fromHijri, parseDay, toDay, toHijri } from "@zakatflow/core";
import { getDonationsLink } from "@/lib/donationCurrency";
import { getGiveAway } from "@/lib/reportRows";

interface NextStepsProps {
  data: ZakatFormData;
  result: ZakatCalculationResult;
  format: (amount: number) => string;
  isSignedIn: boolean;
  /** Opens sharing, for a report that can be shared */
  share?: ReactNode;
  /** Whether the report is in the person's Reports. One from a link waits until they save it. */
  isSaved?: boolean;
  /** For a report that was opened from an AI assistant's link */
  link?: ReactNode;
}

/** One year after a Zakat date, in the calendar the person counts by. */
export function getNextZakatDate(calendar: ZakatFormData["calendarType"], from: Date = new Date()): Date {
  if (calendar === "solar") return parseDay(addYears(toDay(from), 1));
  const { day, month, year } = toHijri(from);
  return fromHijri(day, month, year + 1);
}

/** What the amount asks of the person. */
export function NextSteps({ data, result, format, isSignedIn, isSaved = true, share, link }: NextStepsProps) {
  const { zakatDue } = result;
  const next = getNextZakatDate(data.calendarType);
  const giveAway = getGiveAway(result, format);

  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">What to do next</h2>
      <ul className="mt-2">
        {zakatDue > 0 && (
          <Step title={`Give ${format(zakatDue)} in Zakat`}>
            You can give it in parts. <StepLink to={getDonationsLink(zakatDue, data.currency)}>Record what you give</StepLink>
          </Step>
        )}
        {giveAway && <Step title={giveAway.title}>{giveAway.text}</Step>}
        <Step title="Count again in a year">
          If today is your Zakat date, the next one is {next.toLocaleDateString("en-US", { dateStyle: "long" })}
          {data.calendarType === "lunar" && `, ${formatHijri(next)}`}.
        </Step>
        {share && <Step title="Share it with your spouse">Your spouse, or someone else you choose, can read this report. {share}</Step>}
        {link && <Step title="This report came from a link">{link}</Step>}
        {!isSignedIn && isSaved && (
          <Step title="Keep this report">
            It is saved on this device only. <StepLink to="/auth">Sign in to keep it in your account and share it with your spouse</StepLink>
          </Step>
        )}
      </ul>
    </section>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-b border-border py-3 last:border-b-0">
      <p className="text-foreground">{title}</p>
      <p className="text-sm text-muted-foreground">{children}</p>
    </li>
  );
}

const StepLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="text-primary underline underline-offset-4 hover:no-underline">{children}</Link>
);
