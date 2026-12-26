import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { getCorsHeaders } from "../_shared/domainConfig.ts";
import {
  GEMINI_MODEL,
  type ExtractionLineItem,
  aggregateLegacyData,
  anonymizedLogEntry,
  buildGeminiExtractionRequest,
  readCurrencyCode,
} from "./extractionConfig.ts";

// --- Rate Limiting ---
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 30; // A person can choose several statements at once
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

/** 10 MB, which is a third longer once the file is written as text. */
const MAX_BASE64_LENGTH = Math.ceil((10 * 1024 * 1024) / 3) * 4;

function checkRateLimit(identifier: string): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const record = rateLimitMap.get(identifier);
  
  if (!record || now > record.resetTime) {
    rateLimitMap.set(identifier, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1, resetIn: RATE_LIMIT_WINDOW_MS };
  }
  
  if (record.count >= RATE_LIMIT_MAX) {
    return { allowed: false, remaining: 0, resetIn: record.resetTime - now };
  }
  
  record.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX - record.count, resetIn: record.resetTime - now };
}

setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitMap.entries()) {
    if (now > value.resetTime) {
      rateLimitMap.delete(key);
    }
  }
}, 5 * 60 * 1000);

serve(async (req: Request) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  // --- Rate Limiting Check ---
  const clientIP = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() 
    || req.headers.get('cf-connecting-ip') 
    || 'anonymous';
  
  const rateCheck = checkRateLimit(clientIP);
  
  if (!rateCheck.allowed) {
    console.warn(`Rate limit exceeded for IP: ${clientIP.substring(0, 8)}...`);
    return new Response(
      JSON.stringify({ 
        error: "Rate limit exceeded. Please try again later.",
        retryAfter: Math.ceil(rateCheck.resetIn / 1000)
      }),
      { 
        status: 429, 
        headers: { 
          ...corsHeaders, 
          "Content-Type": "application/json",
          "Retry-After": String(Math.ceil(rateCheck.resetIn / 1000)),
          "X-RateLimit-Remaining": "0"
        } 
      }
    );
  }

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

    const candidate = data.candidates?.[0];
    const content = candidate?.content;
    const functionCallPart = content?.parts?.find((part: any) => part.functionCall);

    // --- RESPONSE HANDLING ---
    if (!functionCallPart) {
      // The response can quote the document, so log only why the model stopped
      console.error("No function call in Gemini response. Finish reason:", candidate?.finishReason);
      return new Response(
        JSON.stringify({ error: "AI could not extract structured data from this document. Please try a clearer image or PDF." }),
        { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const args = functionCallPart.functionCall.args || {};

    if (extractionType === 'donation_receipt') {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            organizationName: (args as any).organizationName,
            donationAmount: (args as any).donationAmount,
            donationDate: (args as any).donationDate,
            taxId: (args as any).taxId,
            address: (args as any).address,
            donorName: (args as any).donorName,
            paymentMethod: (args as any).paymentMethod,
            campaign: (args as any).campaign
          }
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Default: Asset Statement Logic
    const lineItems: ExtractionLineItem[] = (args as any).lineItems || [];
    const accountType: string = (args as any).accountType || 'OTHER';

    // Aggregate for backward compatibility with existing UI, using account type override
    const extractedData = aggregateLegacyData(lineItems, accountType);

    console.log("Document read:", anonymizedLogEntry(lineItems, accountType));

    // Without a usable date, the person is asked for it
    const parsedDate = new Date((args as any).documentDate || NaN);
    const documentDate = isNaN(parsedDate.getTime()) || parsedDate > new Date() ? undefined : parsedDate.toISOString().split('T')[0];

    return new Response(
      JSON.stringify({
        success: true,
        lineItems,
        extractedData,
        summary: (args as any).summary || "Data extracted successfully",
        documentDate,
        institutionName: (args as any).institutionName,
        accountName: (args as any).accountName,
        accountId: (args as any).accountId,
        accountType,
        currency: readCurrencyCode((args as any).currency),
        notes: (args as any).notes,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    // The message can hold the request URL or part of the document, so log only the kind of error
    console.error("Error processing document:", error instanceof Error ? error.name : typeof error);
    return new Response(
      JSON.stringify({ error: "Failed to process document" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
