/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Ends bank connections. The tokens were encrypted by plaid-exchange-token. */

const PLAID_URLS: Record<string, string> = {
  sandbox: "https://sandbox.plaid.com",
  development: "https://development.plaid.com",
  production: "https://production.plaid.com",
};

/** The stored text holds the salt (16 bytes), the IV (12 bytes) and then the encrypted token. */
export async function decryptToken(encrypted: string, masterKey: string): Promise<string> {
  const bytes = Uint8Array.from(atob(encrypted), character => character.charCodeAt(0));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(masterKey), { name: "PBKDF2" }, false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: bytes.slice(0, 16), iterations: 100000, hash: "SHA-256" },
    material, { name: "AES-GCM", length: 256 }, false, ["decrypt"],
  );
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(16, 28) }, key, bytes.slice(28)));
}

/** Tells Plaid to end the connection. Returns false if it may still be open. */
export async function endConnection(token: string): Promise<boolean> {
  const response = await fetch(`${PLAID_URLS[Deno.env.get("PLAID_ENV") || "sandbox"] ?? PLAID_URLS.sandbox}/item/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: Deno.env.get("PLAID_CLIENT_ID"), secret: Deno.env.get("PLAID_SECRET"), access_token: token }),
  });
  if (response.ok) return true;
  const { error_code: code } = await response.json().catch(() => ({}));
  // Already ended. An invalid token proves nothing, because Plaid also says that when PLAID_ENV is wrong.
  return code === "ITEM_NOT_FOUND";
}
