// AGPL-3.0-or-later
// Opening messages where parse_blob_input leaves an amount wrong or unmentioned, with the issue that tracks it.
// The test fails when a case here starts to pass. Remove it then. Never add one to hide a regression.
export const KNOWN_PARSER_GAPS: Record<string, number> = {};
