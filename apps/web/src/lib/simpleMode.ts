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

import { type Country, FUND_TYPES, type ZakatFormData, getAccounts } from "@zakatflow/core";
import { getAccountField } from "./region";
import { AmountField, getAmount, setAmount } from "./formAmounts";

export interface SimpleModeInput {
  id: string;
  label: string;
  description?: string;
  /** The box shows the sum of these fields. Typing in it writes to the first and clears the rest. */
  fields: readonly [AmountField, ...AmountField[]];
}

export const simpleModeInputs = {
  cash: [
    {
      id: 'cash',
      label: 'All your cash and savings',
      description: 'Bank accounts, cash at home, payment apps',
      fields: ['checkingAccounts', 'savingsAccounts', 'cashOnHand', 'digitalWallets', 'foreignCurrency'],
    },
  ],
  investments: [
    {
      id: 'passive-investments',
      label: 'Shares and funds you keep long term',
      description: 'Stocks, index funds and ETFs',
      fields: ['passiveInvestmentsValue', 'investmentFunds.equity', 'investmentFunds.shariah', 'investmentFunds.property', 'investmentFunds.mixed', 'reitsValue'],
    },
    {
      id: 'bonds',
      label: 'Bonds and bond funds',
      description: 'At what you would get back, without the interest',
      fields: ['investmentFunds.fixed_income'],
    },
    {
      id: 'active-investments',
      label: 'Shares you trade',
      description: 'Held for a short time to sell for a gain',
      fields: ['activeInvestments'],
    },
    {
      id: 'crypto',
      label: 'Crypto',
      fields: ['cryptoCurrency', 'cryptoTrading', 'stakedAssets', 'stakedRewardsVested', 'liquidityPoolValue'],
    },
  ],
  // One box per metal, because a method can use the gold nisab for people who own only gold
  metals: [
    {
      id: 'investment-gold',
      label: 'Gold coins and bars',
      description: 'Also funds that hold gold',
      fields: ['goldInvestmentValue', 'investmentFunds.gold'],
    },
    {
      id: 'gold-jewelry',
      label: 'Gold jewelry',
      description: 'The value of the gold only. Some methods leave out jewelry you wear.',
      fields: ['goldJewelryValue'],
    },
    {
      id: 'investment-silver',
      label: 'Silver coins and bars',
      description: 'Also funds that hold silver',
      fields: ['silverInvestmentValue'],
    },
    {
      id: 'silver-jewelry',
      label: 'Silver jewelry',
      description: 'The value of the silver only. Some methods leave out jewelry you wear.',
      fields: ['silverJewelryValue'],
    },
  ],
  debts: [
    {
      id: 'debts',
      label: 'All debts due now',
      description: 'Credit cards, bills, this month\'s loan payments',
      fields: ['creditCardBalance', 'unpaidBills', 'monthlyLivingExpenses'],
    },
  ],
} satisfies Record<string, SimpleModeInput[]>;

/** One box for all retirement accounts of a country. Savings that are open, such as an HSA, are too different to add up with them. */
export function getRetirementInput(country: Country): SimpleModeInput | undefined {
  const accounts = getAccounts(country, 'locked', 'contributions', 'growth', 'fund_pension');
  const [first, ...rest] = accounts.flatMap(account => account.kind === 'fund_pension' ? FUND_TYPES.map(type => `pensionFunds.${type}` as const) : [getAccountField(country, account)]);
  const { label, help } = country.retirement.quick_estimate;
  return first && { id: `retirement-${country.meta.code.toLowerCase()}`, label, description: help, fields: [first, ...rest] };
}

export function getSimpleModeValue(data: ZakatFormData, input: SimpleModeInput): number {
  return input.fields.reduce((sum, field) => sum + getAmount(data, field), 0);
}

/**
 * The engine skips metals and crypto unless their category flag is on. Quick Estimate has no
 * category step, so any amount shown in those boxes has to turn its flag on.
 * Flags are never turned off here: a flag with no amounts adds nothing to the total.
 */
export function getMissingCategoryFlags(data: ZakatFormData): Partial<ZakatFormData> {
  const hasValue = (inputs: SimpleModeInput[]) => inputs.some(input => getSimpleModeValue(data, input) > 0);
  const flags: Partial<ZakatFormData> = {};
  if (!data.hasPreciousMetals && hasValue(simpleModeInputs.metals)) flags.hasPreciousMetals = true;
  if (!data.hasCrypto && hasValue(simpleModeInputs.investments.filter(input => input.id === 'crypto'))) flags.hasCrypto = true;
  return flags;
}

export function getSimpleModeUpdates(data: ZakatFormData, input: SimpleModeInput, value: number): Partial<ZakatFormData> {
  const updates: Partial<ZakatFormData> = {};
  input.fields.forEach((field, index) => {
    Object.assign(updates, setAmount({ ...data, ...updates }, field, index === 0 ? value : 0));
  });
  return { ...updates, ...getMissingCategoryFlags({ ...data, ...updates }) };
}
