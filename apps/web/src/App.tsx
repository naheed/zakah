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
import { useEffect } from "react";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useAccountKeyVersion } from "@/lib/accountKey";
import { encryptEarlierData } from "@/lib/savedRows";
import { VaultProvider } from "@/context/VaultContext";
import { ZakatPersistenceProvider } from "@/context/ZakatPersistenceContext";
import { VaultGuard } from "@/components/vault";
import { SiteHeader } from "@/components/layout/SiteHeader";
import ScrollToTop from "@/components/ScrollToTop";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import SavedCalculations from "./pages/SavedCalculations";
import Methodology from "./pages/Methodology";
import { MethodologyZMCS } from "./pages/MethodologyZMCS";
import Settings from "./pages/Settings";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Share from "./pages/Share";
import Terms from "./pages/Terms";
import Invite from "./pages/Invite";
import About from "./pages/About";
import NotFound from "./pages/NotFound";
import ExtractionTest from "./pages/ExtractionTest";
import Assets from "./pages/Assets";
import AddAccount from "./pages/AddAccount";
import AccountDetail from "./pages/AccountDetail";
import LogoutSuccess from "./pages/LogoutSuccess";
import DevTools from "./pages/DevTools";
import SankeyTest from "./pages/SankeyTest";
import AccountDeleted from "./pages/AccountDeleted";
import Donations from "./pages/Donations";
import Jurisprudence from "./pages/Jurisprudence";
import Changelog from "./pages/Changelog";
import { MethodologyContributing } from "./pages/MethodologyContributing";
import { initAnalytics } from "./lib/analytics";
import { usePageTracking } from "./hooks/usePageTracking";
import { PRERENDERED_PATHS } from "./lib/prerenderedPaths";

// Initialize Analytics (once)
initAnalytics();

const queryClient = new QueryClient();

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
      <Routes>
        {/* Calculator - Vault optional (frictionless first experience) */}
        <Route path="/" element={
          <VaultGuard optional>
            <Index />
          </VaultGuard>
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
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/about" element={<About />} />
        <Route path="/share" element={<Share />} />
        <Route path="/invite/:code" element={<Invite />} />
        <Route path="/logout" element={<LogoutSuccess />} />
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
