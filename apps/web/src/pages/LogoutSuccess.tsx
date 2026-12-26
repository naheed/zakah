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

import { Helmet } from 'react-helmet-async';
import { CheckCircle, ArrowRight } from '@phosphor-icons/react';
import { ReferralWidget } from '@/components/zakat/ReferralWidget';
import { ImpactStats } from '@/components/zakat/ImpactStats';
import { Button } from '@/components/ui/button';
import { useUsageMetrics } from '@/hooks/useUsageMetrics';
import { useAuth } from '@/hooks/useAuth';

export default function LogoutSuccess() {
    const { data: metrics, isLoading } = useUsageMetrics();
    const { signInWithGoogle } = useAuth();

    return (
        <div className="min-h-[calc(100dvh-4rem)] bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
            <Helmet>
                <title>Signed Out - ZakatFlow</title>
            </Helmet>

            <div className="w-full max-w-md space-y-10 relative z-10">

                {/* 1. Confirmation Header */}
                <div className="flex flex-col items-center text-center space-y-6">
                    <div className="space-y-2">
                        <div className="w-12 h-12 rounded-full bg-success-container flex items-center justify-center mx-auto mb-4">
                            <CheckCircle className="w-6 h-6 text-success-on-container" strokeWidth={2.5} />
                        </div>
                        <h1 className="text-xl font-semibold text-foreground">
                            You're signed out
                        </h1>
                        <p className="text-base text-muted-foreground max-w-xs mx-auto">
                            Your data stays encrypted. Only you can access it with your account.
                        </p>
                    </div>
                </div>

                {/* 2. Share CTA (Moved up) */}
                <div>
                    <ReferralWidget variant="compact" />
                </div>

                {/* 3. Community Impact (Assets + Zakat only) */}
                <div>
                    <ImpactStats
                        isLoading={isLoading}
                        totalReferrals={metrics?.allTime.calculations || 0}
                        totalAssetsCalculated={metrics?.allTime.totalAssets || 0}
                        totalZakatCalculated={metrics?.allTime.totalZakat || 0}
                        variant="community"
                        title="Community Impact"
                    />
                </div>

                {/* 4. Sign Back In (Direct OAuth, bypasses /auth page) */}
                <div className="text-center">
                    <Button
                        variant="link"
                        size="lg"
                        className="text-base font-semibold text-muted-foreground hover:text-foreground gap-2 transition-colors"
                        onClick={() => signInWithGoogle(true)}
                    >
                        Sign back in
                        <ArrowRight className="w-4 h-4" />
                    </Button>
                </div>

            </div>

        </div>
    );
}
