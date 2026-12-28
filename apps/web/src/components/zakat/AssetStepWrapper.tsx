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

import type { ReactNode } from "react";
import type { StepContent } from "@/content/steps";
import type { AssetStepProps } from "@/hooks/useDocumentExtraction";
import { hasLinkedBanks } from "@/lib/region";
import { getTopic, getTopicText } from "@/lib/topics";
import { FillIn } from "./FillIn";
import { QuestionLayout } from "./QuestionLayout";

interface AssetStepWrapperProps extends AssetStepProps {
  content: StepContent;
  stepId: string;
  showUpload?: boolean;
  uploadLabel?: string;
  householdReminder?: string;
  children: ReactNode;
}

/** A page with amounts. Where statements or banks have them, it first offers to fill them in. */
export function AssetStepWrapper({ content, stepId, showUpload = true, uploadLabel, householdReminder, children, ...props }: AssetStepWrapperProps) {
  const { data, updateData } = props;
  const topic = getTopic(stepId === "debt-owed" ? "debt-owed-to-you" : stepId);

  return (
    <QuestionLayout title={topic ? getTopicText(topic, data).label : "What you owe"} stepId={topic?.id ?? stepId} content={content} data={data} updateData={updateData}>
      {data.isHousehold && householdReminder && <p>{householdReminder}</p>}
      {showUpload && (
        <FillIn {...props} stepId={stepId} openLabel={hasLinkedBanks(data) ? "Fill in from a statement or bank" : "Fill in from a statement"} uploadLabel={uploadLabel} />
      )}
      {children}
    </QuestionLayout>
  );
}
