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
import { TOPICS, getTopic, getTopicText, isTopicOn } from './topics';

export type StepId =
  | 'welcome'
  | 'setup'
  | 'simple-mode'
  | 'liquid-assets'
  | 'investments'
  | 'retirement'
  | 'precious-metals'
  | 'crypto'
  | 'real-estate'
  | 'business'
  | 'debt-owed-to-you'
  | 'trusts'
  | 'illiquid-assets'
  | 'tax'
  | 'liabilities'
  | 'results';

export interface Step {
  id: StepId;
  title: string;
}

const ALL_STEPS: StepId[] = ['welcome', 'setup', 'simple-mode', ...TOPICS.map(topic => topic.id), 'liabilities', 'results'];

const TITLES: Partial<Record<StepId, string>> = {
  'welcome': 'Welcome',
  'setup': 'What do you have?',
  'simple-mode': 'Quick estimate',
  'liabilities': 'What you owe',
  'results': 'Your Zakat',
};

/** Steps that are now part of the first page. Saved links to them open it. */
const MOVED_STEPS: Record<string, StepId> = { 'categories': 'setup', 'upload-first': 'setup', 'currency': 'setup' };

function isShown(id: StepId, data: ZakatFormData): boolean {
  if (id === 'welcome' || id === 'setup' || id === 'results') return true;
  if (id === 'simple-mode') return !!data.isSimpleMode;
  const topic = getTopic(id);
  return !data.isSimpleMode && (!topic || isTopicOn(topic, data));
}

/** The steps shown for this form data. The wizard's stepIndex counts through this list. */
export function getActiveSteps(data: ZakatFormData): Step[] {
  return ALL_STEPS.filter(id => isShown(id, data)).map(id => {
    const topic = getTopic(id);
    return { id, title: topic ? getTopicText(topic, data).label : TITLES[id]! };
  });
}

/** Where the full report sits for this form data. It moves as topics are ticked and unticked. */
export function getResultsStepIndex(data: ZakatFormData): number {
  return getActiveSteps(data).findIndex(step => step.id === 'results');
}

/** Where this step sits, or the closest step before it if this form data no longer shows it. */
export function getNearestStepIndex(id: string | null, data: ZakatFormData): number {
  const position = ALL_STEPS.indexOf(MOVED_STEPS[id ?? ''] ?? id);
  return Math.max(0, getActiveSteps(data).filter(step => ALL_STEPS.indexOf(step.id) <= position).length - 1);
}

/** Where a link to a step leads, and what to set so that the step is shown. Null if there is no such step. */
export function getStepLink(link: string, data: ZakatFormData): { index: number; updates: Partial<ZakatFormData> } | null {
  const id = MOVED_STEPS[link] ?? ALL_STEPS.find(candidate => candidate === link);
  if (!id) return null;
  const topic = getTopic(id);
  const updates: Partial<ZakatFormData> = topic ? { isSimpleMode: false, [topic.flag]: true }
    : id === 'simple-mode' ? { isSimpleMode: true }
      : id === 'liabilities' ? { isSimpleMode: false }
        : {};
  return { index: getActiveSteps({ ...data, ...updates }).findIndex(step => step.id === id), updates };
}
