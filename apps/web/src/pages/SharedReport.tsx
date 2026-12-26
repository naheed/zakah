/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { type ReactNode, useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useQuery } from "@tanstack/react-query";
import { Spinner } from "@phosphor-icons/react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { calculateZakat, createZakatReport, defaultFormData, formatCurrency } from "@zakatflow/core";
import { useAuth } from "@/hooks/useAuth";
import { useNisab } from "@/hooks/useNisab";
import { useToast } from "@/hooks/use-toast";
import { getMetalPrices } from "@/lib/region";
import { getNothingDueText, getPricesText, getZakatFormula } from "@/lib/reportRows";
import { clearReturnPath, keepSharedKey, readShare, returnAfterSignIn, type ReceivedShare, type SharedCopy } from "@/lib/reportShares";
import { MessagePage } from "@/components/layout/MessagePage";
import { PageTitle } from "@/components/layout/PageTitle";
import { Button } from "@/components/ui/button";
import { Footer } from "@/components/zakat/Footer";
import { getMethodName } from "@/components/zakat/MethodPicker";
import { SubtotalNotice } from "@/components/zakat/SubtotalNotice";
import { WorkedOut } from "@/components/zakat/report/WorkedOut";

/** A report that someone else shared. It can be read and downloaded, and touches nothing of the reader's own. */
export default function SharedReport() {
  const { id = "" } = useParams();
  const { hash, pathname } = useLocation();
  const navigate = useNavigate();
  const { user, loading, signInWithGoogle } = useAuth();

  // index.html takes the key out of the address when the page loads. This is for a link opened while the page is open.
  useEffect(() => {
    if (hash.length < 2) return;
    keepSharedKey(id, hash.slice(1));
    navigate(pathname, { replace: true });
  }, [hash, id, navigate, pathname]);

  // Back from signing in
  useEffect(() => {
    if (user) clearReturnPath();
  }, [user]);

  const { data: share, isPending, isError, refetch } = useQuery({
    queryKey: ["shared-report", user?.id, id, hash],
    queryFn: () => readShare(id, user!.id),
    enabled: !!user && !hash,
    retry: 1,
  });

  if (!loading && !user) {
    return (
      <Message title="Sign in to read this report">
        <Text>Someone shared a Zakat report with you. Sign in with the email address they shared it with.</Text>
        <Button asChild className="mt-8"><Link to="/auth" onClick={() => returnAfterSignIn(pathname)}>Sign in</Link></Button>
      </Message>
    );
  }
  if (isError) {
    return (
      <Message title="The report can't be opened right now">
        <Text>Check your connection, then try again.</Text>
        <Button className="mt-8" onClick={() => refetch()}>Try again</Button>
      </Message>
    );
  }
  if (loading || isPending) {
    return <Spinner className="mx-auto my-12 h-8 w-8 animate-spin text-primary" aria-label="Loading" />;
  }
  if (!share) {
    return (
      <Message title="This report isn't shared with you">
        <Text>You are signed in as {user?.email}. The report may be shared with another email address, or not any more.</Text>
        <Button className="mt-8" onClick={() => { returnAfterSignIn(pathname); void signInWithGoogle(true); }}>Use another account</Button>
      </Message>
    );
  }
  if (!share.report) {
    return (
      <Message title="Open the link you were sent">
        <Text>
          The report is encrypted, and the key is in the link from {share.from ?? "the person who shared it"}. Open the whole link in this browser.
          If you don't have it, ask them to copy it again.
        </Text>
      </Message>
    );
  }
  return <Report share={share} report={share.report} />;
}

function Report({ share, report }: { share: ReceivedShare; report: SharedCopy }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: priceRow } = useNisab();
  const [isPreparing, setIsPreparing] = useState(false);
  const data = { ...defaultFormData, ...report.formData };
  const today = getMetalPrices(priceRow, data.currency);
  const prices = report.prices ?? { gold: today.gold, silver: today.silver, asOf: today.isLive ? priceRow?.date ?? null : null };
  const metalPrices = { goldPrice: prices.gold, silverPrice: prices.silver, lastUpdated: prices.asOf };
  const result = calculateZakat(data, prices.silver, prices.gold);
  const format = (amount: number) => formatCurrency(amount, data.currency, 0);

  const download = async () => {
    setIsPreparing(true);
    try {
      const { generateZakatPDFV2 } = await import("@/components/zakat/ZakatPDFDocumentV2");
      await generateZakatPDFV2(createZakatReport(data, result), metalPrices, (share.from ?? user?.email)?.split("@")[0]);
    } catch (error) {
      console.error("PDF generation error:", error);
      toast({ title: "We couldn't make the PDF", description: "Please try again.", variant: "destructive" });
    } finally {
      setIsPreparing(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-4rem)]">
      <Head title={report.name} />
      <main className="mx-auto max-w-2xl space-y-12 px-6 py-12">
        <div className="space-y-6">
          <PageTitle
            title={report.name}
            parent={{ to: "/calculations", label: "Reports" }}
            description={`${share.isOwn ? "What people you share it with see." : `Shared by ${share.from ?? "someone else"}.`} Saved ${new Date(report.savedAt).toLocaleDateString("en-US", { dateStyle: "long" })}.`}
          />
          <SubtotalNotice items={result.unassessedAssets} currency={data.currency} />
          <div>
            <h2 className="text-lg font-semibold text-foreground">Zakat due</h2>
            <p className="break-words text-2xl font-semibold tabular-nums text-foreground" data-testid="zakat-due-amount">{format(result.zakatDue)}</p>
            <p className="mt-2 text-muted-foreground">
              {result.isAboveNisab ? `${getZakatFormula(data, result, format)}.` : getNothingDueText(result, format)} Method: {getMethodName(data.madhab)}.
            </p>
          </div>
          <Button size="lg" onClick={download} disabled={isPreparing}>{isPreparing ? "Preparing report" : "Download report"}</Button>
        </div>
        <div className="space-y-4">
          <WorkedOut data={data} result={result} format={format} />
          <p className="text-sm text-muted-foreground">{getPricesText(data, result.nisab, metalPrices)}</p>
        </div>
      </main>
      <Footer />
    </div>
  );
}

const Head = ({ title }: { title: string }) => (
  <Helmet>
    <title>{`${title} | ZakatFlow`}</title>
    <meta name="robots" content="noindex" />
  </Helmet>
);

const Message = ({ title, children }: { title: string; children: ReactNode }) => (
  <MessagePage title={title}><Head title={title} />{children}</MessagePage>
);

const Text = ({ children }: { children: ReactNode }) => <p className="mt-4 text-muted-foreground">{children}</p>;
