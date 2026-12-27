/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { useState, type ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Bar, Reliability } from "@/lib/metrics";

const format = (value: number) => value.toLocaleString("en-US");
const formatDay = (day: string) => new Date(day).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

interface MetricProps {
  title: string;
  /** What a reader would get wrong without it */
  note?: ReactNode;
  isEmpty?: boolean;
  children: ReactNode;
}

export function Metric({ title, note, isEmpty, children }: MetricProps) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-semibold text-foreground">{title}</h2>
        {note && !isEmpty && <p className="text-sm text-muted-foreground">{note}</p>}
      </div>
      {isEmpty ? <p className="text-muted-foreground">Nothing counted yet</p> : children}
    </section>
  );
}

interface BarsProps {
  bars: Bar[];
  getLabel: (name: string) => string;
  /** For numbers in steps of 5 */
  isAtLeast?: boolean;
}

export function Bars({ bars, getLabel, isAtLeast }: BarsProps) {
  const max = Math.max(...bars.map(({ value }) => value), 1);
  return (
    <ul className="space-y-3">
      {bars.map(({ name, value }) => (
        <li key={name}>
          <div className="flex justify-between gap-4 text-sm text-foreground">
            <span className="break-words">{getLabel(name)}</span>
            <span className="tabular-nums">{format(value)}{isAtLeast && "+"}</span>
          </div>
          <div aria-hidden className="mt-1 h-2 rounded-r bg-primary" style={{ width: `${(value / max) * 100}%` }} />
        </li>
      ))}
    </ul>
  );
}

/** One column per day. The line above it says the day that is pointed at, and otherwise the total. */
export function Days({ days, unit }: { days: Bar[]; unit: string }) {
  const [chosen, setChosen] = useState<Bar | null>(null);
  const max = Math.max(...days.map(({ value }) => value), 1);
  const total = days.reduce((sum, { value }) => sum + value, 0);
  return (
    <figure>
      <figcaption>
        <span className="text-3xl font-semibold text-foreground">{format(chosen?.value ?? total)}</span>{" "}
        <span className="text-muted-foreground">{unit}{chosen && ` on ${formatDay(chosen.name)}`}</span>
      </figcaption>
      <div aria-hidden className="mt-4 flex h-32 items-end border-b border-border" onPointerLeave={() => setChosen(null)}>
        {days.map(day => (
          <div key={day.name} className="flex h-full flex-1 items-end px-px hover:bg-muted" onPointerEnter={() => setChosen(day)}>
            <div className="mx-auto w-full max-w-6 rounded-t bg-primary" style={{ height: `${(day.value / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-2 flex justify-between text-sm text-muted-foreground">
        <span>{formatDay(days[0].name)}</span><span>{formatDay(days.at(-1)!.name)}</span>
      </div>
      <ul className="sr-only">{days.filter(({ value }) => value > 0).map(({ name, value }) => <li key={name}>{formatDay(name)}: {format(value)}</li>)}</ul>
    </figure>
  );
}

interface NumbersProps { head: string[]; rows: (string | number)[][] }

export function Numbers({ head, rows }: NumbersProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>{head.map((name, column) => <TableHead key={name} className={column === 0 ? "pl-0" : "text-right last:pr-0"}>{name}</TableHead>)}</TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(cells => (
          <TableRow key={cells[0]}>
            {cells.map((cell, column) => (
              <TableCell key={head[column]} className={column === 0 ? "pl-0" : "text-right tabular-nums last:pr-0"}>{typeof cell === "number" ? format(cell) : cell}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

interface ReliabilityTableProps { name: string; rows: Reliability[]; getLabel: (name: string) => string }

export function ReliabilityTable({ name, rows, getLabel }: ReliabilityTableProps) {
  return (
    <Numbers head={[name, "Count", "Failed", "Average time"]} rows={rows.map(row => [
      getLabel(row.name), row.count, `${((100 * row.errors) / row.count).toFixed(1)}%`, row.averageMs === null ? "" : `${(row.averageMs / 1000).toFixed(1)} s`,
    ])} />
  );
}
