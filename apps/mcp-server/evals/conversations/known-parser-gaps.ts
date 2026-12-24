// AGPL-3.0-or-later
// Opening messages where parse_blob_input leaves an amount wrong or unmentioned, with the issue that tracks it.
// The test fails when a case here starts to pass. Remove it then. Never add one to hide a regression.
export const KNOWN_PARSER_GAPS: Record<string, number> = {
    'complete-active': 162,
    'complete-split': 162,
    'complete-worn-jewelry': 162,
    'complete-gold-grams': 162,
    'complete-mortgage-payment': 162,
    'complete-shorthand': 162,
    'complete-compare': 162,
    'ambiguous-investments-passive': 162,
    'ambiguous-investments-active': 162,
    'ambiguous-investments-split': 162,
    'ambiguous-jewelry': 162,
    'ambiguous-units': 162,
    'ambiguous-debt-due': 162,
    'declined-investment-split': 162,
    'corrected-amount': 162,
};
