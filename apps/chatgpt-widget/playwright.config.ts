// AGPL-3.0-or-later
import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    testMatch: 'widget.spec.ts',
    forbidOnly: true,
    workers: 1,
    projects: [
        { name: 'narrow', use: { viewport: {width: 320, height: 768}, colorScheme: 'light' } },
        { name: 'mobile-dark', use: { viewport: {width: 375, height: 812}, colorScheme: 'dark' } },
        { name: 'desktop', use: { viewport: {width: 1024, height: 900}, colorScheme: 'light' } },
    ],
    use: {
        browserName: 'chromium',
        reducedMotion: 'reduce',
        launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    },
});
