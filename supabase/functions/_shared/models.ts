// AGPL-3.0-or-later
/**
 * Every AI model that ZakatFlow calls, on the live site and in tests. Change a model here only.
 * It is in this folder because Supabase functions can only import files that are deployed with them.
 * How to choose one: "Choosing a test model" in AGENTS.md.
 */
export const MODELS = {
  /** Reads uploaded documents on the live site, and is used in tests. */
  google: "gemini-helium",
  /** Tests only. */
  anthropic: "claude-haiku-5-5",
  /** Tests only. */
  openai: "gpt-6-luna",
} as const;
