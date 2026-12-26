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
}

/** What has to be set for a step to be shown, when it isn't always there. */
const STEP_REQUIREMENTS: Partial<Record<StepId, Partial<ZakatFormData>>> = {
  'upload-first': { entryMethod: 'upload' },
  'categories': { isSimpleMode: false },
  'simple-mode': { isSimpleMode: true },
  'liquid-assets': { isSimpleMode: false },
  'investments': { isSimpleMode: false },
  'retirement': { isSimpleMode: false },
  'precious-metals': { isSimpleMode: false, hasPreciousMetals: true },
  'crypto': { isSimpleMode: false, hasCrypto: true },
  'trusts': { isSimpleMode: false, hasTrusts: true },
  'real-estate': { isSimpleMode: false, hasRealEstate: true },
  'business': { isSimpleMode: false, hasBusiness: true },
  'illiquid-assets': { isSimpleMode: false, hasIlliquidAssets: true },
  'debt-owed-to-you': { isSimpleMode: false, hasDebtOwedToYou: true },
  'liabilities': { isSimpleMode: false },
  'tax': { isSimpleMode: false, hasTaxPayments: true },
};

// Simplified steps: Settings are now in a separate /settings page
const allSteps: Step[] = [
  { id: 'welcome', title: c.wizard.stepTitles.welcome, section: 'intro' },
  { id: 'setup', title: c.wizard.stepTitles.setup, section: 'intro' },
  { id: 'upload-first', title: c.wizard.stepTitles.uploadFirst, section: 'intro' },
  { id: 'categories', title: c.wizard.stepTitles.categories, section: 'intro' },
  // Simple mode step (replaces detailed steps when active)
  { id: 'simple-mode', title: c.wizard.stepTitles.simpleMode, section: 'assets' },
  // Core assets - get to the "aha moment" fast (hidden in simple mode)
  { id: 'liquid-assets', title: c.wizard.stepTitles.liquidAssets, section: 'assets' },
  { id: 'investments', title: c.wizard.stepTitles.investments, section: 'assets' },
  { id: 'retirement', title: c.wizard.stepTitles.retirement, section: 'assets' },
  // Conditional assets (hidden in simple mode)
  { id: 'precious-metals', title: c.wizard.stepTitles.preciousMetals, section: 'assets' },
  { id: 'crypto', title: c.wizard.stepTitles.crypto, section: 'assets' },
  { id: 'trusts', title: c.wizard.stepTitles.trusts, section: 'assets' },
  { id: 'real-estate', title: c.wizard.stepTitles.realEstate, section: 'assets' },
  { id: 'business', title: c.wizard.stepTitles.business, section: 'assets' },
  { id: 'illiquid-assets', title: c.wizard.stepTitles.illiquidAssets, section: 'assets' },
  { id: 'debt-owed-to-you', title: c.wizard.stepTitles.debtOwedToYou, section: 'assets' },
  // Liabilities (hidden in simple mode)
  { id: 'liabilities', title: c.wizard.stepTitles.liabilities, section: 'liabilities' },
  { id: 'tax', title: c.wizard.stepTitles.tax, section: 'liabilities' },
  // Results - the aha moment!
  { id: 'results', title: c.wizard.stepTitles.results, section: 'results' },
];

/** The steps shown for this form data. The wizard's stepIndex counts through this list, not allSteps. */
export function getActiveSteps(data: ZakatFormData): Step[] {
  return allSteps.filter(step =>
    Object.entries(STEP_REQUIREMENTS[step.id] ?? {}).every(([key, value]) => (data[key as keyof ZakatFormData] || false) === value)
  );
}

/** Where the full report sits for this form data. It moves as optional steps are switched on and off. */
export function getResultsStepIndex(data: ZakatFormData): number {
  return getActiveSteps(data).findIndex(step => step.id === 'results');
}

/** Where this step sits, or the closest step before it if this form data no longer shows it. */
export function getNearestStepIndex(id: string | null, data: ZakatFormData): number {
  const position = allSteps.findIndex(step => step.id === id);
  return Math.max(0, getActiveSteps(data).filter(step => allSteps.indexOf(step) <= position).length - 1);
}

/** Where a link to a step leads, and what to set so that the step is shown. Null if there is no such step. */
export function getStepLink(id: string, data: ZakatFormData): { index: number; updates: Partial<ZakatFormData> } | null {
  const step = allSteps.find(candidate => candidate.id === id);
  if (!step) return null;
  const updates = STEP_REQUIREMENTS[step.id] ?? {};
  return { index: getActiveSteps({ ...data, ...updates }).indexOf(step), updates };
}
