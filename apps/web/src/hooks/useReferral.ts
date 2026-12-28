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

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/runtimeClient';
import { getMyInvite, saveMyInvite } from '@/lib/invites';
import { useAuth } from './useAuth';

export interface ReferralStats {
  /** People who calculated after opening the link */
  totalReferrals: number;
  /** How many of them the amount covers. It grows in groups of 5. */
  peopleInTotals: number;
  totalZakatCalculated: number | null; // null when below privacy threshold
}

type Loaded<T> = T | 'loading' | 'failed';

/** The person's own invite code, and what came of it. Waits until it is known whether they are signed in. */
export function useReferral() {
  const { user, loading: isAuthLoading } = useAuth();
  const userId = user?.id ?? null;
  const [code, setCode] = useState<Loaded<string>>('loading');
  const [stats, setStats] = useState<Loaded<ReferralStats>>('loading');
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const thisLoad = ++latestLoad.current;
    const isLatest = () => thisLoad === latestLoad.current;
    const invite = getMyInvite();
    const known = invite.userId === userId ? invite.code : undefined;
    setCode(known ?? 'loading');
    setStats('loading');

    // The server reads the account from the sign-in that goes with each request
    const ask = async (name: string) => {
      const { data, error } = await supabase.functions.invoke(name, { body: { sessionHash: invite.key } });
      if (error) throw error;
      return data;
    };

    try {
      if (!known) {
        const made: string | undefined = (await ask('generate-referral-code'))?.code;
        if (!made) throw new Error('No code in the answer');
        if (!isLatest()) return;
        saveMyInvite({ key: invite.key, code: made, userId });
        setCode(made);
      }
    } catch (error) {
      console.error('Could not make an invite link:', error);
      if (isLatest()) setCode('failed');
      return;
    }

    try {
      const data = await ask('get-referral-stats');
      if (isLatest()) setStats(data);
    } catch (error) {
      console.error('Could not load the invite count:', error);
      if (isLatest()) setStats('failed');
    }
  }, [userId]);

  useEffect(() => {
    if (!isAuthLoading) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the newest count is the one to outdate
    return () => { latestLoad.current++; };
  }, [isAuthLoading, load]);

  return { code, stats, reload: load };
}
