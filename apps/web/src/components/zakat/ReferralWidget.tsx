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

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatLargeNumber } from '@zakatflow/core';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useReferral, type ReferralStats } from '@/hooks/useReferral';
import { useToast } from '@/hooks/use-toast';
import { getInviteUrl } from '@/lib/domainConfig';

const MESSAGE = 'Assalamu Alaikum! I used this to calculate my Zakat. It handles 401(k)s, crypto and real estate, it is free, and what you save is encrypted.';

function getShareLinks(url: string) {
  const link = encodeURIComponent(url);
  const text = encodeURIComponent(`${MESSAGE} ${url}`);
  return [
    { name: 'WhatsApp', href: `https://wa.me/?text=${text}` },
    { name: 'Email', href: `mailto:?subject=${encodeURIComponent('A free Zakat calculator')}&body=${text}` },
    { name: 'X', href: `https://twitter.com/intent/tweet?text=${text}` },
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${link}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${link}` },
  ];
}

function describeCount({ totalReferrals: people, peopleInTotals, totalZakatCalculated }: ReferralStats) {
  if (!people) return 'Nobody has calculated through your link yet.';
  const count = `${people} ${people === 1 ? 'person has' : 'people have'} calculated through your link.`;
  if (totalZakatCalculated === null) return count;
  return `${count} ${peopleInTotals < people ? `The first ${peopleInTotals}` : 'Together they'} calculated ${formatLargeNumber(totalZakatCalculated)} of Zakat.`;
}

/** The person's own link to ZakatFlow, ways to send it, and what came of it */
export function ReferralWidget() {
  const { toast } = useToast();
  const { user, loading: isAuthLoading } = useAuth();
  const { code, stats, reload } = useReferral();
  const [copied, setCopied] = useState(false);
  const failed = code === 'failed';
  const inviteUrl = failed || code === 'loading' ? '' : getInviteUrl(code);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: 'The link was not copied', description: 'Please copy it yourself.', variant: 'destructive' });
    }
  };

  return (
    <div className="space-y-8">
      {failed ? (
        <div className="space-y-4">
          <p role="alert" className="text-muted-foreground">Your link could not be made. Check your connection.</p>
          <Button onClick={reload}>Try again</Button>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <Label htmlFor="invite-link">Your link</Label>
            <div className="flex gap-2">
              <Input id="invite-link" readOnly value={inviteUrl} placeholder="Making your link…" className="h-12" />
              <Button onClick={handleCopy} disabled={!inviteUrl} className="h-12 min-w-28">{copied ? 'Copied' : 'Copy link'}</Button>
            </div>
          </div>
          {inviteUrl && (
            <ul aria-label="Send it with">
              {getShareLinks(inviteUrl).map(({ name, href }) => (
                <li key={name} className="border-b border-border">
                  <a href={href} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center text-primary underline underline-offset-4 hover:no-underline">{name}</a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {!failed && (
        <section aria-labelledby="invite-count" className="space-y-2 text-muted-foreground">
          <h2 id="invite-count" className="text-lg font-semibold text-foreground">Who used your link</h2>
          <div role="status" className="text-foreground">
            {stats === 'loading' ? 'Loading your count…' : stats === 'failed' ? 'Your count could not be loaded.' : describeCount(stats)}
          </div>
          {stats === 'failed' && <Button variant="outline" onClick={reload}>Try again</Button>}
          <p>We count each person who opens your link and calculates within 30 days. You never see who they are. You see their total Zakat, rounded, for groups of 5 people or more.</p>
          {!user && !isAuthLoading && (
            <p>Your link and count are kept in this browser. <Link to="/auth" className="text-primary underline underline-offset-4 hover:no-underline">Sign in</Link> to have them on all your devices.</p>
          )}
        </section>
      )}
      <figure className="text-muted-foreground">
        <blockquote>&quot;Whoever calls to guidance will have a reward similar to those who follow him, without detracting from their rewards at all.&quot;</blockquote>
        <p lang="ar" dir="rtl" className="mt-2 font-arabic">مَنْ دَعَا إِلَى هُدًى كَانَ لَهُ مِنَ الأَجْرِ مِثْلُ أُجُورِ مَنْ تَبِعَهُ لاَ يَنْقُصُ ذَلِكَ مِنْ أُجُورِهِمْ شَيْئًا</p>
        <figcaption className="mt-2 text-sm">Prophet Muhammad ﷺ, Ṣaḥīḥ Muslim 2674</figcaption>
      </figure>
    </div>
  );
}
