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

import { ZAKAT_PRESETS, DEFAULT_CONFIG } from "@zakatflow/core";
import { cryptoContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";

export function CryptoStep(props: AssetStepProps) {
  const why = getFiqhExplanations(ZAKAT_PRESETS[props.data.madhab] ?? DEFAULT_CONFIG);

  return (
    <AssetStepWrapper
      {...props}
      content={cryptoContent}
      stepId="crypto"
      uploadLabel="Choose a crypto statement"
      householdReminder="Include crypto holdings for you and your spouse. Leave out children's holdings."
    >
      <AmountFields
        {...props}
        fields={[
          { field: "cryptoCurrency", label: "Bitcoin, Ethereum and other major coins", why: why.cryptoCurrency, testId: "crypto-currency-input" },
          {
            field: "cryptoTrading",
            label: "Other tokens and NFTs you trade",
            help: "Leave out NFTs you keep as art.",
            why: why.cryptoTrading,
          },
          { field: "stakedAssets", label: "Staked coins", help: "The coins you staked, without the rewards.", why: why.stakedAssets },
          { field: "stakedRewardsVested", label: "Staking rewards you can take out", help: "Leave out rewards that are still locked." },
          {
            field: "liquidityPoolValue",
            label: "Liquidity pools",
            help: "What you could take out today. Money you already received from a pool goes under staking rewards or cash.",
            why: why.defiLiquidity,
          },
        ]}
      />
    </AssetStepWrapper>
  );
}
