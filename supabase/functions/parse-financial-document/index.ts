import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import { countLater, oneOf } from "../_shared/usageCounts.ts";
import {
  ACCOUNT_TYPES,
  GEMINI_MODEL,
  type ExtractionLineItem,
  aggregateLegacyData,
  anonymizedLogEntry,
  buildGeminiExtractionRequest,
  readCurrencyCode,
} from "./extractionConfig.ts";

const READS_PER_HOUR = 30; // A person can choose several statements at once
/** For everyone together, so that the cost of a day has an end. Change it with DOCUMENT_READS_PER_DAY. */
const READS_PER_DAY = 1000;
const HOUR_MS = 60 * 60 * 1000;

/** What the model fills in. Which fields depends on the kind of document. */
interface ModelAnswer {
  lineItems?: ExtractionLineItem[];
  accountType?: string;
  documentDate?: string;
  summary?: string;
  institutionName?: string;
  accountName?: string;
  accountId?: string;
  currency?: string;
  notes?: string;
  organizationName?: string;
  donationAmount?: number;
  donationDate?: string;
  taxId?: string;
  address?: string;
  donorName?: string;
  paymentMethod?: string;
  campaign?: string;
}

/** 10 MB, which is a third longer once the file is written as text. */
const MAX_BASE64_LENGTH = Math.ceil((10 * 1024 * 1024) / 3) * 4;

/** Cloudflare sets the first header itself. Anyone can write the start of the second, but not its end. */
function getAddress(headers: Headers): string {
  const address = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  if (!address) return "unknown";
  if (!address.includes(":")) return address;
  // One IPv6 connection has a whole /64 network of addresses
  const [start, end] = address.split("::").map((part) => part ? part.split(":") : []);
  const groups = end ? [...start, ...Array(8 - start.length - end.length).fill("0"), ...end] : start;
  return groups.slice(0, 4).map((group) => parseInt(group, 16).toString(16)).join(":");
}

