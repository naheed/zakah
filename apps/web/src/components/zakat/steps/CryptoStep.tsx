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

import { ZakatFormData } from "@zakatflow/core";
import { cryptoContent } from "@/content/steps";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { CurrencyInput } from "../CurrencyInput";
import { UploadedDocument } from "@zakatflow/core";
import { AssetStepProps, getDocumentContributionsForField } from "@/hooks/useDocumentExtraction";
import { WhyTooltip } from "../WhyTooltip";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import { ZAKAT_PRESETS } from "@zakatflow/core";

export function CryptoStep({ data, updateData, uploadedDocuments, onDocumentAdded, onRemoveDocument, questionNumber }: AssetStepProps) {
  const isHousehold = data.isHousehold;
  const config = ZAKAT_PRESETS[data.madhab] || ZAKAT_PRESETS['bradford'];
  const fiqhExplanations = getFiqhExplanations(config);

  return (
    <AssetStepWrapper
      content={cryptoContent}
      stepId="crypto"
      questionNumber={questionNumber}
      data={data}
      updateData={updateData}
      uploadedDocuments={uploadedDocuments}
      onDocumentAdded={onDocumentAdded}
      onRemoveDocument={onRemoveDocument}
      uploadLabel="Upload Crypto Statement"
      uploadDescription="Auto-fill from your exchange statement"
      householdReminder="Include crypto holdings for you and your spouse. Leave out children's holdings."
    >
      <CurrencyInput
        label={
          <span className="flex items-center gap-2">
            Bitcoin, Ethereum & Major Crypto
            <WhyTooltip {...fiqhExplanations.cryptoCurrency} />
          </span>
        }
        description="Treated as currency—100% Zakatable"
        householdDescription="Combined major crypto holdings for you and your spouse"
        isHousehold={isHousehold}
        value={data.cryptoCurrency}
        onChange={(value) => updateData({ cryptoCurrency: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'cryptoCurrency')}
        testId="crypto-currency-input"
      />
      <CurrencyInput
        label={
          <span className="flex items-center gap-2">
            Altcoins, Tokens & NFTs (Trading)
            <WhyTooltip {...fiqhExplanations.cryptoTrading} />
          </span>
        }
        description="Held for trading/flipping—100% Zakatable"
        householdDescription="Combined altcoins/NFTs for you and your spouse"
        isHousehold={isHousehold}
        value={data.cryptoTrading}
        onChange={(value) => updateData({ cryptoTrading: value })}
        documentContributions={getDocumentContributionsForField(uploadedDocuments, 'cryptoTrading')}
      />

      <div className="space-y-3 pt-4 border-t border-border">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-foreground">Staking & DeFi</h3>
          <WhyTooltip {...fiqhExplanations.stakedAssets} />
        </div>
        <CurrencyInput
          label="Staked Assets (Principal)"
          description="Your staked principal—fully Zakatable"
          householdDescription="Combined staked assets for you and your spouse"
          isHousehold={isHousehold}
          value={data.stakedAssets}
          onChange={(value) => updateData({ stakedAssets: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'stakedAssets')}
        />
        <CurrencyInput
          label="Vested Staking Rewards"
          description="Only accessible/vested rewards"
          householdDescription="Combined staking rewards for you and your spouse"
          isHousehold={isHousehold}
          value={data.stakedRewardsVested}
          onChange={(value) => updateData({ stakedRewardsVested: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'stakedRewardsVested')}
        />
        <CurrencyInput
          label={
            <span className="flex items-center gap-2">
              Liquidity Pool Value
              <WhyTooltip {...fiqhExplanations.defiLiquidity} />
            </span>
          }
          description={
            (config.assets.crypto.liquidity_pool_rate ?? config.assets.crypto.trading_rate) === 0
              ? "Exempt annually while held under this methodology (include yield received under Vested Staking Rewards or cash)"
              : "Current redeemable value of LP positions"
          }
          householdDescription="Combined LP positions for you and your spouse"
          isHousehold={isHousehold}
          value={data.liquidityPoolValue}
          onChange={(value) => updateData({ liquidityPoolValue: value })}
          documentContributions={getDocumentContributionsForField(uploadedDocuments, 'liquidityPoolValue')}
        />
      </div>
    </AssetStepWrapper>
  );
}
