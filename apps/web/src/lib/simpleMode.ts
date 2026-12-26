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

import type { ZakatFormData } from "@zakatflow/core";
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
      label: 'Total Cash & Savings',
      fields: ['checkingAccounts', 'savingsAccounts', 'cashOnHand', 'digitalWallets', 'foreignCurrency'],
    },
  ],
  investments: [
    {
      id: 'passive-investments',
      label: 'Long-Term Stocks & Funds',
      description: 'Stocks, index funds and ETFs you buy and hold',
      fields: ['passiveInvestmentsValue', 'investmentFunds.equity', 'investmentFunds.shariah', 'investmentFunds.property', 'investmentFunds.mixed', 'reitsValue'],
    },
    {
      id: 'bonds',
      label: 'Bonds & Bond Funds',
      description: 'At what you would get back, without the interest',
      fields: ['investmentFunds.fixed_income'],
    },
    {
      id: 'active-investments',
      label: 'Active Trading',
      description: 'Stocks you hold short-term to sell for a gain',
      fields: ['activeInvestments'],
    },
    {
      id: 'crypto',
      label: 'Crypto',
      fields: ['cryptoCurrency', 'cryptoTrading', 'stakedAssets', 'stakedRewardsVested', 'liquidityPoolValue'],
    },
    {
      id: 'retirement',
      label: 'Retirement Accounts',
      description: 'Vested 401(k) and IRA balances',
      fields: ['fourOhOneKVestedBalance', 'traditionalIRABalance', 'rothIRAContributions', 'rothIRAEarnings'],
    },
  ],
  metals: [
    {
      id: 'investment-metals',
      label: 'Gold & Silver Investments',
      description: 'Bars, coins and funds that hold the metal',
      fields: ['goldInvestmentValue', 'silverInvestmentValue', 'investmentFunds.gold'],
    },
    {
      id: 'jewelry',
      label: 'Gold & Silver Jewelry',
      description: 'Jewelry you wear, at melt value. Some methodologies exempt it.',
      fields: ['goldJewelryValue', 'silverJewelryValue'],
    },
  ],
  debts: [
    {
      id: 'debts',
      label: 'Total Debts Due Now',
      fields: ['creditCardBalance', 'unpaidBills', 'monthlyLivingExpenses'],
    },
  ],
} satisfies Record<string, SimpleModeInput[]>;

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
