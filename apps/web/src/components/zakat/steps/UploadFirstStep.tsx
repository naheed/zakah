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


import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { BatchUploadDropzone } from "@/components/upload/BatchUploadDropzone";
import { StepHeader } from "../StepHeader";
import { UploadSimple } from "@phosphor-icons/react";
import { ZakatFormData } from "@zakatflow/core";
import { getCategoryFlags } from "@/lib/categoryFlags";

interface UploadFirstStepProps {
    onNext: () => void;
}

export function UploadFirstStep({ onNext }: UploadFirstStepProps) {
    const { formData, updateFormData } = useZakatPersistence();

    const handleUploadComplete = (data: Partial<ZakatFormData>) => {
        // A gold fund entered earlier stays when the statements hold only bonds
        const funds = data.investmentFunds && { investmentFunds: { ...formData.investmentFunds, ...data.investmentFunds } };
        updateFormData({ ...data, ...funds, ...getCategoryFlags(data) });

        // Continue to category selection for review
        onNext();
    };

    return (
        <div className="space-y-8">
            <StepHeader
                title="Upload Financial Documents"
                emoji={<UploadSimple className="w-8 h-8 text-primary" weight="duotone" />}
            />

            <div className="bg-card border rounded-xl p-6 shadow-sm">
                <BatchUploadDropzone onUploadComplete={handleUploadComplete} />
            </div>

            <p className="text-center text-sm text-muted-foreground">
                Supported formats: PDF, JPG, PNG. <br />
                Your data is processed securely and not stored permanently.
            </p>
        </div>
    );
}
