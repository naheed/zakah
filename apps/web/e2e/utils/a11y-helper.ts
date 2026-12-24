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
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);

    if (options.exclude) {
        builder.exclude(options.exclude);
    }

    const accessibilityScanResults = await builder.analyze();

    const problems = accessibilityScanResults.violations.flatMap(({ id, nodes }) =>
        nodes.map(node => `${id}: ${node.any[0]?.message ?? node.failureSummary} ${node.html.slice(0, 160)}`)
    );
    expect(problems, `Accessibility violations found in ${contextName}`).toEqual([]);
}
