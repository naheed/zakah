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
import { useAuth } from "@/hooks/useAuth";
import { useSavedCalculations, type SavedCalculation } from "@/hooks/useSavedCalculations";
import { useZakatPersistence } from "@/hooks/useZakatPersistence";
import { HomePage } from "../home/HomePage";
import { LandingPage } from "../landing/LandingPage";

interface WelcomeStepProps {
  onNext: () => void;
  onLoadCalculation: (calculation: SavedCalculation) => void;
  onStartOver: () => void;
  onViewResults: () => void;
}

/** The first page. New visitors see what ZakatFlow is. Everyone else sees where they were. */
export function WelcomeStep({ onNext, onLoadCalculation, onStartOver, onViewResults }: WelcomeStepProps) {
  const { user } = useAuth();
  const { stepIndex, uploadedDocuments, startFresh, reportReady } = useZakatPersistence();
  const { calculations, loading } = useSavedCalculations();

  const hasBeenHere = !!user || stepIndex > 0 || uploadedDocuments.length > 0 || reportReady || calculations.length > 0;
  if (!hasBeenHere) return <LandingPage onNext={onNext} />;

  return (
    <HomePage
      reports={calculations}
      isLoading={!!user && loading}
      onNext={onNext}
      onOpenReport={onLoadCalculation}
      onOpenCurrent={onViewResults}
      onStartOver={() => { startFresh(); onStartOver(); }}
    />
  );
}