/** A one-way code of the address that is different every hour, so that no address is stored. */
async function getReaderCode(address: string, hour: number): Promise<string> {
  const text = `${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}|document-read|${hour}|${address}`;
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Used when the database can't count. Each instance of this function has its own. */
let ownCounts = { hour: 0, reads: new Map<string, number>() };

const database = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const FAILURES = ["google_busy", "google_error", "unreadable", "error"];

/** Adds to the usage counts: the type of account, how the reading went and how long it took. Nothing from the document. */
function countResult(kind: string, outcome: string, startedAt: number) {
  countLater(database, {
    surface: "web", metric_name: "document_read", dim_1: kind, dim_2: outcome,
    error_count: FAILURES.includes(outcome) ? 1 : 0, total_ms: Date.now() - startedAt,
  });
}

/** The size of a request decides what Google charges. A range is enough to follow the cost. */
function countTokens(tokens: unknown) {
  if (typeof tokens !== "number") return;
  const range = tokens < 2_000 ? "under_2k" : tokens < 10_000 ? "from_2k_to_10k" : tokens < 50_000 ? "from_10k_to_50k" : "over_50k";
  countLater(database, { surface: "web", metric_name: "document_tokens", dim_1: range });
}

/** Counts one more document. Says which limit is reached, if any. */
async function countRead(headers: Headers): Promise<"ok" | "reader" | "everyone"> {
  const hour = Math.floor(Date.now() / HOUR_MS);
  const reader = await getReaderCode(getAddress(headers), hour);
  try {
    const { data, error } = await database().rpc("count_document_read", {
      p_reader: reader,
      p_reader_limit: READS_PER_HOUR,
      p_daily_limit: Number(Deno.env.get("DOCUMENT_READS_PER_DAY")) || READS_PER_DAY,
    });
    if (error) throw error;
    return data;
  } catch {
    console.error("The database could not count this document");
  }

  if (ownCounts.hour !== hour) ownCounts = { hour, reads: new Map() };
  const reads = (ownCounts.reads.get(reader) ?? 0) + 1;
  ownCounts.reads.set(reader, reads);
  return reads > READS_PER_HOUR ? "reader" : "ok";
}

serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  /** Set once a document passed the checks */
  let count = (_outcome: string, _kind?: string) => {};

  try {
    const { documentBase64, documentType, mimeType, extractionType = 'financial_statement' } = await req.json();

    if (!documentBase64) {
      return new Response(
        JSON.stringify({ error: "Document data is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (documentBase64.length > MAX_BASE64_LENGTH) {
      return new Response(
        JSON.stringify({ error: "Document too large. Maximum size is 10MB." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) {
      console.error("GEMINI_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // --- SECURITY: File Type Validation ---
    function validateFileType(base64: string, expectedMime: string): boolean {
      const signatures: Record<string, string[]> = {
        'application/pdf': ['JVBERi'],
        'image/jpeg': ['/9j/'],
        'image/png': ['iVBORw0KGgo'],
        'image/webp': ['UklGR']
      };

      const validSignatures = signatures[expectedMime];
      if (!validSignatures) return false;

      return validSignatures.some(sig => base64.startsWith(sig));
    }

    if (!validateFileType(documentBase64, mimeType)) {
      console.error(`Security Alert: Mime type ${mimeType} does not match file signature.`);
      return new Response(
        JSON.stringify({ error: "Invalid file type. File signature does not match declared type." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // After the checks, so that only documents that cost something count
    const startedAt = Date.now();
    const kindOfFile = extractionType === "donation_receipt" ? "donation_receipt" : "statement";
    count = (outcome, kind = kindOfFile) => countResult(kind, outcome, startedAt);

    const limit = await countRead(req.headers);
    if (limit !== "ok") {
      count("limit");
      console.warn("Document limit reached for:", limit);
      const window = limit === "reader" ? HOUR_MS : 24 * HOUR_MS;
      const retryAfter = Math.ceil((window - (Date.now() % window)) / 1000);
      const message = limit === "reader"
        ? "You have read many documents in a short time. Please try again in an hour, or enter the amounts yourself."
        : "We can't read more documents today. Please try again tomorrow, or enter the amounts yourself.";
      return new Response(
        JSON.stringify({ error: message, retryAfter }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": String(retryAfter) } }
      );
    }

    console.log(`Processing document (${mimeType}), extractionType: ${extractionType}`);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

    const requestBody = buildGeminiExtractionRequest({
      documentType,
      extractionType,
      mimeType,
      documentBase64,
    });

    console.log("Request body size:", JSON.stringify(requestBody).length);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Not in the URL: a failed request reports its URL in the error message
        "x-goog-api-key": GEMINI_API_KEY,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      // Google's message can name the API key, so keep only its error code
      const code = (await response.json().catch(() => null))?.error?.status;
      console.error("Gemini API error:", response.status, code);
      count(response.status === 429 ? "google_busy" : "google_error");

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 403) {
        return new Response(
          JSON.stringify({ error: "API key invalid or quota exceeded." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "Failed to process document" }),
        { status: response.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    countTokens(data.usageMetadata?.totalTokenCount);

    const candidate = data.candidates?.[0];
    const content = candidate?.content;
    const functionCallPart = content?.parts?.find((part: { functionCall?: unknown }) => part.functionCall);

    // --- RESPONSE HANDLING ---
    if (!functionCallPart) {
      // The response can quote the document, so log only why the model stopped
      console.error("No function call in Gemini response. Finish reason:", candidate?.finishReason);
      count("unreadable");
      return new Response(
        JSON.stringify({ error: "AI could not extract structured data from this document. Please try a clearer image or PDF." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const args: ModelAnswer = functionCallPart.functionCall.args || {};

    if (extractionType === 'donation_receipt') {
      count("ok");
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            organizationName: args.organizationName,
            donationAmount: args.donationAmount,
            donationDate: args.donationDate,
            taxId: args.taxId,
            address: args.address,
            donorName: args.donorName,
            paymentMethod: args.paymentMethod,
            campaign: args.campaign
          }
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Default: Asset Statement Logic
    const lineItems: ExtractionLineItem[] = args.lineItems || [];
    const accountType: string = args.accountType || 'OTHER';

    // Aggregate for backward compatibility with existing UI, using account type override
    const extractedData = aggregateLegacyData(lineItems, accountType);

    console.log("Document read:", anonymizedLogEntry(lineItems, accountType));

    count("ok", oneOf(ACCOUNT_TYPES, accountType).toLowerCase());

    // Without a usable date, the person is asked for it
    const parsedDate = new Date(args.documentDate || NaN);
    const documentDate = isNaN(parsedDate.getTime()) || parsedDate > new Date() ? undefined : parsedDate.toISOString().split('T')[0];

    return new Response(
      JSON.stringify({
        success: true,
        lineItems,
        extractedData,
        summary: args.summary || "Data extracted successfully",
        documentDate,
        institutionName: args.institutionName,
        accountName: args.accountName,
        accountId: args.accountId,
        accountType,
        currency: readCurrencyCode(args.currency),
        notes: args.notes,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    count("error");
    // The message can hold the request URL or part of the document, so log only the kind of error
    console.error("Error processing document:", error instanceof Error ? error.name : typeof error);
    return new Response(
      JSON.stringify({ error: "Failed to process document" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
