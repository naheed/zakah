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

import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ZakatFormData } from '@zakatflow/core';
import { getActiveSteps, getNearestStepIndex, type StepId } from '@/lib/wizardSteps';

/** Marks the entries added here, so that returning to one is not taken for a link from outside. */
export const STEP_ENTRY = { calculatorStep: true };

const stepInAddress = () => new URLSearchParams(window.location.search).get('step');

/** The current address with this step in it. The home page has none. */
function addressOf(id: StepId) {
    const params = new URLSearchParams(window.location.search);
    if (id === 'welcome') params.delete('step');
    else params.set('step', id);
    return { pathname: '/', search: params.toString() };
}

/** Gives each calculator step its own address, so the browser's Back and Forward buttons move between steps. */
export function useStepHistory({ stepId, formData, isReady, onStepChange }: {
    stepId: StepId;
    formData: ZakatFormData;
    /** The step that the address asked for is open. */
    isReady: boolean;
    onStepChange: (index: number) => void;
}) {
    const navigate = useNavigate();
    const hasOpened = useRef(false);

    const openAddress = useCallback(() => {
        if (window.location.pathname !== '/') return;
        const requested = stepInAddress() ?? 'welcome';
        const index = getNearestStepIndex(requested, formData);
        const { id } = getActiveSteps(formData)[index];
        if (id !== requested) navigate(addressOf(id), { replace: true, state: STEP_ENTRY });
        onStepChange(index);
    }, [formData, navigate, onStepChange]);

    useEffect(() => {
        if (!isReady) return;
        const isFirst = !hasOpened.current;
        hasOpened.current = true;
        if ((stepInAddress() ?? 'welcome') === stepId && !isFirst) return;
        // Back can be pressed while the calculator is still loading. The address is then the newer of the two.
        if (isFirst && window.history.state?.usr?.calculatorStep) openAddress();
        else navigate(addressOf(stepId), { replace: isFirst, state: STEP_ENTRY });
    }, [stepId, isReady, navigate, openAddress]);

    useEffect(() => {
        if (!isReady) return;
        window.addEventListener('popstate', openAddress);
        return () => window.removeEventListener('popstate', openAddress);
    }, [isReady, openAddress]);
}
