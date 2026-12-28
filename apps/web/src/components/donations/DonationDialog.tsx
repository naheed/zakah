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
import { type ChangeEvent, type FormEvent, useRef, useState } from "react";
import { toDay } from "@zakatflow/core";
import { SpinnerGap } from "@phosphor-icons/react";
import { getCurrencyName } from "@/lib/donationCurrency";
import { currencySymbol } from "@/lib/region";
import { supabase } from "@/integrations/supabase/runtimeClient";
import { type Donation, type RecordedDonation, type ZakatRecipientCategory, ZAKAT_RECIPIENT_CATEGORIES } from "@/types/donations";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type DonationValues = Omit<Donation, "id" | "user_id" | "zakat_year_id" | "created_at" | "updated_at"> & { currency: string };

interface DonationDialogProps {
  /** The donation to change. Without it, a new one is added. */
  donation?: RecordedDonation;
  /** The currency of this year's Zakat */
  currency: string;
  onSave: (values: DonationValues) => void;
  onDelete?: () => void;
  onClose: () => void;
}

interface Receipt {
  donationAmount?: number | string;
  organizationName?: string;
  donationDate?: string;
  taxId?: string;
  address?: string;
  campaign?: string;
}

const readBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve((reader.result as string).split(",")[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export function DonationDialog({ donation, currency, onSave, onDelete, onClose }: DonationDialogProps) {
  const [values, setValues] = useState({
    amount: donation ? String(donation.amount) : "",
    currency: donation?.currency ?? currency,
    recipient: donation?.recipient_name ?? "",
    category: donation?.recipient_category ?? "AL_FUQARAA" as ZakatRecipientCategory,
    date: donation?.donation_date ?? toDay(),
    notes: donation?.notes ?? "",
    isFromReceipt: donation?.extracted_via_ai ?? false,
  });
  const update = (changes: Partial<typeof values>) => setValues(current => ({ ...current, ...changes }));
  const [receipt, setReceipt] = useState<"reading" | "read" | "failed" | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const readReceipt = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // So that the same file can be tried again
    if (!file) return;
    setReceipt("reading");
    try {
      const { data, error } = await supabase.functions.invoke("parse-financial-document", {
        body: {
          documentBase64: await readBase64(file),
          documentType: "Donation Receipt",
          mimeType: file.type,
          extractionType: "donation_receipt",
        },
      });
      if (error || !data?.success || !data.data) throw error ?? new Error("Nothing was read");
      const found = data.data as Receipt;
      const details = [
        found.taxId && `Tax ID: ${found.taxId}`,
        found.address && `Address: ${found.address}`,
        found.campaign && `Campaign: ${found.campaign}`,
      ].filter(Boolean).join(", ");
      setValues(current => ({
        ...current,
        amount: found.donationAmount ? String(found.donationAmount) : current.amount,
        recipient: found.organizationName || current.recipient,
        date: found.donationDate || current.date,
        notes: [current.notes, details].filter(Boolean).join("\n"),
        isFromReceipt: true,
      }));
      setReceipt("read");
    } catch (error) {
      console.error("Receipt could not be read:", error);
      setReceipt("failed");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    onSave({
      amount: parseFloat(values.amount),
      currency: values.currency,
      recipient_name: values.recipient.trim(),
      recipient_category: values.category,
      donation_date: values.date,
      notes: values.notes || undefined,
      receipt_url: donation?.receipt_url,
      extracted_via_ai: values.isFromReceipt,
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-h-dvh overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{donation ? "Change this donation" : "Add a donation"}</DialogTitle>
          <DialogDescription className="sr-only">The amount, who received it and when.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-6">
          {!donation && (
            <div>
              <input ref={fileInput} type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" onChange={readReceipt} className="hidden" aria-label="Receipt" />
              <Button type="button" variant="link" className="h-auto p-0 font-normal underline" disabled={receipt === "reading"} onClick={() => fileInput.current?.click()}>
                {receipt === "reading" && <SpinnerGap className="animate-spin" />}
                {receipt === "reading" ? "Reading your receipt..." : "Read these from a receipt"}
              </Button>
              <p role="status" className="text-sm text-muted-foreground">
                {receipt === "read" ? "Check what we read before you save it."
                  : receipt === "failed" ? "We couldn't read this receipt. Try another file, or type it in."
                    : "PDF, PNG, JPG or WebP. AI reads it."}
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="amount">Amount</Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{currencySymbol(values.currency)}</span>
              <Input id="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required value={values.amount} onChange={(e) => update({ amount: e.target.value })} className="h-12 pl-8" />
            </div>
            {values.currency !== currency && (
              <p className="text-sm text-muted-foreground">
                Your Zakat for this year is in {getCurrencyName(currency)}, so this doesn't count towards it.{" "}
                <Button type="button" variant="link" className="h-auto p-0 text-sm font-normal underline" onClick={() => update({ currency, amount: "" })}>
                  Enter it in {getCurrencyName(currency)}
                </Button>
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="recipient">Who received it</Label>
            <Input id="recipient" required pattern=".*\S.*" value={values.recipient} onChange={(e) => update({ recipient: e.target.value })} className="h-12" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="category">Who it is for</Label>
            <Select value={values.category} onValueChange={(category) => update({ category: category as ZakatRecipientCategory })}>
              <SelectTrigger id="category" className="h-12"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(ZAKAT_RECIPIENT_CATEGORIES).map(([key, { english }]) => <SelectItem key={key} value={key}>{english}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              {ZAKAT_RECIPIENT_CATEGORIES[values.category].description}. The Quran names eight groups who can receive Zakat (9:60).
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="date">Date</Label>
            <Input id="date" type="date" required value={values.date} onChange={(e) => update({ date: e.target.value })} className="h-12" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea id="notes" value={values.notes} onChange={(e) => update({ notes: e.target.value })} rows={2} />
          </div>
          <DialogFooter className="gap-2">
            {onDelete && (
              <Button type="button" variant="link" className="font-normal text-destructive underline sm:mr-auto sm:px-0" onClick={() => isDeleting ? onDelete() : setIsDeleting(true)}>
                {isDeleting ? "Yes, delete it" : "Delete"}
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={receipt === "reading"}>Save donation</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
