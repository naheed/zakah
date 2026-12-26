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

import { getUKPensionTotal, hasUSRetirement, isUK } from "@/lib/region";
import { SubtotalNotice } from "../SubtotalNotice";
import { useEffect, useState } from "react";
import { ZakatFormData, calculateZakat, formatCurrency, getRetirementAge } from "@zakatflow/core";
import { CurrencyInput } from "../CurrencyInput";
import { motion } from "framer-motion";
import { Wallet, TrendUp, Diamond, CreditCard } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import {
  SimpleModeInput,
  getMissingCategoryFlags,
  getSimpleModeUpdates,
  getSimpleModeValue,
  simpleModeInputs,
} from "@/lib/simpleMode";

interface SimpleModeStepProps {
  data: ZakatFormData;
  updateData: (updates: Partial<ZakatFormData>) => void;
  questionNumber?: number;
}

const simpleSections: {
  id: string;
  icon: typeof Wallet;
  title: string;
  description: string;
  inputs: SimpleModeInput[];
  isLiability?: boolean;
}[] = [
  {
    id: 'cash',
    icon: Wallet,
    title: 'Cash & Savings',
    description: 'Bank accounts, cash on hand, digital wallets',
    inputs: simpleModeInputs.cash,
  },
  {
    id: 'investments',
    icon: TrendUp,
    title: 'Investments & Retirement',
    description: 'Each type can be treated differently by your methodology',
    inputs: simpleModeInputs.investments,
  },
  {
    id: 'gold',
    icon: Diamond,
    title: 'Gold & Silver',
    description: 'Bullion, coins, jewelry (melt value)',
    inputs: simpleModeInputs.metals,
  },
  {
    id: 'debts',
    icon: CreditCard,
    title: 'Money You Owe',
    description: 'Credit cards, bills, loans due now',
    inputs: simpleModeInputs.debts,
    isLiability: true,
  },
];

export function SimpleModeStep({ data, updateData, questionNumber }: SimpleModeStepProps) {
  // Data saved before the flags were set here, or carried over from detailed mode, can hold
  // amounts whose category is off. They show in the boxes, so they need to count.
  const missingFlags = getMissingCategoryFlags(data);
  const hasMissingFlags = Object.keys(missingFlags).length > 0;
  useEffect(() => {
    if (hasMissingFlags) updateData(getMissingCategoryFlags(data));
  }, [hasMissingFlags, data, updateData]);

  // Same engine as the results page, so the two always agree
  const { netZakatableWealth, unassessedAssets } = calculateZakat({ ...data, ...missingFlags });

  const getDescription = (input: SimpleModeInput) =>
    input.id === 'retirement' && getRetirementAge(data) < 59.5
      ? `${input.description}. Assumes you are under 59½.`
      : input.description;

  // US retirement amounts stay visible, because they still count after a change of country
  const [hadUSAccounts] = useState(() => hasUSRetirement(data));
  const isShown = (input: SimpleModeInput) => input.id !== 'retirement' || !isUK(data) || hadUSAccounts;
  const pensionTotal = getUKPensionTotal(data);
  const [hadUKPensions] = useState(pensionTotal > 0);

  return (
    <div className="w-full max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div className="space-y-3">
        {questionNumber && (
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary/10 text-primary text-sm font-medium">
            {questionNumber}
          </span>
        )}
        <h2 className="text-2xl font-serif font-semibold text-foreground">
          Quick Zakat Calculation
        </h2>
        <p className="text-muted-foreground">
          Enter your approximate totals for each category.
        </p>
      </div>

      {/* Simple Input Cards */}
      <div className="space-y-4">
        {simpleSections.map((section, index) => {
          const Icon = section.icon;

          return (
            <motion.div
              key={section.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={cn(
                "p-4 rounded-xl border transition-colors",
                section.isLiability
                  ? "bg-destructive/5 border-destructive/20"
                  : "bg-card border-border"
              )}
            >
              <div className="flex items-start gap-3 mb-3">
                <div className={cn(
                  "p-2 rounded-lg",
                  section.isLiability ? "bg-destructive/10" : "bg-primary/10"
                )}>
                  <Icon
                    weight="duotone"
                    className={cn(
                      "w-5 h-5",
                      section.isLiability ? "text-destructive" : "text-primary"
                    )}
                  />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-foreground">{section.title}</h3>
                  <p className="text-sm text-muted-foreground">{section.description}</p>
                </div>
              </div>

              <div className="mt-2 space-y-4">
                {section.inputs.filter(isShown).map(input => (
                  <CurrencyInput
                    key={input.id}
                    label={input.label}
                    description={getDescription(input)}
                    value={getSimpleModeValue(data, input)}
                    onChange={(value) => updateData(getSimpleModeUpdates(data, input, value))}
                    testId={`simple-${input.id}-input`}
                  />
                ))}
                {section.id === 'investments' && (isUK(data) || hadUKPensions) && (
                  <CurrencyInput
                    label="UK Pensions"
                    description="Workplace and personal pensions, counted as share funds. For other fund types, use Detailed Breakdown."
                    value={pensionTotal}
                    onChange={(value) => updateData({ pensionFunds: { equity: value } })}
                    testId="simple-uk-pensions-input"
                  />
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      <SubtotalNotice items={unassessedAssets} currency={data.currency} />

      {/* Summary */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="p-4 rounded-xl bg-surface-container-low border border-border"
      >
        <p className="text-sm text-muted-foreground mb-2">Estimated Net Zakatable Wealth</p>
        <p className="text-2xl font-semibold text-foreground">
          {formatCurrency(netZakatableWealth, data.currency)}
        </p>
      </motion.div>
    </div>
  );
}
