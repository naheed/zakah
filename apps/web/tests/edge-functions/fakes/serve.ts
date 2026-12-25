/* Copyright (C) 2026 ZakatFlow · AGPL-3.0-or-later */
/** Stands in for Deno's `serve`: keeps the handler so that a test can send it requests. */
import { runtime, type Handler } from "./runtime";

export const serve = (handler: Handler) => { runtime.handler = handler; };
