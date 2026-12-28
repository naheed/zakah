/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Stands in for `idb-keyval`, one browser's storage. */
export const stored = new Map<string, unknown>();
export const get = async (key: string) => stored.get(key);
export const set = async (key: string, value: unknown) => { stored.set(key, value); };
export const del = async (key: string) => { stored.delete(key); };
export const update = async (key: string, change: (old: unknown) => unknown) => { stored.set(key, change(stored.get(key))); };
