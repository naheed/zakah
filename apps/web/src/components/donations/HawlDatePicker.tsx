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

import { useId, useState } from 'react';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addZakatYears, formatDay } from '@/lib/zakatYear';
import { CalendarType } from '@/types/donations';
import { toHijri, fromHijri, parseDay, toDay, HIJRI_MONTHS, getDaysInHijriMonth } from '@zakatflow/core';

interface HawlDatePickerProps {
    /** The first day, such as 2026-03-01 */
    value?: string;
    calendarType?: CalendarType;
    onChange: (date: string, calendarType: CalendarType) => void;
}

function HijriDateInput({ value, onChange }: { value: string, onChange: (date: string) => void }) {
    const date = parseDay(value);
    const hijri = toHijri(date);

    const currentYear = hijri.year;
    // Generate years: current +/- 5 years
    const years = Array.from({ length: 11 }, (_, i) => currentYear - 5 + i);

    // Days in current selection
    const daysInMonth = getDaysInHijriMonth(hijri.month, hijri.year);
    const days = Array.from({ length: 30 }, (_, i) => i + 1); // Max 30 days always safer for UI range

    const updateDate = (d: number, m: number, y: number) => {
        try {
            const newGregorian = fromHijri(d, m, y);
            onChange(toDay(newGregorian));
        } catch (e) {
            console.error("Invalid Hijri Date", e);
        }
    };

    return (
        <div className="flex gap-2 w-full">
            {/* Day */}
            <Select
                value={hijri.day.toString()}
                onValueChange={(v) => updateDate(parseInt(v), hijri.month, hijri.year)}
            >
                <SelectTrigger aria-label="Day" className="h-12 w-20">
                    <SelectValue placeholder="Day" />
                </SelectTrigger>
                <SelectContent>
                    {days.slice(0, daysInMonth).map(d => (
                        <SelectItem key={d} value={d.toString()}>{d}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {/* Month */}
            <Select
                value={hijri.month.toString()}
                onValueChange={(v) => updateDate(hijri.day, parseInt(v), hijri.year)}
            >
                <SelectTrigger aria-label="Month" className="h-12 flex-1">
                    <SelectValue placeholder="Month" />
                </SelectTrigger>
                <SelectContent>
                    {HIJRI_MONTHS.map((m, i) => (
                        <SelectItem key={i} value={i.toString()}>{i + 1}. {m}</SelectItem>
                    ))}
                </SelectContent>
            </Select>

            {/* Year */}
            <Select
                value={hijri.year.toString()}
                onValueChange={(v) => updateDate(hijri.day, hijri.month, parseInt(v))}
            >
                <SelectTrigger aria-label="Year" className="h-12 w-28">
                    <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                    {years.map(y => (
                        <SelectItem key={y} value={y.toString()}>{y} AH</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    );
}

const CALENDARS: [CalendarType, string][] = [['gregorian', 'Gregorian'], ['hijri', 'Hijri']];

/** The day a Zakat year starts, in either calendar, and when the Zakat for it is due */
export function HawlDatePicker({ value, calendarType = 'gregorian', onChange }: HawlDatePickerProps) {
    const id = useId();
    const [day, setDay] = useState(value || toDay());

    const choose = (newDay: string, calendar: CalendarType) => {
        if (!newDay) return; // The browser's date box can be emptied
        setDay(newDay);
        onChange(newDay, calendar);
    };

    return (
        <div className="space-y-4">
            <RadioGroup
                aria-label="Calendar"
                value={calendarType}
                onValueChange={(calendar) => choose(day, calendar as CalendarType)}
                className="flex gap-6"
            >
                {CALENDARS.map(([calendar, label]) => (
                    <label key={calendar} htmlFor={`${id}-${calendar}`} className="flex min-h-11 cursor-pointer items-center gap-2">
                        <RadioGroupItem id={`${id}-${calendar}`} value={calendar} /> {label}
                    </label>
                ))}
            </RadioGroup>
            {calendarType === 'gregorian'
                ? <Input type="date" aria-label="First day" value={day} onChange={(e) => choose(e.target.value, calendarType)} className="h-12" />
                : <HijriDateInput value={day} onChange={(newDay) => choose(newDay, calendarType)} />}
            <p className="text-muted-foreground">
                Zakat for this year is due on {formatDay(addZakatYears(day, 1, calendarType), calendarType)}.
            </p>
        </div>
    );
}
