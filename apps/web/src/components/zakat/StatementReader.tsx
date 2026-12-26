/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
import { type DragEvent, useRef, useState } from "react";
import { SpinnerGap } from "@phosphor-icons/react";
import { mapExtractionToFormData } from "@/lib/accountImportMapper";
import { readStatement } from "@/lib/readStatement";
import type { NewStatement } from "@/lib/statements";
import { cn } from "@/lib/utils";
import type { DocumentExtractionResult } from "@/hooks/useDocumentParsingV2";
import { Button } from "@/components/ui/button";
import { ExtractionReview, type ReviewedStatement } from "./ExtractionReview";

interface ReadFile {
  id: string;
  file: File;
  result?: DocumentExtractionResult;
  error?: string;
}

const withoutExtension = (name: string) => name.replace(/\.[^/.]+$/, "");

/** Reads files one after the other. The person checks each one, and it is added when they confirm. */
export function StatementReader({ label, currency, onAdd }: { label: string; /** Of the calculation */ currency: string; onAdd: (statement: NewStatement) => void }) {
  const [files, setFiles] = useState<ReadFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const queue = useRef(Promise.resolve());

  const drop = (id: string) => setFiles(current => current.filter(file => file.id !== id));

  const add = (chosen: FileList | null) => {
    const added = [...(chosen ?? [])].map(file => ({ id: crypto.randomUUID(), file }));
    setFiles(current => [...current.filter(({ error }) => !error), ...added]);
    for (const { id, file } of added) {
      queue.current = queue.current.then(async () => {
        const answer = await readStatement(file).then(
          result => ({ result }),
          error => ({ error: error instanceof Error ? error.message : "We could not read this file." }));
        setFiles(current => current.map(entry => entry.id === id ? { ...entry, ...answer } : entry));
      });
    }
  };

  const confirm = ({ id, file, result }: ReadFile, reviewed: ReviewedStatement) => {
    drop(id);
    onAdd({
      ...reviewed,
      fileName: file.name,
      accountId: result?.accountId,
      summary: result?.summary ?? "",
      notes: result?.notes,
      extractedData: mapExtractionToFormData(reviewed.lineItems, reviewed.accountType),
      mimeType: file.type,
    });
  };

  const onDrag = (isOver: boolean) => (event: DragEvent) => {
    event.preventDefault();
    setIsDragging(isOver);
  };

  const toCheck = files.find(({ result }) => result);
  const reading = files.filter(({ result, error }) => !result && !error).length;
  const failed = files.filter(({ error }) => error);
  const waiting = files.length - failed.length - 1;

  return (
    <div className="space-y-6">
      {failed.length > 0 && (
        <div role="alert" className="space-y-1 text-destructive">
          {failed.map(({ id, file, error }) => <p key={id}>{file.name}: {error}</p>)}
        </div>
      )}

      {toCheck?.result ? (
        <>
          <ExtractionReview
            key={toCheck.id}
            initialData={{
              institutionName: toCheck.result.institutionName || withoutExtension(toCheck.file.name),
              accountName: toCheck.result.accountName || "",
              accountType: toCheck.result.accountType,
              documentDate: toCheck.result.documentDate,
              currency: toCheck.result.currency,
              lineItems: toCheck.result.lineItems,
            }}
            addTo={currency}
            onConfirm={reviewed => confirm(toCheck, reviewed)}
            onCancel={() => drop(toCheck.id)}
          />
          {waiting > 0 && <p className="text-muted-foreground">{waiting} more to check after this one.</p>}
        </>
      ) : (
        <div
          onDragEnter={onDrag(true)}
          onDragOver={onDrag(true)}
          onDragLeave={onDrag(false)}
          onDrop={event => { onDrag(false)(event); add(event.dataTransfer.files); }}
          className={cn("space-y-3 rounded-lg border border-dashed p-6", isDragging ? "border-primary bg-primary/5" : "border-input")}
        >
          <input
            ref={fileInput}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.webp"
            aria-label={label}
            className="hidden"
            onChange={event => {
              add(event.target.files);
              event.target.value = ""; // So that the same file can be chosen again
            }}
          />
          <Button variant="outline" className="h-12" onClick={() => fileInput.current?.click()} disabled={reading > 0}>
            {reading > 0 && <SpinnerGap className="animate-spin" />}
            {reading > 1 ? `Reading ${reading} statements...` : reading ? "Reading your statement..." : label}
          </Button>
          <p className="text-sm text-muted-foreground">
            PDF, PNG, JPG or WebP. Google's AI reads the file, and you check the amounts before we add them.{" "}
            <a href="/privacy#ai-processing" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:no-underline">Privacy</a>
          </p>
        </div>
      )}
    </div>
  );
}
