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

import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Footer } from '@/components/zakat/Footer';
import { landing } from '@/content/marketing';
import { getPrimaryUrl } from '@/lib/domainConfig';
import { receiveInvite } from '@/lib/invites';

export default function Invite() {
  const { code } = useParams<{ code: string }>();

  useEffect(() => {
    if (code) receiveInvite(code);
  }, [code]);

  return (
    <>
      <Helmet>
        <title>You're invited to calculate your Zakat | ZakatFlow</title>
        <meta name="description" content={landing.subhead} />
        <link rel="canonical" href={getPrimaryUrl('/invite')} />
        <meta property="og:url" content={getPrimaryUrl('/invite')} />
      </Helmet>

      <main className="mx-auto max-w-2xl px-4 py-12 md:py-24">
        <h1 className="text-xl font-semibold text-foreground">Someone invited you to calculate your Zakat</h1>
        <p className="mt-4 text-lg text-muted-foreground">{landing.subhead}</p>
        <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
          <Link to="/?start=1">Start Calculating</Link>
        </Button>
        <p className="mt-4 text-muted-foreground">{landing.reassurance}</p>
        <p className="mt-4 text-muted-foreground">When you finish, the person who invited you sees one more person in their count. They never see your name or your own amounts.</p>
        <figure className="mt-12 border-t border-border pt-6 text-muted-foreground">
          <blockquote>"Whoever guides someone to goodness will have a reward like one who did it."</blockquote>
          <figcaption className="mt-1 text-sm">Prophet Muhammad ﷺ</figcaption>
        </figure>
      </main>

      <Footer />
    </>
  );
}
