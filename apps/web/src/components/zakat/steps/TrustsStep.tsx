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

import { useState } from "react";
import { type UploadedDocument, ZAKAT_PRESETS } from "@zakatflow/core";
import { trustsContent } from "@/content/steps";
import { getFiqhExplanations } from "@/content/fiqhExplanations";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { AmountFields } from "../AmountFields";
import { AssetStepWrapper } from "../AssetStepWrapper";
import { TrustAllocationDialog } from "../TrustAllocationDialog";
import { Explanation, Why } from "../Why";
import { YesNoRow } from "../YesNoRow";

export function TrustsStep(props: AssetStepProps) {
  const { data, updateData, onDocumentAdded } = props;
  const why = getFiqhExplanations(ZAKAT_PRESETS[data.madhab] ?? ZAKAT_PRESETS.bradford);
  const [allocationDialog, setAllocationDialog] = useState<{
    open: boolean;
    value: number;
    documentName: string;
    pendingDocument: Omit<UploadedDocument, 'id' | 'uploadedAt'> | null;
  }>({
    open: false,
    value: 0,
    documentName: "",
    pendingDocument: null,
  });

  // Custom handler for trust documents that need categorization
  const handleTrustDocumentAdded = (doc: Omit<UploadedDocument, 'id' | 'uploadedAt'>) => {
    const extractedData = doc.extractedData;

    // Check if document has trust values that need categorization
    const hasTrustValue = (extractedData.revocableTrustValue && extractedData.revocableTrustValue > 0) ||
      (extractedData.irrevocableTrustValue && extractedData.irrevocableTrustValue > 0);

    // If document has a generic trust value, ask user to categorize
    const totalTrustValue = (extractedData.revocableTrustValue || 0) + (extractedData.irrevocableTrustValue || 0);

    if (hasTrustValue && totalTrustValue > 0) {
      setAllocationDialog({
        open: true,
        value: totalTrustValue,
        documentName: doc.fileName,
        pendingDocument: doc,
      });
    } else {
      // No trust values, just add the document normally
      onDocumentAdded(doc);
    }
  };

  const handleAllocationConfirm = (allocation: { revocable: number; irrevocable: number }) => {
    if (allocationDialog.pendingDocument) {
      // Update the document's extracted data with the user's allocation
      const updatedDoc = {
        ...allocationDialog.pendingDocument,
        extractedData: {
          ...allocationDialog.pendingDocument.extractedData,
          revocableTrustValue: allocation.revocable,
          irrevocableTrustValue: allocation.irrevocable,
        },
      };
      onDocumentAdded(updatedDoc);

      // Update form data with new allocations
      updateData({
        revocableTrustValue: data.revocableTrustValue + allocation.revocable,
        irrevocableTrustValue: data.irrevocableTrustValue + allocation.irrevocable,
      });
    }
    setAllocationDialog({ open: false, value: 0, documentName: "", pendingDocument: null });
  };

  return (
    <>
      <AssetStepWrapper
        {...props}
        content={trustsContent}
        stepId="trusts"
        onDocumentAdded={handleTrustDocumentAdded}
        uploadLabel="Choose a trust statement"
        householdReminder="Include trusts that belong to you and your spouse. Leave out children's trusts."
      >
        <AmountFields
          {...props}
          fields={[{
            field: "revocableTrustValue",
            label: "Trusts you can change or cancel",
            help: "Also called revocable or living trusts. They count in full, because you are still in control.",
            why: why.revocableTrust,
          }]}
        />

        <YesNoRow
          label="Do you have a trust you can't cancel, but can take money out of?"
          help="This is an irrevocable trust with access to the principal. Without access it doesn't count."
          checked={data.irrevocableTrustAccessible}
          onChange={(checked) => updateData({ irrevocableTrustAccessible: checked })}
        />
        <Why text="Ownership decides." about="Irrevocable trusts" className="text-muted-foreground"><Explanation {...why.irrevocableTrust} /></Why>
        {data.irrevocableTrustAccessible && (
          <AmountFields {...props} fields={[{ field: "irrevocableTrustValue", label: "Value of that trust", help: "What you could take out today." }]} />
        )}

        <Why
          text="Leave out a trust that pays a charity first (CLAT). It doesn't count during that time."
          about="Charitable lead annuity trusts"
          className="text-muted-foreground"
        >
          <Explanation {...why.clatTrust} />
        </Why>
      </AssetStepWrapper>

      <TrustAllocationDialog
        open={allocationDialog.open}
        onOpenChange={(open) => setAllocationDialog(prev => ({ ...prev, open }))}
        extractedValue={allocationDialog.value}
        documentName={allocationDialog.documentName}
        onConfirm={handleAllocationConfirm}
      />
    </>
  );
}
