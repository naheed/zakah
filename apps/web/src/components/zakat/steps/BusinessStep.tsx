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
import { businessContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { YesNoRow } from "../YesNoRow";

export function BusinessStep(props: AssetStepProps) {
  const { data, updateData } = props;
  const { isServiceBusiness } = data;
  const { service_receivables_rate, cash_receivables_rate } = (ZAKAT_PRESETS[data.madhab] ?? DEFAULT_CONFIG).assets.business;
  const leavesOutServiceInvoices = (service_receivables_rate ?? cash_receivables_rate) === 0;

  return (
    <AssetStepWrapper
      {...props}
      content={businessContent}
      stepId="business"
      showUpload={false}
      householdReminder="Include business assets owned by you and your spouse. Leave out children's assets."
    >
      <YesNoRow
        label="Do you only sell services?"
        help="For example consulting, freelancing or software"
        checked={isServiceBusiness}
        onChange={(checked) => updateData({ isServiceBusiness: checked })}
      />
      <AmountFields
        {...props}
        fields={[
          {
            field: "businessCashAndReceivables",
            label: isServiceBusiness ? "Business cash, unpaid invoices and profits you kept" : "Business cash and unpaid invoices",
            help: leavesOutServiceInvoices
              ? "Leave out money you are owed for services until it is paid."
              : isServiceBusiness ? "Count the net profit still in your accounts." : "What the business has today, and what customers owe it.",
            why: isServiceBusiness ? {
              title: "Income from services",
              explanation: "A service business has little to sell, so Zakat falls on its cash and the profit you kept, not on its equipment. This follows Dr. Yusuf Al-Qaradawi.",
            } : undefined,
          },
          ...(isServiceBusiness ? [] : [{
            field: "businessInventory" as const,
            label: "Goods for sale",
            help: "At today's selling price, not what you paid. Include raw materials you will sell.",
          }]),
        ]}
      />
    </AssetStepWrapper>
  );
}
