// AGPL-3.0-or-later
// Reads a provider's public deprecation page, so the check needs no API key.

export type Provider = 'google' | 'anthropic' | 'openai';

/** The Markdown copies of the pages. `listsActive` pages have a row for every current model. */
export const PAGES: Record<Provider, { url: string; listsActive: boolean }> = {
    google: { url: 'https://aistudio.google.com/docs/deprecations.md.txt', listsActive: true },
    anthropic: { url: 'https://platform.claude.com/docs/en/about-claude/model-deprecations.md', listsActive: true },
    openai: { url: 'https://developers.openai.com/api/docs/deprecations.md', listsActive: false },
};

export const WARNING_DAYS = 90;
const DAY = 24 * 60 * 60 * 1000;

const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());
/** A whole model name, so gpt-6 does not match gpt-6-luna. */
const names = (cell: string, model: string) =>
    new RegExp(`(?<![\\w.-])${model.replace(/[.]/g, '\\.')}(?![\\w-]|\\.\\d)`).test(cell);

/** Google writes its tables in HTML inside the Markdown page. */
const htmlTablesToMarkdown = (page: string) => page.replace(/<table[\s\S]*?<\/table>/gi, (table) => {
    const rows = [...table.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(([row]) =>
        [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map(([, cell]) => cell.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()));
    const lines = rows.map((row) => `| ${row.join(' | ')} |`);
    lines.splice(1, 0, `|${' --- |'.repeat(rows[0]?.length ?? 1)}`);
    return `\n${lines.join('\n')}\n`;
});

/** Rows that say when a model stops working. Release dates and replacement models are not mistaken for that. */
function retirementRows(page: string) {
    const rows: { model: string; status: string; date: string }[] = [];
    let columns: { model: number; status: number; date: number } | undefined;
    const lines = htmlTablesToMarkdown(page).split('\n');
    lines.forEach((line, i) => {
        if (!line.trim().startsWith('|')) {
            columns = undefined;
        } else if (/^\s*\|[\s:|-]+$/.test(lines[i + 1] ?? '')) {
            const header = cells(line).map((cell) => cell.toLowerCase());
            const find = (pattern: RegExp) => header.findIndex((cell) => pattern.test(cell) && !/replacement/.test(cell));
            const found = { model: find(/model|system/), status: find(/status|state/), date: find(/shut ?down|retire/) };
            columns = found.model >= 0 && found.date >= 0 ? found : undefined;
        } else if (columns && !/^\s*\|[\s:|-]+$/.test(line)) {
            const row = cells(line);
            rows.push({ model: row[columns.model] ?? '', status: row[columns.status] ?? '', date: row[columns.date] ?? '' });
        }
    });
    return rows;
}

/** What needs attention about one model, or null when nothing does. */
export function retirementProblem(page: string, model: string, listsActive: boolean, today = new Date()): string | null {
    const rows = retirementRows(page);
    if (!rows.length) return 'the page has no table of retirement dates, so its layout may have changed';
    const matching = rows.filter((row) => names(row.model, model));
    if (!matching.length) return listsActive ? 'the page does not list this model' : null;
    for (const { status, date } of matching) {
        if (/deprecated|retired|shut ?down/i.test(status)) return `${status.toLowerCase()}, retirement date: ${date}`;
        const time = Date.parse(/[A-Z][a-z]+ \d{1,2}, \d{4}|\d{4}-\d{2}-\d{2}/.exec(date)?.[0] ?? '');
        if (time - today.getTime() < WARNING_DAYS * DAY) return `retirement date: ${date}`;
    }
    return null;
}
