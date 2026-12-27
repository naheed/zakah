import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        // Node environment for MCP server (no DOM)
        environment: 'node',
        include: ['src/**/*.test.ts', 'evals/**/*.test.ts', 'contract/**/*.test.ts'],
        // Report links need a key, and the tests have no Supabase to ask for one
        setupFiles: ['src/__tests__/helpers/setup.ts'],
    },
});
