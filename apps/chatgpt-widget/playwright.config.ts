// AGPL-3.0-or-later
import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    testMatch: '*.spec.ts',
    forbidOnly: true,
    fullyParallel: true,
    workers: process.env.CI ? '100%' : undefined,
    projects: [
        { name: 'narrow', width: 320, height: 768 },
        { name: 'mobile', width: 375, height: 812 },
        { name: 'desktop', width: 1024, height: 900 },
    ].flatMap(({name, width, height}) =>
        (['light', 'dark'] as const).map(colorScheme => ({
            name: name + '-' + colorScheme,
            use: {viewport: {width, height}, colorScheme},
        }))),
    use: {
        browserName: 'chromium',
        reducedMotion: 'reduce',
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    },
});
