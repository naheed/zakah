/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { type FormEvent, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useEncryptionKeys } from "@/hooks/useEncryptionKeys";
import { useToast } from "@/hooks/use-toast";
import { AnalyticsEvents, trackEvent } from "@/lib/analytics";
import { listShares, removeShare, shareReport, type SharedCopy } from "@/lib/reportShares";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/confirm";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ShareReportProps {
  calculationId: string;
  /** The report as it is saved */
  copy: SharedCopy;
}

/** Lets one other person read a saved report. */
export function ShareReport({ calculationId, copy }: ShareReportProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { isReady, encrypt, decrypt } = useEncryptionKeys();
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [isSharing, setIsSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: shares = [], isError, refetch } = useQuery({
    queryKey: ["report-shares", user?.id, calculationId],
    queryFn: () => listShares(user!.id, calculationId, { encrypt, decrypt }),
    enabled: isOpen && !!user && isReady,
  });

  const share = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) return;
    setIsSharing(true);
    setError(null);
    try {
      await shareReport(user, calculationId, email, copy, { encrypt, decrypt });
      trackEvent("Share", AnalyticsEvents.SHARE.REPORT);
      setEmail("");
      await refetch();
    } catch (cause) {
      console.error("Sharing failed:", cause);
      setError(cause instanceof Error && cause.message.startsWith("This is your own") ? cause.message : "The report could not be shared. Please try again.");
    } finally {
      setIsSharing(false);
    }
  };

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast({ title: "Link copied" });
    } catch {
      toast({ title: "The link could not be copied", description: "Allow this site to use the clipboard, then try again.", variant: "destructive" });
    }
  };

  const stop = async (id: string) => {
    try {
      await removeShare(id);
    } catch (cause) {
      console.error("Could not stop sharing:", cause);
      toast({ title: "The report is still shared", description: "Please try again.", variant: "destructive" });
    }
    await refetch();
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="link" className="h-auto p-0 font-normal underline">Share report</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share this report</DialogTitle>
          <DialogDescription className="text-base">
            They can read it but not change it. When you change the report, they see the new version.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={share} className="space-y-2">
          <Label htmlFor="share-email">Their Google email address</Label>
          <div className="flex gap-2">
            <Input id="share-email" type="email" required autoComplete="off" value={email} onChange={event => setEmail(event.target.value)} aria-describedby="share-note" />
            <Button type="submit" disabled={isSharing || !isReady}>{isSharing ? "Sharing" : "Share"}</Button>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </form>

        {isError && <p role="alert" className="text-sm text-destructive">We couldn't load who has this report. Please try again.</p>}
        {shares.length > 0 && (
          <ul>
            {shares.map(({ id, email: recipient, link }) => (
              <li key={id} className="border-b border-border py-3 last:border-b-0">
                <p className="break-words text-foreground">{recipient}</p>
                <div className="mt-1 flex gap-6">
                  {link
                    ? <Button variant="link" className="px-0 font-normal underline" onClick={() => copyLink(link)}>Copy link</Button>
                    : <p className="text-sm text-muted-foreground">Enter this address again to get a new link.</p>}
                  <Confirm
                    title="Stop sharing?"
                    action="Stop sharing"
                    onConfirm={() => stop(id)}
                    trigger={<Button variant="link" className="px-0 font-normal underline" aria-label={`Stop sharing with ${recipient}`}>Stop sharing</Button>}
                  >
                    {recipient} can no longer open this report here. A PDF they downloaded stays with them.
                  </Confirm>
                </div>
              </li>
            ))}
          </ul>
        )}

        <p id="share-note" className="text-sm text-muted-foreground">
          {shares.length > 0
            ? "Send them the link yourself, because we don't send an email. The link opens the report only for that email address. It also holds the key, so we can't read what you share."
            : "You get a link to send them. It opens the report only for that email address."}
        </p>
      </DialogContent>
    </Dialog>
  );
}
