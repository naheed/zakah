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

import { useCurrency } from "@/hooks/useCurrency";
import { currencySymbol } from "@/lib/region";
import { useEffect, useId, useRef, useState } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { GRAMS_PER_OUNCE } from "@zakatflow/core";
import { Explanation, Why } from "./Why";

type WeightUnit = 'grams' | 'ounces' | 'tolas';

const UNIT_NAMES: Record<WeightUnit, string> = { grams: 'gram', ounces: 'ounce', tolas: 'tola' };
const GRAMS_PER_TOLA = 11.664; // Standard tola weight

interface WeightConverterProps {
  label: string;
  pricePerOunce: number;
  value: number; // USD value
  onChange: (value: number) => void;
  help?: React.ReactNode;
  why?: { title: string; explanation: string };
}

export function WeightConverter({
  label,
  pricePerOunce,
  value,
  onChange,
  help,
  why,
}: WeightConverterProps) {
  const id = useId();
  const symbol = currencySymbol(useCurrency());
  const [unit, setUnit] = useState<WeightUnit>('grams');
  const [weightInput, setWeightInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  /** The weight typed here and the value it gave */
  const typed = useRef<{ ounces: number; value: number }>();
  
  // Calculate USD value from weight and unit
  const calculateUsdValue = (weight: number, weightUnit: WeightUnit): number => {
    if (weight <= 0) return 0;
    
    let weightInOunces: number;
    switch (weightUnit) {
      case 'grams':
        weightInOunces = weight / GRAMS_PER_OUNCE;
        break;
      case 'tolas':
        weightInOunces = (weight * GRAMS_PER_TOLA) / GRAMS_PER_OUNCE;
        break;
      case 'ounces':
      default:
        weightInOunces = weight;
    }
    
    return weightInOunces * pricePerOunce;
  };
  
  // Calculate weight from USD value
  const calculateWeight = (usdValue: number, weightUnit: WeightUnit): number => {
    if (usdValue <= 0) return 0;
    
    const weightInOunces = usdValue / pricePerOunce;
    
    switch (weightUnit) {
      case 'grams':
        return weightInOunces * GRAMS_PER_OUNCE;
      case 'tolas':
        return (weightInOunces * GRAMS_PER_OUNCE) / GRAMS_PER_TOLA;
      case 'ounces':
      default:
        return weightInOunces;
    }
  };
  
  // Sync weight input when external value changes
  useEffect(() => {
    if (!isFocused && value > 0) {
      const weight = calculateWeight(value, unit);
      setWeightInput(weight.toFixed(2));
    } else if (!isFocused && value === 0) {
      setWeightInput('');
    }
  }, [value, unit, isFocused]);
  
  const handleWeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target.value;
    setWeightInput(input);
    
    const weight = parseFloat(input) || 0;
    const usdValue = calculateUsdValue(weight, unit);
    typed.current = { ounces: usdValue / pricePerOunce, value: usdValue };
    onChange(usdValue);
  };

  // The day's price can arrive after a weight was typed. The weight stays and its value follows.
  useEffect(() => {
    if (!typed.current || typed.current.value !== value) return;
    const newValue = typed.current.ounces * pricePerOunce;
    if (newValue === value) return;
    typed.current.value = newValue;
    onChange(newValue);
  }, [pricePerOunce, value, onChange]);
  
  const handleUnitChange = (newUnit: WeightUnit) => {
    // Convert current weight to new unit for display
    const currentWeight = parseFloat(weightInput) || 0;
    if (currentWeight > 0) {
      // First get USD value in old unit
      const usdValue = calculateUsdValue(currentWeight, unit);
      // Then convert to new unit weight for display
      const newWeight = calculateWeight(usdValue, newUnit);
      setWeightInput(newWeight.toFixed(2));
    }
    setUnit(newUnit);
  };
  
  const handleBlur = () => {
    setIsFocused(false);
    if (weightInput) {
      const weight = parseFloat(weightInput) || 0;
      if (weight > 0) {
        setWeightInput(weight.toFixed(2));
      }
    }
  };

  const pricePerUnit = (() => {
    switch (unit) {
      case 'grams':
        return pricePerOunce / GRAMS_PER_OUNCE;
      case 'tolas':
        return (pricePerOunce / GRAMS_PER_OUNCE) * GRAMS_PER_TOLA;
      case 'ounces':
      default:
        return pricePerOunce;
    }
  })();

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block font-semibold text-foreground">{label}</label>
      <div className="flex gap-2">
        <input
          id={id}
          type="number"
          step="0.01"
          min="0"
          value={weightInput}
          onChange={handleWeightChange}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          className="h-[52px] min-w-0 flex-1 rounded-lg border border-input bg-card px-4 text-lg tabular-nums text-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <Select value={unit} onValueChange={(v) => handleUnitChange(v as WeightUnit)}>
          <SelectTrigger aria-label={`Unit of weight for ${label.toLowerCase()}`} className="h-[52px] w-32 rounded-lg bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="grams">Grams</SelectItem>
            <SelectItem value="ounces">Ounces</SelectItem>
            <SelectItem value="tolas">Tolas</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {why ? (
        <Why text={help} about={label} className="text-muted-foreground"><Explanation {...why} /></Why>
      ) : help && <p className="text-muted-foreground">{help}</p>}
      {value > 0 && (
        <p>
          {symbol}{value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}, at {symbol}{pricePerUnit.toFixed(2)} a {UNIT_NAMES[unit]}
        </p>
      )}
    </div>
  );
}
