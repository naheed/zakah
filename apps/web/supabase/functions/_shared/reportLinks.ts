/**
 * The keys of report links from AI assistants.
 *
 * Each day has one key pair. The MCP server encrypts a report for the public half, and the link carries the result
 * and a point: the public half of a key that the server made for this link and threw away. From the point and the
 * private half we work out the key of that link. We never receive the encrypted report, so we can't read it.
 * Deleting the private half closes every link of that day for good.
 */

/** A link opens for this many days after the day it was made. The MCP server and the privacy policy say so too. */
export const LINK_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;
const KEY_CONTEXT = new TextEncoder().encode("zakatflow-report-link-v1");

export const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The first day whose links still open. */
export const firstOpenDay = (now: number) => toDay(now - LINK_DAYS * DAY_MS);

/** The last day on which links made on this day open. */
export const lastDayFor = (day: string) => toDay(Date.parse(day) + LINK_DAYS * DAY_MS);

const toBase64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const toUrlText = (bytes: ArrayBuffer) => toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const toBytes = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));

export async function createDayKey(): Promise<{ public_key: string; private_key: string }> {
  const pair = await crypto.subtle.generateKey({ name: "X25519" }, true, ["deriveBits"]) as CryptoKeyPair;
  return {
    public_key: toUrlText(await crypto.subtle.exportKey("raw", pair.publicKey)),
    private_key: toBase64(await crypto.subtle.exportKey("pkcs8", pair.privateKey)),
  };
}

/** The AES key of one link, as base64. Throws if the point is not valid. */
export async function deriveLinkKey(privateKey: string, point: string): Promise<string> {
  const pointBytes = toBytes(point);
  const mine = await crypto.subtle.importKey("pkcs8", toBytes(privateKey), { name: "X25519" }, false, ["deriveBits"]);
  const theirs = await crypto.subtle.importKey("raw", pointBytes, { name: "X25519" }, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "X25519", public: theirs }, mine, 256);
  const secret = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveBits"]);
  return toBase64(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: pointBytes, info: KEY_CONTEXT }, secret, 256));
}
