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

import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Spinner } from "@phosphor-icons/react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { getPrimaryUrl } from "@/lib/domainConfig";

export default function Auth() {
  const navigate = useNavigate();
  const { user, loading, signInWithGoogle } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    if (user && !loading) navigate("/");
  }, [user, loading, navigate]);

  const signIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error: unknown) {
      toast({
        title: "You are not signed in",
        description: error instanceof Error ? error.message : "Google could not sign you in. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <Helmet>
        <title>Sign in | ZakatFlow</title>
        <meta name="description" content="Sign in to keep your Zakat reports, donations and accounts in one place." />
        <link rel="canonical" href={getPrimaryUrl("/auth")} />
        <meta property="og:url" content={getPrimaryUrl("/auth")} />
      </Helmet>
      <h1 className="text-xl font-semibold text-foreground">Sign in</h1>
      {loading ? (
        <Spinner className="mt-8 h-8 w-8 animate-spin text-primary" aria-label="Loading" />
      ) : (
        <>
          <p className="mt-4 text-muted-foreground">
            Keep your reports, donations and accounts. They are encrypted in your browser before they are saved. Donations and accounts open on any device, and a report only in the browser that saved it.
          </p>
          <Button onClick={signIn} className="mt-8 h-12 w-full sm:w-auto">Continue with Google</Button>
          <p className="mt-6">
            <Link to="/" className="text-primary underline underline-offset-4 hover:no-underline">Continue without an account</Link>
          </p>
          <p className="mt-8 text-sm text-muted-foreground">
            By signing in you agree to our{" "}
            <Link to="/terms" className="text-primary underline underline-offset-4 hover:no-underline">Terms</Link> and{" "}
            <Link to="/privacy" className="text-primary underline underline-offset-4 hover:no-underline">Privacy Policy</Link>.
          </p>
        </>
      )}
    </main>
  );
}
