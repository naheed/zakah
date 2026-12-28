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

import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { ThemeProvider } from "next-themes";
import { type ReactNode, Suspense, lazy, useEffect } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useAccountKeyVersion } from "@/lib/accountKey";
import { getReturnPath } from "@/lib/reportShares";
import { encryptEarlierData } from "@/lib/savedRows";
import { VaultProvider } from "@/context/VaultContext";
import { ZakatPersistenceProvider } from "@/context/ZakatPersistenceContext";
import { VaultGuard } from "@/components/vault";
import { SiteHeader } from "@/components/layout/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import Index from "./pages/Index";
import { initAnalytics } from "./lib/analytics";
import { usePageTracking } from "./hooks/usePageTracking";
import { PRERENDERED_PATHS } from "./lib/prerenderedPaths";

const Auth = lazy(() => import("./pages/Auth"));
const SavedCalculations = lazy(() => import("./pages/SavedCalculations"));
const Metrics = lazy(() => import("./pages/Metrics"));
const Methodology = lazy(() => import("./pages/Methodology"));
const MethodologyZMCS = lazy(() => import("./pages/MethodologyZMCS").then((m) => ({ default: m.MethodologyZMCS })));
const MethodologyContributing = lazy(() => import("./pages/MethodologyContributing").then((m) => ({ default: m.MethodologyContributing })));
const Settings = lazy(() => import("./pages/Settings"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const SharedReport = lazy(() => import("./pages/SharedReport"));
const Share = lazy(() => import("./pages/Share"));
const Terms = lazy(() => import("./pages/Terms"));
const Invite = lazy(() => import("./pages/Invite"));
const About = lazy(() => import("./pages/About"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Assets = lazy(() => import("./pages/Assets"));
const AddAccount = lazy(() => import("./pages/AddAccount"));
const AccountDetail = lazy(() => import("./pages/AccountDetail"));
const LogoutSuccess = lazy(() => import("./pages/LogoutSuccess"));
const AccountDeleted = lazy(() => import("./pages/AccountDeleted"));
const Donations = lazy(() => import("./pages/Donations"));
const Jurisprudence = lazy(() => import("./pages/Jurisprudence"));
const Changelog = lazy(() => import("./pages/Changelog"));
const DevTools = lazy(() => import("./pages/DevTools"));
const ExtractionTest = lazy(() => import("./pages/ExtractionTest"));
const SankeyTest = lazy(() => import("./pages/SankeyTest"));

// Initialize Analytics (once)
initAnalytics();

const queryClient = new QueryClient();

/** Signing in ends on the home page. This goes on to the page the person signed in for, before the calculator starts. */
function AfterSignIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const path = getReturnPath();
  if (!path || (!user && !loading)) return <>{children}</>;
  return user ? <Navigate to={path} replace /> : <div className="min-h-screen" aria-busy="true" />;
}

function AppContent() {
  usePageTracking();
  const { user } = useAuth();
  const keyVersion = useAccountKeyVersion();
  // Also after a person enters their phrase, because nothing can be encrypted before
  useEffect(() => {
    if (user) void encryptEarlierData(user.id);
  }, [user, keyVersion]);

  return (
    <>
      <ScrollToTop />
      <SiteHeader />
      <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
        <Routes>
          {/* Calculator - Vault optional (frictionless first experience) */}
          <Route path="/" element={
            <AfterSignIn>
              <VaultGuard optional>
                <Index />
              </VaultGuard>
            </AfterSignIn>
          } />

          <Route path="/auth" element={<Auth />} />

          {/* Public Content Pages */}
          <Route path="/about" element={<About />} />
          <Route path="/jurisprudence" element={<Jurisprudence />} />
          <Route path="/changelog" element={<Changelog />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/terms" element={<Terms />} />

          {/* The build also writes these pages as /privacy.html and so on */}
          {PRERENDERED_PATHS.map((path) => (
            <Route key={path} path={`${path}.html`} element={<Navigate to={path} replace />} />
          ))}

          {/* Protected data routes - Vault required */}
          <Route path="/calculations" element={
            <VaultGuard>
              <SavedCalculations />
            </VaultGuard>
          } />
          <Route path="/shared/:id" element={<SharedReport />} />
          <Route path="/assets" element={
            <VaultGuard>
              <Assets />
            </VaultGuard>
          } />
          <Route path="/assets/add" element={
            <VaultGuard>
              <AddAccount />
            </VaultGuard>
          } />
          <Route path="/assets/:accountId" element={
            <VaultGuard>
              <AccountDetail />
            </VaultGuard>
          } />
          <Route path="/donations" element={
            <VaultGuard>
              <Donations />
            </VaultGuard>
          } />

          {/* Public routes */}
          <Route path="/methodology" element={<Methodology />} />
          <Route path="/methodology/zmcs" element={<MethodologyZMCS />} />
          <Route path="/methodology/zmcs/contributing" element={<MethodologyContributing />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/share" element={<Share />} />
          <Route path="/invite/:code" element={<Invite />} />
          <Route path="/logout" element={<LogoutSuccess />} />
          <Route path="/metrics" element={<Metrics />} />
          <Route path="/account-deleted" element={<AccountDeleted />} />

          {/* Dev/debug routes — only accessible in development mode */}
          {import.meta.env.DEV && (
            <>
              <Route path="/dev" element={<DevTools />} />
              <Route path="/extraction-test" element={<ExtractionTest />} />
              <Route path="/sankey-test" element={<SankeyTest />} />
            </>
          )}

          {/* Catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}

const App = () => (
  <HelmetProvider>
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <VaultProvider>
            <ZakatPersistenceProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <BrowserRouter>
                  <AppContent />
                </BrowserRouter>
              </TooltipProvider>
            </ZakatPersistenceProvider>
          </VaultProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </HelmetProvider>
);

export default App;
