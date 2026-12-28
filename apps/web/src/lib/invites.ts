/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** What this browser remembers about invite links: the one the person makes, and the one they came through. */

const MINE_KEY = 'zakat_my_invite';
const OLD_MINE_KEY = 'zakat_my_referral_code';
const RECEIVED_KEY = 'zakat_received_invite';
const VISITOR_KEY = 'zakat_invite_visitor';
const RECEIVED_FOR = 30 * 24 * 60 * 60 * 1000;

export interface MyInvite {
  /** Proves that this browser made the link. Never the code that usage records are counted with, which would connect the two. */
  key: string;
  code?: string;
  /** The account the link belongs to, or null for a visitor. */
  userId: string | null;
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

export function randomHex(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function getMyInvite(): MyInvite {
  const saved = read<MyInvite>(MINE_KEY);
  if (saved) return saved;
  const invite = { key: randomHex(), userId: null };
  saveMyInvite(invite);
  return invite;
}

export function saveMyInvite(invite: MyInvite): void {
  localStorage.setItem(MINE_KEY, JSON.stringify(invite));
  localStorage.removeItem(OLD_MINE_KEY);
}

/** For signing out, so that the next person in this browser doesn't get the link. */
export function forgetMyInvite(): void {
  localStorage.removeItem(MINE_KEY);
  localStorage.removeItem(OLD_MINE_KEY);
}

/** Remembers who invited this person until they calculate, also when they come back later in a new tab. */
export function receiveInvite(code: string): void {
  if (code === read<MyInvite>(MINE_KEY)?.code) return;
  localStorage.setItem(RECEIVED_KEY, JSON.stringify({ code, until: Date.now() + RECEIVED_FOR }));
}

export function getReceivedInvite(): string | undefined {
  const received = read<{ code: string; until: number }>(RECEIVED_KEY);
  return received && received.until > Date.now() ? received.code : undefined;
}

/** After this invite is counted. Another one may have been opened in the meantime. */
export function forgetReceivedInvite(code: string): void {
  if (read<{ code: string }>(RECEIVED_KEY)?.code === code) localStorage.removeItem(RECEIVED_KEY);
}

export async function sha256(text: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Stands for this browser in the count of one invite, so that opening the link again doesn't add a person.
 * It gives access to nothing. It differs for each invite, and from the code of the usage records, so none of them can be connected.
 */
export async function getInviteVisitor(code: string): Promise<string> {
  const visitorId = localStorage.getItem(VISITOR_KEY) ?? randomHex();
  localStorage.setItem(VISITOR_KEY, visitorId);
  return sha256(`${visitorId}:${code}`);
}
