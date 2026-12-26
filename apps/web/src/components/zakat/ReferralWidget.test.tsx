/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { invoke, auth } = vi.hoisted(() => ({
  invoke: vi.fn(),
  auth: { user: null as { id: string } | null, loading: false },
}));
vi.mock('@/integrations/supabase/runtimeClient', () => ({ supabase: { functions: { invoke } } }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));

import { getMyInvite, saveMyInvite } from '@/lib/invites';
import { ReferralWidget } from './ReferralWidget';

const none = { totalReferrals: 0, peopleInTotals: 0, totalZakatCalculated: null };
let stats: object | null;
const widget = () => <MemoryRouter><ReferralWidget /></MemoryRouter>;
const asked = (name: string) => invoke.mock.calls.filter(([called]) => called === name);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.assign(auth, { user: null, loading: false });
  stats = none;
  invoke.mockReset().mockImplementation(async (name: string) => name === 'generate-referral-code'
    ? { data: { code: 'new00001' }, error: null }
    : { data: stats, error: stats ? null : new Error('offline') });
});

describe('the count', () => {
  it.each([
    [none, 'Nobody has calculated through your link yet.'],
    [{ ...none, totalReferrals: 1 }, '1 person has calculated through your link.'],
    [{ ...none, totalReferrals: 4 }, '4 people have calculated through your link.'],
    [{ totalReferrals: 5, peopleInTotals: 5, totalZakatCalculated: 7_700 }, '5 people have calculated through your link. Together they calculated $8K+ of Zakat.'],
    [{ totalReferrals: 7, peopleInTotals: 5, totalZakatCalculated: 7_700 }, '7 people have calculated through your link. The first 5 calculated $8K+ of Zakat.'],
  ])('%j is shown as "%s"', async (answer, text) => {
    stats = answer;
    render(widget());
    expect(await screen.findByText(text)).toBeTruthy();
  });

  it('says when it could not be loaded, and tries again', async () => {
    stats = null;
    render(widget());
    expect(await screen.findByText('Your count could not be loaded.')).toBeTruthy();
    stats = none;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText(/Nobody has calculated/)).toBeTruthy();
  });
});

describe('the link', () => {
  const link = () => (screen.getByLabelText('Your link') as HTMLInputElement).value;

  it('waits until it is known who is signed in', async () => {
    auth.loading = true;
    const { rerender } = render(widget());
    expect(invoke).not.toHaveBeenCalled();
    Object.assign(auth, { user: { id: 'user-1' }, loading: false });
    rerender(widget());
    await waitFor(() => expect(link()).toMatch(/new00001$/));
    expect(getMyInvite().userId).toBe('user-1');
  });

  it('is brought to the account after signing in, with the proof that this browser made it', async () => {
    saveMyInvite({ key: 'my-key', code: 'visitor1', userId: null });
    auth.user = { id: 'user-1' };
    render(widget());
    await waitFor(() => expect(link()).toMatch(/new00001$/));
    expect(asked('generate-referral-code')).toEqual([['generate-referral-code', { body: { sessionHash: 'my-key' } }]]);
  });

  it('is not asked for again when this browser knows it', async () => {
    saveMyInvite({ key: 'my-key', code: 'visitor1', userId: null });
    render(widget());
    expect(link()).toMatch(/visitor1$/);
    await screen.findByText(/Nobody has calculated/);
    expect(asked('generate-referral-code')).toEqual([]);
  });

  it('never uses the code that usage records are counted with', async () => {
    sessionStorage.setItem('zakat_session_id', 'usage-session');
    render(widget());
    await screen.findByText(/Nobody has calculated/);
    for (const [, { body }] of invoke.mock.calls) expect(body).toEqual({ sessionHash: expect.stringMatching(/^[0-9a-f]{64}$/) });
    expect(sessionStorage.getItem('zakat_session_id')).toBe('usage-session');
  });
});
