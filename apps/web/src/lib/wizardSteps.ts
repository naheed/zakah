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

import type { ZakatFormData } from '@zakatflow/core';
import { content as c } from '@/content';

export type StepId =
  | 'welcome'
  | 'setup'
  | 'upload-first'
  | 'currency'
  | 'categories'
  | 'simple-mode'
  | 'liquid-assets'
  | 'precious-metals'
  | 'crypto'
  | 'investments'
  | 'retirement'
  | 'trusts'
  | 'real-estate'
  | 'business'
  | 'illiquid-assets'
  | 'debt-owed-to-you'
  | 'liabilities'
  | 'tax'
  | 'results';

export interface Step {
  id: StepId;
  title: string;
  section: 'intro' | 'assets' | 'liabilities' | 'results';
  condition?: (data: ZakatFormData) => boolean;
}

// Simplified steps: Settings are now in a separate /settings page
const allSteps: Step[] = [
  { id: 'welcome', title: c.wizard.stepTitles.welcome, section: 'intro' },
  { id: 'setup', title: c.wizard.stepTitles.setup, section: 'intro' },
  { id: 'upload-first', title: c.wizard.stepTitles.uploadFirst, section: 'intro', condition: (data) => data.entryMethod === 'upload' },
  { id: 'categories', title: c.wizard.stepTitles.categories, section: 'intro', condition: (data) => !data.isSimpleMode },
  // Simple mode step (replaces detailed steps when active)
  { id: 'simple-mode', title: c.wizard.stepTitles.simpleMode, section: 'assets', condition: (data) => data.isSimpleMode },
  // Core assets - get to the "aha moment" fast (hidden in simple mode)
  { id: 'liquid-assets', title: c.wizard.stepTitles.liquidAssets, section: 'assets', condition: (data) => !data.isSimpleMode },
  { id: 'investments', title: c.wizard.stepTitles.investments, section: 'assets', condition: (data) => !data.isSimpleMode },
  { id: 'retirement', title: c.wizard.stepTitles.retirement, section: 'assets', condition: (data) => !data.isSimpleMode },
  // Conditional assets (hidden in simple mode)
  { id: 'precious-metals', title: c.wizard.stepTitles.preciousMetals, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasPreciousMetals },
  { id: 'crypto', title: c.wizard.stepTitles.crypto, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasCrypto },
  { id: 'trusts', title: c.wizard.stepTitles.trusts, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasTrusts },
  { id: 'real-estate', title: c.wizard.stepTitles.realEstate, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasRealEstate },
  { id: 'business', title: c.wizard.stepTitles.business, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasBusiness },
  { id: 'illiquid-assets', title: c.wizard.stepTitles.illiquidAssets, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasIlliquidAssets },
  { id: 'debt-owed-to-you', title: c.wizard.stepTitles.debtOwedToYou, section: 'assets', condition: (data) => !data.isSimpleMode && data.hasDebtOwedToYou },
  // Liabilities (hidden in simple mode)
  { id: 'liabilities', title: c.wizard.stepTitles.liabilities, section: 'liabilities', condition: (data) => !data.isSimpleMode },
  { id: 'tax', title: c.wizard.stepTitles.tax, section: 'liabilities', condition: (data) => !data.isSimpleMode && data.hasTaxPayments },
  // Results - the aha moment!
  { id: 'results', title: c.wizard.stepTitles.results, section: 'results' },
];

/** The steps shown for this form data. The wizard's stepIndex counts through this list, not allSteps. */
export function getActiveSteps(data: ZakatFormData): Step[] {
  return allSteps.filter(step => !step.condition || step.condition(data));
}

/** Where the full report sits for this form data. It moves as optional steps are switched on and off. */
export function getResultsStepIndex(data: ZakatFormData): number {
  return getActiveSteps(data).findIndex(step => step.id === 'results');
}
