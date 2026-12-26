import { Page, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Runs accessibility checks on the current page state.
 * @param page Playwright Page object
 * @param contextName Optional name for the context (e.g., "Settings - Dark Mode")
 * @param options Optional configuration including rules to exclude
 */
export async function checkA11y(
    page: Page,
    contextName: string = 'Current Page',
    options: { exclude?: string[] } = {}
) {
    const builder = new AxeBuilder({ page })
        .options({
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
            // Best practices that wcag tags leave out: one main landmark, one h1, no skipped heading levels
            rules: Object.fromEntries(['heading-order', 'landmark-one-main', 'page-has-heading-one', 'region'].map(id => [id, { enabled: true }])),
        });

    if (options.exclude) {
        builder.exclude(options.exclude);
    }

    const accessibilityScanResults = await builder.analyze();

    const problems = accessibilityScanResults.violations.flatMap(({ id, nodes }) =>
        nodes.map(node => `${id}: ${node.any[0]?.message ?? node.failureSummary} ${node.html.slice(0, 160)}`)
    );
    expect(problems, `Accessibility violations found in ${contextName}`).toEqual([]);
}
