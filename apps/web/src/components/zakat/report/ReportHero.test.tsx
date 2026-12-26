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

import '@testing-library/jest-dom';
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReportHero } from "./ReportHero";

const show = (madhab: string) =>
  render(<ReportHero zakatDue={25} assetsEntered={1000} assetsNotCounted={0} totalLiabilities={0} netZakatableWealth={1000} currency="USD" isAboveNisab madhab={madhab} />);

it("says how much is for the earlier years of a repaid debt", () => {
  render(<ReportHero zakatDue={1189} pastYears={{ years: 4, zakat: 939.04 }} assetsEntered={10000} assetsNotCounted={0} totalLiabilities={0} netZakatableWealth={10000} currency="USD" isAboveNisab madhab="shafii" />);
  expect(screen.getByText(/includes \$939 for the 4 earlier years/)).toBeInTheDocument();
});

describe("ReportHero methodology label", () => {
  it.each([
    ["bradford", "Bradford Methodology"],
    ["hanafi", "Hanafi Methodology"],
    ["uk_nzf", "UK (based on NZF's published guidance) Methodology"],
  ])("shows a readable name for %s", (madhab, label) => {
    show(madhab);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
